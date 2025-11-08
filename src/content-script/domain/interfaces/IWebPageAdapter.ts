import { WebAction } from "~/content-script/domain/entities/WebAction";

/**
 * Defines the contract for a page-specific adapter.
 * Adapters are responsible for knowing how to interact with specific web applications
 * that might have custom DOM structures or JavaScript APIs (e.g., Google Docs, Confluence).
 */
export interface IWebPageAdapter {
  canHandle(url: string): boolean; // Determines if this adapter can handle the current URL
  performAction(action: WebAction): Promise<any>;
  getPageContext?(): Promise<string>; // Optional: provide richer context for specific pages
}
