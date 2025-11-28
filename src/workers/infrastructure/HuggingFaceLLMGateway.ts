import {
  ILLMGateway,
  LLMResponse,
  LLMActionResponse,
  LLMTextResponse,
} from "~/shared/domain/interfaces/ILLMGateway";
import { Logger } from "~/shared/utils/logger";
import { WebActionType } from "~/shared/types/index.d"; // Import WebActionType

export class HuggingFaceLLMGateway implements ILLMGateway {
  private readonly apiUrl: string;
  private readonly hfToken: string;
  private readonly modelId: string;

  constructor(modelId: string, hfToken: string) {
    this.modelId = modelId;
    this.hfToken = hfToken;
    this.apiUrl = `https://api-inference.huggingface.co/models/${this.modelId}`;

    // IMPORTANT: Add validation for token and model ID
    if (!hfToken || !hfToken.startsWith("hf_")) {
      // Checks if token is empty or doesn't look like a HF token
      Logger.error(
        "HuggingFaceLLMGateway: Invalid Hugging Face API token provided."
      );
      throw new Error("Hugging Face API token is invalid or missing.");
    }
    if (!modelId || modelId === "default-model/if-env-not-set") {
      // Checks if modelId is empty or the placeholder
      Logger.error(
        "HuggingFaceLLMGateway: Hugging Face Model ID is missing or is a placeholder."
      );
      throw new Error("Hugging Face Model ID is required.");
    }
  }

  async getLLMResponse(
    prompt: string,
    pageContext: string
  ): Promise<LLMResponse> {
    Logger.info(`HuggingFaceLLMGateway: Sending prompt to ${this.modelId}`);

    const fullPrompt = this.constructHuggingFacePrompt(prompt, pageContext);

    try {
      const response = await fetch(this.apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.hfToken}`,
        },
        body: JSON.stringify({
          inputs: fullPrompt,
          parameters: {
            max_new_tokens: 250, // Increased token limit slightly
            temperature: 0.1, // Lower temperature for more deterministic output
            return_full_text: false, // Only return the generated text, not the input prompt
            do_sample: true, // Allow sampling for more varied responses
          },
          options: {
            use_cache: false, // Important for dynamic content
            wait_for_model: true, // Wait if the model is loading
          },
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        Logger.error(
          `Hugging Face API error: ${response.status} - ${errorBody}`
        );
        throw new Error(
          `Hugging Face API error: ${response.status} - ${errorBody}`
        );
      }

      const data = await response.json();
      Logger.debug("Hugging Face raw response:", data);

      const llmOutputText = data[0]?.generated_text || "";
      Logger.debug("Hugging Face generated text:", llmOutputText);

      return this.parseLLMOutput(llmOutputText);
    } catch (error) {
      Logger.error("Error in HuggingFaceLLMGateway:", error);
      // Return a default text response on error
      return {
        type: "text",
        data: {
          text: `Error: Failed to get response from LLM. ${
            error instanceof Error ? error.message : String(error)
          }`,
        },
      };
    }
  }

  /**
   * Constructs the prompt for the Hugging Face model.
   * This is crucial for instructing the LLM on its role and expected output format.
   * The prompt explicitly asks for JSON output.
   */
  private constructHuggingFacePrompt(
    userPrompt: string,
    pageContext: string
  ): string {
    return `
You are an AI assistant for a Chrome extension that helps users interact with web pages.

COMPLETE WEB PAGE CONTEXT:
The following JSON contains comprehensive information about the current page state.
Use this data to understand what's available and make informed decisions about how to fulfill the user's request.

\`\`\`json
${pageContext}
\`\`\`

USER REQUEST: "${userPrompt}"

INSTRUCTIONS:
1. Analyze the provided page context to understand:
   - What interactive elements are available (buttons, inputs, links, etc.)
   - Current page content and structure
   - Form fields and their current values
   - Page state and user's current location

2. Based on the context, determine if you should:
   - Perform an action on the page (click, type, navigate, etc.)
   - Provide a text response with information or guidance

3. For actions, use EXACT selectors from the page context
4. Consider the user's intent and choose the most appropriate element/approach

AVAILABLE ACTIONS:
- "click": Click any element (buttons, links, inputs, etc.)
- "type": Enter text into input fields or textareas
- "navigate": Go to a different URL
- "scroll": Scroll the page up/down
- "highlight": Highlight an element for user attention
- "extract": Extract text content from an element

RESPONSE FORMAT:
Respond with a single JSON object:

FOR ACTIONS:
\`\`\`json
{
  "type": "action",
  "data": {
    "actionType": "click" | "type" | "navigate" | "scroll" | "highlight" | "extract",
    "selector": "EXACT_CSS_SELECTOR_FROM_CONTEXT",
    "value": "TEXT_VALUE_IF_NEEDED",
    "reasoning": "Explain your decision based on the page analysis"
  }
}
\`\`\`

FOR TEXT RESPONSES:
\`\`\`json
{
  "type": "text",
  "data": {
    "text": "YOUR_RESPONSE_HERE",
    "reasoning": "Explain why this response addresses the user's request"
  }
}
\`\`\`

Analyze the complete page context and respond appropriately.`;
  }

  /**
   * Parses the raw text output from the LLM into our structured LLMResponse.
   * This is the most critical part for robustness and will require careful prompt engineering
   * to get the LLM to output reliable JSON.
   */
  private parseLLMOutput(rawOutput: string): LLMResponse {
    try {
      // Attempt to find and parse a JSON block from the LLM's text output
      // This regex is more robust for finding JSON that might be embedded in other text.
      const jsonMatch = rawOutput.match(
        /```json\s*(\{[\s\S]*?\})\s*```|(\{[\s\S]*?\})/
      );

      if (jsonMatch && (jsonMatch[1] || jsonMatch[2])) {
        // Ensure one of the capture groups has content
        const jsonString = jsonMatch[1] || jsonMatch[2]; // Use the first capture group that matches
        const parsedJson = JSON.parse(jsonString);

        if (parsedJson.type === "action" && parsedJson.data) {
          // Validate actionType
          if (
            !["click", "type", "navigate", "edit", "scroll", "highlight", "extract"].includes(
              parsedJson.data.actionType as WebActionType
            )
          ) {
            Logger.warn(
              `LLM outputted invalid actionType: ${parsedJson.data.actionType}. Returning as text.`
            );
            return {
              type: "text",
              data: {
                text: `AI attempted an invalid action: ${parsedJson.data.actionType}. Please refine your prompt or the AI's instructions. Raw output: ${rawOutput}`,
              },
            };
          }
          return { type: "action", data: parsedJson.data as LLMActionResponse };
        } else if (parsedJson.type === "text" && parsedJson.data) {
          return { type: "text", data: parsedJson.data as LLMTextResponse };
        }
      }
    } catch (e) {
      Logger.warn(
        "Failed to parse LLM output as JSON, returning as plain text:",
        rawOutput,
        e
      );
    }

    // Fallback: If parsing fails, treat the entire output as a textual response
    return {
      type: "text",
      data: {
        text:
          rawOutput.trim() ||
          "I couldn't process that request or parse the AI's response.",
      },
    };
  }
}
