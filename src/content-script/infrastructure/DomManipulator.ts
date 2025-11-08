import { Logger } from "~/shared/utils/logger";

/**
 * Utility class for performing basic DOM manipulations.
 * Encapsulates DOM interaction logic.
 */
export class DomManipulator {
  /**
   * Clicks a given DOM element.
   * @param element The HTMLElement to click.
   * @returns True if successful, false otherwise.
   */
  static clickElement(element: HTMLElement): boolean {
    try {
      element.click();
      Logger.debug("Clicked element:", element);
      return true;
    } catch (error) {
      Logger.error("Error clicking element:", element, error);
      return false;
    }
  }

  /**
   * Types a value into an input or textarea element.
   * @param element The HTMLInputElement or HTMLTextAreaElement.
   * @param value The string value to type.
   * @returns True if successful, false otherwise.
   */
  static typeIntoElement(
    element: HTMLInputElement | HTMLTextAreaElement,
    value: string
  ): boolean {
    try {
      element.focus();
      element.value = value;
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
      Logger.debug(`Typed "${value}" into element:`, element);
      return true;
    } catch (error) {
      Logger.error(`Error typing into element:`, element, error);
      return false;
    }
  }

  /**
   * Scrolls the page or a specific element.
   * @param element The HTMLElement to scroll (or document.documentElement for page scroll).
   * @param scrollValue A string indicating scroll direction ('up', 'down', 'top', 'bottom') or 'to' for element.
   * @returns True if successful, false otherwise.
   */
  static scrollElement(
    element: HTMLElement,
    scrollValue?: string | null
  ): boolean {
    try {
      if (element === document.documentElement || element === document.body) {
        // Page scroll
        if (scrollValue === "down") {
          window.scrollBy({
            top: window.innerHeight * 0.8,
            behavior: "smooth",
          });
        } else if (scrollValue === "up") {
          window.scrollBy({
            top: -window.innerHeight * 0.8,
            behavior: "smooth",
          });
        } else if (scrollValue === "top") {
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else if (scrollValue === "bottom") {
          window.scrollTo({
            top: document.body.scrollHeight,
            behavior: "smooth",
          });
        } else {
          Logger.warn(`Invalid scroll value for page scroll: ${scrollValue}`);
          return false;
        }
      } else {
        // Element scrollIntoView
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      Logger.debug(`Scrolled element:`, element, `with value: ${scrollValue}`);
      return true;
    } catch (error) {
      Logger.error(`Error scrolling element:`, element, error);
      return false;
    }
  }

  /**
   * Highlights a given DOM element temporarily.
   * @param element The HTMLElement to highlight.
   * @returns True if successful, false otherwise.
   */
  static highlightElement(element: HTMLElement): boolean {
    try {
      const originalOutline = element.style.outline;
      const originalBackground = element.style.backgroundColor;
      element.style.outline = "2px solid yellow";
      element.style.backgroundColor = "rgba(255, 255, 0, 0.3)";

      setTimeout(() => {
        element.style.outline = originalOutline;
        element.style.backgroundColor = originalBackground;
      }, 3000);
      Logger.debug("Highlighted element:", element);
      return true;
    } catch (error) {
      Logger.error("Error highlighting element:", element, error);
      return false;
    }
  }

  static scrollPage(direction: string): void {
    if (direction === "down") {
      window.scrollBy({ top: window.innerHeight * 0.8, behavior: "smooth" });
    } else if (direction === "up") {
      window.scrollBy({ top: -window.innerHeight * 0.8, behavior: "smooth" });
    } else if (direction === "top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (direction === "bottom") {
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    }
    // You could add more sophisticated scrolling here, like to a specific element
  }

  /**
   * Extracts the innerText from a given DOM element.
   * @param element The HTMLElement to extract text from.
   * @returns The extracted text, or undefined if element is null/undefined or has no text.
   */
  static extractText(element: HTMLElement): string | undefined {
    try {
      const text = element.innerText?.trim();
      Logger.debug(
        `Extracted text from element:`,
        element,
        `Text: ${text?.slice(0, 50)}...`
      );
      return text || undefined;
    } catch (error) {
      Logger.error("Error extracting text from element:", element, error);
      return undefined;
    }
  }
}
