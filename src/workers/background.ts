import { MessageType } from "~/shared/constants/MessageTypes";
import { Logger } from "~/shared/utils/logger";
import { WebAction } from "~/content-script/domain/entities/WebAction";
import {
  ILLMGateway,
  LLMResponse,
  LLMActionResponse,
  LLMTextResponse,
} from "~/shared/domain/interfaces/ILLMGateway";
import { WebActionType } from "~/shared/types/index.d";

// Import both gateway implementations
import { HuggingFaceLLMGateway } from "./infrastructure/HuggingFaceLLMGateway";
import { GeminiLLMGateway } from "./infrastructure/GeminiLLMGateway";
import {
  HF_MODEL_ID,
  HF_ACCESS_TOKEN,
  GEMINI_API_KEY,
  GEMINI_MODEL_NAME,
  LLM,
} from "~/shared/constants/config";

class BackgroundServiceWorker {
  private llmGateway: ILLMGateway;

  constructor() {
    this.llmGateway = this.initializeLLMGateway(LLM);
    this.initializeListeners();
    Logger.info(
      "Background Service Worker initialized and listeners are registered."
    );
  }

  private initializeListeners(): void {
    chrome.runtime.onMessage.addListener(this.handleRuntimeMessage.bind(this));
  }

  private initializeLLMGateway(llmProvider: string): ILLMGateway {
    switch (llmProvider.toLowerCase()) {
      case "huggingface":
        if (HF_MODEL_ID && HF_ACCESS_TOKEN) {
          Logger.info("Using Hugging Face LLM Gateway.");
          return new HuggingFaceLLMGateway(HF_MODEL_ID, HF_ACCESS_TOKEN);
        } else {
          const errorMsg =
            "Hugging Face credentials (HF_MODEL_ID, HF_ACCESS_TOKEN) are not configured in .env file.";
          Logger.error(errorMsg);
          throw new Error(errorMsg);
        }

      case "gemini":
        if (GEMINI_API_KEY) {
          Logger.info("Using Gemini LLM Gateway.");
          return new GeminiLLMGateway(GEMINI_API_KEY, GEMINI_MODEL_NAME);
        } else {
          const errorMsg =
            "Gemini credentials (GEMINI_API_KEY) are not configured in .env file.";
          Logger.error(errorMsg);
          throw new Error(errorMsg);
        }

      default:
        const errorMsg = `Invalid LLM specified: "${llmProvider}". Please set LLM to 'HuggingFace' or 'Gemini' in your .env file.`;
        Logger.error(errorMsg);
        throw new Error(errorMsg);
    }
  }

  private handleRuntimeMessage(
    message: chrome.runtime.Message,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: any) => void
  ): boolean {
    Logger.debug(
      `Received message: ${message.type} from ${sender.tab?.url || "unknown"}`,
      message.payload
    );

    if (message.type === MessageType.AI_PROMPT) {
      this.handleAsyncAiPrompt(message, sender, sendResponse);
      return true; // Return true immediately for async response
    }

    // Handle other synchronous messages here if any
    Logger.warn(`Unhandled synchronous message type: ${message.type}`);
    sendResponse({
      status: "error",
      message: `Unhandled synchronous message type: ${message.type}`,
    });
    return false;
  }

  private async handleAsyncAiPrompt(
    message: chrome.runtime.Message,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: any) => void
  ): Promise<void> {
    // Default response values, to be updated throughout the process
    let finalResponseStatus: "success" | "error" = "error";
    let finalResponseMessage: string =
      "An unexpected error occurred in the background script.";
    let finalResponseAction: WebActionType | undefined;
    let finalResponseReasoning: string | undefined;
    let finalActionDataPayload: any | undefined; // For richer history in popup

    try {
      const userPrompt = message.payload.prompt as string;
      Logger.info(`Processing AI prompt: "${userPrompt}"`);

      let currentTabId: number | undefined = sender.tab?.id;
      let pageContext: string = "";

      // Resolve currentTabId more robustly if sender.tab?.id is missing
      if (!currentTabId) {
        const tabs = await chrome.tabs.query({
          active: true,
          currentWindow: true,
        });
        currentTabId = tabs[0]?.id;
      }
      Logger.debug(`Resolved Current Tab ID for messaging: ${currentTabId}`);

      if (currentTabId) {
        Logger.debug(`Attempting to send GET_PAGE_CONTEXT message to content script in tab ID: ${currentTabId}`);
        
        try {
          // First, try to inject content script if it's not already running
          await this.ensureContentScriptInjected(currentTabId);
          
          // Then send message to content script and await response
          const contextResponse = await chrome.tabs.sendMessage(currentTabId, {
            type: MessageType.GET_PAGE_CONTEXT,
            payload: {},
          });
          Logger.debug(`Response from content script for GET_PAGE_CONTEXT:`, contextResponse);

          if (
            contextResponse?.status === "success" &&
            contextResponse.payload?.context
          ) {
            pageContext = contextResponse.payload.context;
            Logger.debug("Received page context:", pageContext.substring(0, 200) + "..."); 
            
            // Parse and log context summary for debugging
            try {
              const parsedContext = JSON.parse(pageContext);
              Logger.info("Page context summary:", {
                url: parsedContext.url,
                title: parsedContext.title,
                allInteractiveElements: parsedContext.allInteractiveElements?.length || 0,
                fileInputs: parsedContext.allInteractiveElements?.filter((el: any) => el.attributes?.type === 'file').length || 0,
                forms: parsedContext.forms?.length || 0,
                contextLength: pageContext.length,
                error: parsedContext.error || 'none'
              });
              
              // Log file inputs specifically for debugging
              const fileInputs = parsedContext.allInteractiveElements?.filter((el: any) => 
                el.attributes?.type === 'file' || 
                el.tag === 'input' && el.attributes?.type === 'file' ||
                el.text?.toLowerCase().includes('file') ||
                el.text?.toLowerCase().includes('browse') ||
                el.text?.toLowerCase().includes('upload')
              );
              
              if (fileInputs && fileInputs.length > 0) {
                Logger.info("File inputs found:", fileInputs.map((el: any) => ({
                  tag: el.tag,
                  type: el.attributes?.type,
                  text: el.text,
                  selector: el.selector,
                  accept: el.attributes?.accept,
                  multiple: el.attributes?.multiple
                })));
              } else {
                Logger.warn("NO FILE INPUTS FOUND - checking for upload elements:", {
                  uploadElements: parsedContext.allInteractiveElements?.filter((el: any) => 
                    el.text?.toLowerCase().includes('upload') ||
                    el.text?.toLowerCase().includes('file') ||
                    el.text?.toLowerCase().includes('browse') ||
                    el.attributes?.class?.includes('upload') ||
                    el.attributes?.class?.includes('file')
                  ).length || 0
                });
              }
            } catch (parseError) {
              Logger.warn("Could not parse context JSON for summary:", parseError);
            }
          } else {
            Logger.warn("Could not get page context from content script. Response:", contextResponse);
          }
        } catch (sendMessageError: any) {
          Logger.error(`Error sending GET_PAGE_CONTEXT message to content script (Tab ID: ${currentTabId}):`, sendMessageError);
          Logger.warn("Assuming content script is not running or not responsive in the target tab. Proceeding with empty context for LLM.");
          // The LLM will still get an empty context and will respond accordingly.
        }
      } else {
        Logger.warn("No valid active tab ID could be resolved for sending messages to content script. Proceeding with empty context for LLM.");
      }

      // --- LLM Processing ---
      Logger.info(`Sending context to LLM (${pageContext.length} characters)`);
      Logger.debug("=== FULL CONTEXT BEING SENT TO LLM ===");
      Logger.debug(pageContext.substring(0, 2000) + (pageContext.length > 2000 ? "... [TRUNCATED]" : ""));
      
      const llmResponse: LLMResponse = await this.llmGateway.getLLMResponse(
        userPrompt,
        pageContext
      );

      if (llmResponse.type === "action") {
        const actionData = llmResponse.data as LLMActionResponse;
        // Added 'extract' and 'highlight' as valid action types based on previous discussions
        const validActionTypes: WebActionType[] = [
          "click",
          "type",
          "navigate",
          "edit",
          "scroll",
          "highlight",
          "extract",
        ];
        if (!validActionTypes.includes(actionData.actionType)) {
          finalResponseMessage = `AI requested an invalid action type: ${actionData.actionType}.`;
          finalResponseReasoning = `LLM outputted an invalid action type: ${actionData.actionType}`;
          Logger.warn(finalResponseMessage);
        } else {
          const actionToPerform = new WebAction(
            actionData.actionType,
            actionData.selector,
            actionData.value,
            actionData.meta
          );
          Logger.info(
            `LLM decided to perform action: ${actionToPerform.toString()}`
          );

          if (currentTabId) {
            try {
              const contentScriptResponse = await chrome.tabs.sendMessage(
                currentTabId,
                {
                  type: MessageType.EXECUTE_ACTION,
                  payload: actionToPerform,
                }
              );
              Logger.debug(
                `Response from content script for EXECUTE_ACTION:`,
                contentScriptResponse
              );

              // --- Special handling for 'extract' action ---
              if (
                actionToPerform.type === "extract" &&
                contentScriptResponse.status === "success" &&
                contentScriptResponse.payload?.extractedText
              ) {
                const extractedText =
                  contentScriptResponse.payload.extractedText;
                Logger.info(
                  `Extracted text: ${extractedText.substring(
                    0,
                    100
                  )}... Sending back to LLM for processing.`
                );

                const processingPrompt = `The user asked me to extract information. I extracted the following text:\n\n\`\`\`\n${extractedText}\n\`\`\`\n\nBased on this, please provide a concise summary or answer the user's original question: "${userPrompt}".`;
                const processedLLMResponse =
                  await this.llmGateway.getLLMResponse(
                    processingPrompt,
                    pageContext
                  );

                if (processedLLMResponse.type === "text") {
                  finalResponseStatus = "success";
                  finalResponseMessage = processedLLMResponse.data.text;
                  finalResponseReasoning =
                    processedLLMResponse.data.reasoning ||
                    "AI processed extracted text.";
                } else {
                  finalResponseMessage = `AI extracted text but failed to process it. Original extraction: ${extractedText.substring(
                    0,
                    100
                  )}...`;
                  finalResponseReasoning =
                    "LLM failed to process extracted text into a text response.";
                }
              } else {
                finalResponseStatus = contentScriptResponse.status;
                finalResponseMessage =
                  contentScriptResponse.message ||
                  actionData.reasoning ||
                  `Action '${actionData.actionType}' requested by AI.`;
                finalResponseAction = actionData.actionType;
                finalResponseReasoning = actionData.reasoning;
                // Pass action data back to popup for richer history display
                finalActionDataPayload = {
                  selector: actionData.selector,
                  value: actionData.value,
                  meta: actionData.meta, // if needed
                };
              }
            } catch (actionError: any) {
              Logger.error(
                `Error sending EXECUTE_ACTION message to content script (Tab ID: ${currentTabId}):`,
                actionError
              );
              finalResponseMessage = `Failed to perform action on page: ${
                actionError.message || String(actionError)
              }`;
              finalResponseReasoning =
                "Content script failed to execute action.";
            }
          } else {
            finalResponseMessage = "No active tab found to send action to.";
            finalResponseReasoning =
              "No active tab ID available for action execution.";
          }
        }
      } else if (llmResponse.type === "text") {
        const textData = llmResponse.data as LLMTextResponse;
        finalResponseStatus = "success";
        finalResponseMessage = textData.text;
        finalResponseReasoning =
          textData.reasoning || "AI provided a textual response.";
        Logger.info(`LLM responded with text: "${textData.text}"`);
      } else {
        finalResponseMessage = "LLM returned an unrecognized response format.";
        finalResponseReasoning =
          "LLM response type was neither 'action' nor 'text'.";
      }
    } catch (error: any) {
      // This catches any unexpected errors in the outer switch/try block
      Logger.error(`Error handling message of type ${message.type}:`, error);
      finalResponseMessage =
        error.message || "An unexpected critical error occurred.";
      finalResponseReasoning = "Unhandled error in background script.";
    } finally {
      // This block executes regardless of whether an error occurred or not.
      // It ensures sendResponse is called exactly once for async messages.
      sendResponse({
        status: finalResponseStatus,
        message: finalResponseMessage,
        action: finalResponseAction,
        reasoning: finalResponseReasoning,
        actionData: finalActionDataPayload,
      });
    }
  }

  /**
   * Ensures content script is injected into the specified tab
   * Uses programmatic injection as a fallback if manifest injection failed
   */
  private async ensureContentScriptInjected(tabId: number): Promise<void> {
    try {
      Logger.debug(`Ensuring content script is injected in tab ${tabId}`);
      
      // Try to ping the content script first
      const testMessage = await chrome.tabs.sendMessage(tabId, {
        type: 'PING',
        payload: {}
      });
      
      if (testMessage) {
        Logger.debug("Content script already running in tab");
        return;
      }
    } catch (error) {
      Logger.debug("Content script not running, attempting injection...");
      
      try {
        // Programmatically inject the content script
        await chrome.scripting.executeScript({
          target: { tabId: tabId },
          files: ['contentScript.js']
        });
        
        Logger.info(`Successfully injected content script into tab ${tabId}`);
        
        // Wait a moment for the script to initialize
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (injectionError: any) {
        Logger.error(`Failed to inject content script into tab ${tabId}:`, injectionError);
        throw injectionError;
      }
    }
  }
}

new BackgroundServiceWorker();
