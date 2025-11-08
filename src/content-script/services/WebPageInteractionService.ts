import { IWebPageInteractor } from "~/content-script/domain/interfaces/IWebPageInteractor";
import { WebAction } from "~/content-script/domain/entities/WebAction";
import { DomFinder } from "~/content-script/infrastructure/DomFinder";
import { DomManipulator } from "~/content-script/infrastructure/DomManipulator";
import { Logger } from "~/shared/utils/logger";
import { EnhancedPageContext } from "~/types/interface";
import { ActionResult } from "~/content-script/domain/interfaces/IActionResult";
import { IWebPageAdapter } from "~/content-script/domain/interfaces/IWebPageAdapter";
import { GoogleDocsAdapter } from "~/content-script/adapters/GoogleDocsAdapter";
import { ConfluenceAdapter } from "~/content-script/adapters/ConfluenceAdapter";

/**
 * Orchestrates web page interactions using DOM utilities.
 * Implements IWebPageInteractor for generic page actions.
 */
export class WebPageInteractionService implements IWebPageInteractor {
  private adapters: IWebPageAdapter[];

  constructor() {
    this.adapters = [
      new GoogleDocsAdapter(),
      new ConfluenceAdapter(),
      // Add other specific adapters here
    ];
  }

  /**
   * Performs a generic web action on the page.
   * This will be the fallback if no specific adapter handles the action.
   * @param action The WebAction to perform.
   * @returns A string message or extracted content if applicable.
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
        // If adapter returns a simple string, wrap it in an ActionResult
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
            }; // <--- NOW RETURNS AN ActionResult
          }
          return {
            success: false,
            message: "No element specified for extract action.",
          };

        // Add other actions like 'navigate', 'edit' here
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
   * Gathers detailed context about the current web page.
   * @returns A structured object containing page information.
   */
  async getPageContext(): Promise<string> {
    // Returns stringified JSON
    try {
      const url = window.location.href;
      const title = document.title;

      const bodyTextElement =
        document.querySelector("body") || document.documentElement;
      const bodyTextSummary = bodyTextElement
        ? bodyTextElement.innerText.slice(0, 1000)
        : ""; // Limit for context window

      const interactiveElements: EnhancedPageContext["interactiveElements"] =
        [];
      const headings: EnhancedPageContext["headings"] = [];

      // Collect interactive elements using DomFinder and DomManipulator
      DomFinder.findAllInteractiveElements().forEach((el, index) => {
        const element = el as HTMLElement;
        // DomFinder.isVisible can check visibility
        if (DomFinder.isVisible(element)) {
          const tag = element.tagName.toLowerCase();
          const text = (
            element.innerText ||
            element.getAttribute("placeholder") ||
            element.getAttribute("value") ||
            element.getAttribute("aria-label") ||
            ""
          ).trim();
          const selector = DomFinder.generateUniqueSelector(element); // Assuming DomFinder has this utility

          interactiveElements.push({
            tag,
            text: text.length > 100 ? text.slice(0, 100) + "..." : text, // Truncate long text
            selector,
            ariaLabel: element.getAttribute("aria-label") || undefined,
            role: element.getAttribute("role") || undefined,
            isVisible: true,
          });
        }
      });

      // Collect headings using DomFinder
      DomFinder.findAllHeadings().forEach((el) => {
        // No need for index if selector generation is robust
        const element = el as HTMLElement;
        headings.push({
          level: parseInt(element.tagName[1], 10),
          text: element.innerText.trim(),
          selector: DomFinder.generateUniqueSelector(element),
        });
      });

      const enhancedContext: EnhancedPageContext = {
        url,
        title,
        bodyTextSummary,
        interactiveElements,
        headings,
      };

      return JSON.stringify(enhancedContext, null, 2);
    } catch (error) {
      Logger.error(
        "Error getting page context in WebPageInteractionService:",
        error
      );
      throw new Error(
        `Failed to get page context: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
}
