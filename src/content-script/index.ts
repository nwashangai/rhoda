import { MessageType } from "~/shared/constants/MessageTypes";
import { Logger } from "~/shared/utils/logger";
import { WebAction } from "./domain/entities/WebAction";
import { WebPageInteractionService } from "./services/WebPageInteractionService";
import { GoogleDocsAdapter } from "./adapters/GoogleDocsAdapter";
import { ConfluenceAdapter } from "./adapters/ConfluenceAdapter";
import { IWebPageAdapter } from "./domain/interfaces/IWebPageAdapter";
import { WebActionType } from "~/shared/types/index.d";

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
    this.interactionService = new WebPageInteractionService();
    this.adapters = [
      new GoogleDocsAdapter(),
      new ConfluenceAdapter(),
      // Add more adapters here
    ];
    this.initializeListeners();
    Logger.info("Content Script initialized.");
  }

  private initializeListeners(): void {
    chrome.runtime.onMessage.addListener(this.handleMessage.bind(this));
  }

  private async handleMessage(
    message: chrome.runtime.Message,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: any) => void
  ): Promise<boolean> {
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
        case MessageType.GET_PAGE_CONTEXT:
          isAsyncResponse = true; // This message type requires an async response
          Logger.info("Content Script: GET_PAGE_CONTEXT received.");

          const context = await this.interactionService.getPageContext();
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

new ContentScript();
