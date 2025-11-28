import { MessageType } from "~/shared/constants/MessageTypes";
import { Logger } from "~/shared/utils/logger";
import { WebAction } from "./domain/entities/WebAction";
import { WebPageInteractionService } from "./services/WebPageInteractionService";
import { GoogleDocsAdapter } from "./adapters/GoogleDocsAdapter";
import { ConfluenceAdapter } from "./adapters/ConfluenceAdapter";
import { IWebPageAdapter } from "./domain/interfaces/IWebPageAdapter";
import { WebActionType } from "~/shared/types/index.d";

// Immediate debug log to verify content script injection
console.log("[CONTENT SCRIPT DEBUG] Content script is loading...");
Logger.info("CONTENT SCRIPT STARTUP - Script file loaded successfully");

interface ContentScriptResponse {
  status: "success" | "error" | "ACK";
  message?: string;
  action?: WebActionType;
  type?: MessageType; // Allow for a message type in the response payload
  payload?: any;
}

/**
 * The ContentScript is responsible for:
 * 1. Listening for messages from the background script.
 * 2. Dispatching actions to the appropriate interaction service/adapter.
 * 3. Sending results/errors back to the background script.
 * 4. Potentially providing page context to the background script for AI.
 */
class ContentScript {
  private interactionService: WebPageInteractionService;
  private adapters: IWebPageAdapter[];

  constructor() {
    console.log("[CONTENT SCRIPT DEBUG] ContentScript constructor called");
    Logger.info("CONTENT SCRIPT STARTUP - Initializing ContentScript class");
    
    this.interactionService = new WebPageInteractionService();
    this.adapters = [
      new GoogleDocsAdapter(),
      new ConfluenceAdapter(),
      // Add more adapters here
    ];
    this.initializeListeners();
    Logger.info("Content Script initialized and listeners registered.");
    console.log("[CONTENT SCRIPT DEBUG] Content script fully initialized");
  }

  private initializeListeners(): void {
    console.log("[CONTENT SCRIPT DEBUG] Setting up message listeners...");
    chrome.runtime.onMessage.addListener(this.handleMessage.bind(this));
    Logger.info("CONTENT SCRIPT - Message listeners initialized");
    
    // Test runtime connection
    try {
      const extensionId = chrome.runtime.id;
      Logger.info(`CONTENT SCRIPT - Connected to extension ID: ${extensionId}`);
      console.log("[CONTENT SCRIPT DEBUG] Runtime connection test passed");
    } catch (error) {
      Logger.error("CONTENT SCRIPT - Runtime connection test failed:", error);
      console.error("[CONTENT SCRIPT DEBUG] Runtime connection failed:", error);
    }
  }

  private async handleMessage(
    message: chrome.runtime.Message,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: any) => void
  ): Promise<boolean> {
    console.log("[CONTENT SCRIPT DEBUG] Message received:", message.type);
    Logger.debug(
      `Content Script received message: ${message.type}`,
      message.payload
    );

    let finalResponse = {
      status: "error",
      message: "Content script failed to process message.",
      payload: {},
    };
    let isAsyncResponse = false; // Flag to indicate if sendResponse will be called asynchronously

    try {
      switch (message.type) {
        case 'PING':
          // Simple ping-pong for connection testing
          console.log("[CONTENT SCRIPT DEBUG] PING received, sending PONG");
          sendResponse({ status: 'success', message: 'PONG' });
          return false; // Synchronous response
          
        case MessageType.GET_PAGE_CONTEXT:
          isAsyncResponse = true; // This message type requires an async response
          console.log("[CONTENT SCRIPT DEBUG] Processing GET_PAGE_CONTEXT request");
          Logger.info("Content Script: GET_PAGE_CONTEXT received.");

          const context = await this.interactionService.getPageContext();
          console.log("[CONTENT SCRIPT DEBUG] Page context gathered, length:", context.length);
          finalResponse = {
            status: "success",
            message: "Page context retrieved successfully.",
            payload: { context },
          };
          break;

        case MessageType.EXECUTE_ACTION:
          isAsyncResponse = true; // This message type requires an async response
          Logger.info(
            "Content Script: EXECUTE_ACTION received.",
            message.payload
          );

          const actionPayload = message.payload as WebAction;
          // Ensure actionPayload is a valid WebAction instance or convert it if necessary
          const actionToPerform = new WebAction(
            actionPayload.type,
            actionPayload.selector,
            actionPayload.value,
            actionPayload.meta
          );

          // Perform the action and get the result/message
          const actionResult = await this.interactionService.performAction(
            actionToPerform
          );

          if (
            actionToPerform.type === "extract" &&
            actionResult &&
            actionResult.extractedText
          ) {
            finalResponse = {
              status: "success",
              message: `Extracted text for AI processing.`,
              payload: { extractedText: actionResult.extractedText },
            };
          } else {
            finalResponse = {
              status: actionResult.success ? "success" : "error",
              message:
                actionResult.message ||
                `Action ${actionToPerform.type} completed.`,
              payload: {}, // No specific payload for most actions
            };
          }
          break;

        // Add other message types if content script needs to handle them
        default:
          Logger.warn(
            `Content Script received unknown message type: ${message.type}`
          );
          finalResponse.message = `Unknown message type: ${message.type}`;
          break;
      }
    } catch (error: any) {
      Logger.error(
        `Error in content script handleMessage for type ${message.type}:`,
        error
      );
      finalResponse.message = `Error processing message: ${
        error.message || String(error)
      }`;
    } finally {
      // Always call sendResponse for async messages
      if (isAsyncResponse) {
        console.log("[CONTENT SCRIPT DEBUG] Sending response:", finalResponse.status);
        sendResponse(finalResponse);
      }
    }

    // Return true to indicate that sendResponse will be called asynchronously
    return isAsyncResponse;
  }

  private async executeWebAction(
    action: WebAction
  ): Promise<string | undefined> {
    // Check if a specific adapter can handle this action/page
    for (const adapter of this.adapters) {
      if (adapter.canHandle(window.location.href)) {
        Logger.info(
          `Using adapter: ${adapter.constructor.name} for action: ${action.type}`
        );
        await adapter.performAction(action);
        return;
      }
    }
    // If no specific adapter, use the generic interaction service
    await this.interactionService.performAction(action);
  }
}

// Create content script instance immediately
console.log("[CONTENT SCRIPT DEBUG] Creating ContentScript instance...");
new ContentScript();
console.log("[CONTENT SCRIPT DEBUG] ContentScript instance created successfully");
