import { WebAction } from "~/content-script/domain/entities/WebAction";
import { ActionResult } from "./IActionResult";

/**
 * Defines the contract for an object capable of interacting with a generic web page.
 */
export interface IWebPageInteractor {
  performAction(action: WebAction): Promise<ActionResult>;
  getPageContext(): Promise<string>;
  // Add more generic interaction methods as needed
}
