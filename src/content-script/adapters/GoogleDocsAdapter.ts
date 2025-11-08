import { IWebPageAdapter } from "~/content-script/domain/interfaces/IWebPageAdapter";
import { WebAction } from "~/content-script/domain/entities/WebAction";
import { Logger } from "~/shared/utils/logger";

export class GoogleDocsAdapter implements IWebPageAdapter {
  canHandle(url: string): boolean {
    return url.includes("docs.google.com/document");
  }

  async performAction(action: WebAction): Promise<any> {
    Logger.info(`GoogleDocsAdapter handling action: ${action.toString()}`);
    // Google Docs uses a complex canvas-based rendering, so direct DOM manipulation
    // on its content isn't usually possible. You'd need to simulate key presses
    // or interact with its internal JavaScript APIs if exposed.
    // This is where the AI understanding of "edit this document" becomes critical.

    if (action.type === "edit" && action.value) {
      // This is highly simplified. Real Google Docs interaction is much harder.
      // You might need to focus the editor, then simulate typing.
      const editor = document.querySelector(".kix-appview-editor"); // Example selector
      if (editor) {
        // Focus the editor
        (editor as HTMLElement).focus();

        // Simulate typing. This is a very naive approach and might not work reliably.
        // For a robust solution, you'd need to explore Google Docs APIs or more advanced
        // keyboard event simulation.
        for (const char of action.value) {
          editor.dispatchEvent(
            new KeyboardEvent("keydown", { key: char, bubbles: true })
          );
          editor.dispatchEvent(
            new KeyboardEvent("keypress", { key: char, bubbles: true })
          );
          editor.dispatchEvent(
            new KeyboardEvent("keyup", { key: char, bubbles: true })
          );
        }
        Logger.info(`Simulated typing "${action.value}" into Google Docs.`);
        return true;
      } else {
        Logger.error("Google Docs editor not found.");
        throw new Error("Google Docs editor not found.");
      }
    } else if (action.type === "click") {
      // For simple buttons within Google Docs UI
      const element = document.querySelector(action.selector);
      if (element) {
        (element as HTMLElement).click();
        Logger.info(`Clicked element in Google Docs: ${action.selector}`);
        return true;
      } else {
        Logger.warn(
          `Element not found in Google Docs for click: ${action.selector}`
        );
        throw new Error(`Element not found: ${action.selector}`);
      }
    }

    Logger.warn(
      `GoogleDocsAdapter: Unsupported action type or missing value for action: ${action.type}`
    );
    throw new Error(`Unsupported action for Google Docs: ${action.type}`);
  }

  // Optional: Provide richer context for Google Docs
  async getPageContext(): Promise<string> {
    // You might try to extract visible text from the Google Docs canvas
    // This is often tricky, but some accessibility APIs or specific DOM structures might help.
    const content =
      document.querySelector(".kix-page-content-wrapper")?.textContent ||
      "Google Docs content not directly extractable.";
    return `Google Docs document. Title: ${
      document.title
    }. Partial Content: ${content.substring(0, 500)}...`;
  }
}
