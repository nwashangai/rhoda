import { IWebPageInteractor } from "~/content-script/domain/interfaces/IWebPageInteractor";
import { WebAction } from "~/content-script/domain/entities/WebAction";
import { DomFinder } from "~/content-script/infrastructure/DomFinder";
import { DomManipulator } from "~/content-script/infrastructure/DomManipulator";
import { ReadabilityPageProcessor } from "~/content-script/infrastructure/ReadabilityPageProcessor";
import { Logger } from "~/shared/utils/logger";
import { ActionResult } from "~/content-script/domain/interfaces/IActionResult";
import { IWebPageAdapter } from "~/content-script/domain/interfaces/IWebPageAdapter";
import { GoogleDocsAdapter } from "~/content-script/adapters/GoogleDocsAdapter";
import { ConfluenceAdapter } from "~/content-script/adapters/ConfluenceAdapter";

/**
 * Orchestrates web page interactions using DOM utilities.
 * Uses Readability for clean page content extraction and analysis.
 */
export class WebPageInteractionService implements IWebPageInteractor {
  private adapters: IWebPageAdapter[];

  constructor() {
    this.adapters = [
      new GoogleDocsAdapter(),
      new ConfluenceAdapter(),
    ];
  }

  /**
   * Performs a web action on the page based on LLM instructions.
   * Uses generic DOM manipulation - no specific logic handling.
   */
  public async performAction(action: WebAction): Promise<ActionResult> {
    Logger.info(`Performing action: ${action.type}`, action);

    // Check for specific adapters first
    const applicableAdapter = this.adapters.find((adapter) =>
      adapter.canHandle(window.location.href)
    );

    if (applicableAdapter) {
      const adapterResult = await applicableAdapter.performAction(action);
      if (
        adapterResult &&
        typeof adapterResult === "object" &&
        "success" in adapterResult
      ) {
        return adapterResult;
      } else if (adapterResult) {
        return { success: true, message: String(adapterResult) };
      }
    }

    try {
      let element: HTMLElement | null = null;
      if (action.selector) {
        element = DomFinder.findElement(
          action.selector,
          action.meta?.textFilter
        );
        if (!element) {
          return {
            success: false,
            message: `Element not found for selector: ${action.selector}`,
          };
        }
      }

      switch (action.type) {
        case "click":
          if (element) {
            DomManipulator.clickElement(element);
            return {
              success: true,
              message: `Clicked element: ${action.selector}`,
            };
          }
          return {
            success: false,
            message: "No element specified for click action.",
          };

        case "type":
          if (element && action.value !== undefined) {
            if (
              (element instanceof HTMLInputElement ||
                element instanceof HTMLTextAreaElement) &&
              typeof action.value === "string"
            ) {
              DomManipulator.typeIntoElement(element, action.value);
              return {
                success: true,
                message: `Typed "${action.value}" into element: ${action.selector}`,
              };
            } else {
              return {
                success: false,
                message: `Element is not a text input or textarea: ${action.selector}`,
              };
            }
          }
          return {
            success: false,
            message: "No element or value specified for type action.",
          };

        case "scroll":
          DomManipulator.scrollPage(action.value || "down");
          return {
            success: true,
            message: `Scrolled ${action.value || "down"}`,
          };

        case "highlight":
          if (element) {
            DomManipulator.highlightElement(element);
            return {
              success: true,
              message: `Highlighted element: ${action.selector}`,
            };
          }
          return {
            success: false,
            message: "No element specified for highlight action.",
          };

        case "extract":
          if (element) {
            const extractedText =
              element.innerText || element.textContent || "";
            return {
              success: true,
              message: "Text extracted.",
              extractedText: extractedText,
            };
          }
          return {
            success: false,
            message: "No element specified for extract action.",
          };

        case "navigate":
          if (action.value) {
            window.location.href = action.value;
            return { success: true, message: `Navigated to ${action.value}` };
          }
          return {
            success: false,
            message: "No URL specified for navigation.",
          };

        default:
          return {
            success: false,
            message: `Unsupported action type: ${action.type}`,
          };
      }
    } catch (error: any) {
      Logger.error(`Error performing action ${action.type}:`, error);
      return {
        success: false,
        message: `Error performing action: ${error.message || String(error)}`,
      };
    }
  }

  /**
   * Gathers comprehensive page context using Readability for clean content extraction.
   * Provides structured, meaningful information for LLM reasoning.
   */
  async getPageContext(): Promise<string> {
    try {
      Logger.info("Gathering page context using Readability processor...");
      
      // Use Readability to process the page
      const processedContext = ReadabilityPageProcessor.processPage();
      
      Logger.info("Readability processing completed:", {
        readableTitle: processedContext.readableContent?.title,
        readableLength: processedContext.readableContent?.textContent?.length,
        interactiveElements: processedContext.interactiveElements.length,
        forms: processedContext.forms.length,
        fileInputs: processedContext.interactiveElements.filter(el => el.type === 'file').length
      });
      
      // Convert to JSON for LLM consumption
      const contextJson = JSON.stringify(processedContext, null, 2);
      
      Logger.debug(`Generated clean context: ${contextJson.length} characters`);
      
      return contextJson;
      
    } catch (error) {
      Logger.error("Error processing page with Readability:", error);
      
      // Fallback to basic context if Readability fails
      const fallbackContext = {
        url: window.location.href,
        originalTitle: document.title,
        metaDescription: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
        readableContent: null,
        interactiveElements: [],
        forms: [],
        headings: [],
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight,
          scrollTop: window.scrollY,
          scrollLeft: window.scrollX,
        },
        processingInfo: {
          originalContentLength: document.body?.innerText?.length || 0,
          readableContentLength: 0,
          interactiveElementsCount: 0,
          formsCount: 0,
          timestamp: Date.now()
        },
        error: error instanceof Error ? error.message : String(error)
      };
      
      return JSON.stringify(fallbackContext, null, 2);
    }
  }
}