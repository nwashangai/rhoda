// import { GoogleGenerativeAI } from '@google/generative-ai'; // If using official client library
import {
  ILLMGateway,
  LLMResponse,
  LLMActionResponse,
  LLMTextResponse,
} from "~/shared/domain/interfaces/ILLMGateway";
import { Logger } from "~/shared/utils/logger";
import { WebActionType } from "~/shared/types/index.d"; // Import WebActionType

export class GeminiLLMGateway implements ILLMGateway {
  private readonly apiKey: string;
  private readonly modelName: string;

  constructor(apiKey: string, modelName: string = "gemini-pro") {
    this.apiKey = apiKey;
    this.modelName = modelName;
    // Potentially initialize the GoogleGenerativeAI client here

    // Add validation for API key
    if (!this.apiKey || this.apiKey === "YOUR_GEMINI_API_KEY_HERE") {
      Logger.error(
        "GeminiLLMGateway: Gemini API key is missing or invalid. Please update your .env file."
      );
      throw new Error("Gemini API key is required.");
    }
    if (!this.modelName) {
      Logger.error("GeminiLLMGateway: Gemini Model Name is missing.");
      throw new Error("Gemini Model Name is required.");
    }
  }

  async getLLMResponse(
    prompt: string,
    pageContext: string
  ): Promise<LLMResponse> {
    Logger.info(`GeminiLLMGateway: Sending prompt to ${this.modelName}`);

    const fullPrompt = this.constructGeminiPrompt(prompt, pageContext);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${this.modelName}:generateContent?key=${this.apiKey}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: fullPrompt }] }],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 500,
            },
          }),
        }
      );

      if (!response.ok) {
        const errorBody = await response.text();
        Logger.error(`Gemini API error: ${response.status} - ${errorBody}`);
        throw new Error(`Gemini API error: ${response.status} - ${errorBody}`);
      }

      const data = await response.json();
      Logger.debug("Gemini raw response:", data);

      const generatedText =
        data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      Logger.debug("Gemini generated text:", generatedText);

      return this.parseLLMOutput(generatedText);
    } catch (error) {
      Logger.error("Error in GeminiLLMGateway:", error);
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

  private constructGeminiPrompt(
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

Analyze the complete page context and respond appropriately.
            `;
  }

  private parseLLMOutput(rawOutput: string): LLMResponse {
    try {
      // For Gemini, we expect it to directly output a JSON block.
      // Some models might embed it in markdown, so a regex similar to HF might be safer.
      const jsonMatch = rawOutput.match(
        /```json\s*(\{[\s\S]*?\})\s*```|(\{[\s\S]*?\})/
      );
      let jsonString = rawOutput; // Default to rawOutput if no markdown block found

      if (jsonMatch && (jsonMatch[1] || jsonMatch[2])) {
        jsonString = jsonMatch[1] || jsonMatch[2];
      }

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
    } catch (e) {
      Logger.warn(
        "Failed to parse Gemini LLM output as JSON, returning as plain text:",
        rawOutput,
        e
      );
    }
    return {
      type: "text",
      data: { text: rawOutput.trim() || "I couldn't process that request." },
    };
  }
}
