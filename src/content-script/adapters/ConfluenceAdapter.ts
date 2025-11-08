import { IWebPageAdapter } from "~/content-script/domain/interfaces/IWebPageAdapter";
import { WebAction } from "~/content-script/domain/entities/WebAction";
import { Logger } from "~/shared/utils/logger";

export class ConfluenceAdapter implements IWebPageAdapter {
  canHandle(url: string): boolean {
    return url.includes("atlassian.net/wiki"); // Adjust this for your Confluence instance
  }

  async performAction(action: WebAction): Promise<any> {
    Logger.info(`ConfluenceAdapter handling action: ${action.toString()}`);

    if (action.type === "edit" && action.value) {
      // Confluence often uses a rich text editor (e.g., TinyMCE or its own custom editor).
      // Direct DOM manipulation inside iframes or complex editor components is challenging.
      // You might need to find the editor's iframe, get its contentDocument, and then
      // interact with the editable area.
      const editorIframe = document.querySelector("iframe#wysiwygTextarea"); // Common Confluence editor iframe ID
      if (editorIframe && (editorIframe as HTMLIFrameElement).contentDocument) {
        const editorBody = (editorIframe as HTMLIFrameElement).contentDocument
          ?.body;
        if (editorBody) {
          editorBody.focus();
          // This is a very basic append. For real editing, you'd need to insert at cursor, replace, etc.
          editorBody.innerHTML += action.value;
          Logger.info(`Appended "${action.value}" to Confluence editor.`);
          return true;
        }
      } else {
        Logger.error(
          "Confluence editor iframe or its content document not found."
        );
        throw new Error("Confluence editor not found.");
      }
    } else if (action.type === "click") {
      const element = document.querySelector(action.selector);
      if (element) {
        (element as HTMLElement).click();
        Logger.info(`Clicked element in Confluence: ${action.selector}`);
        return true;
      } else {
        Logger.warn(
          `Element not found in Confluence for click: ${action.selector}`
        );
        throw new Error(`Element not found: ${action.selector}`);
      }
    }

    Logger.warn(
      `ConfluenceAdapter: Unsupported action type or missing value for action: ${action.type}`
    );
    throw new Error(`Unsupported action for Confluence: ${action.type}`);
  }
}
