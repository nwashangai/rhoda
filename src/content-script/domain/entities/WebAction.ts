import { WebActionType } from "~/shared/types";

// Represents a generic action to be performed on the web page.
export class WebAction {
  constructor(
    public type: WebActionType,
    public selector: string, // CSS selector or XPath
    public value?: string | null, // Value for type/edit actions
    public meta?: Record<string, any> // Additional action-specific data
  ) {}

  toString(): string {
    return (
      `Action: ${this.type} on '${this.selector}'` +
      (this.value ? ` with value '${this.value}'` : "")
    );
  }
}
