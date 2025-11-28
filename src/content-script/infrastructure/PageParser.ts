/**
 * Interface representing a parsed interactive or significant element from the DOM.
 */
export interface ParsedElement {
  id?: string; // HTML ID if available
  type: string; // e.g., 'button', 'input', 'link', 'text', 'heading', 'form', 'table', 'document_tool_meta'
  tagName: string; // Original HTML tag name (e.g., 'BUTTON', 'INPUT')
  selector: string; // A CSS selector to uniquely identify the element
  text?: string; // Visible text content (for buttons, links, headings, form labels)
  value?: string; // Current value for inputs/textareas/selects
  placeholder?: string;
  name?: string; // Input name attribute
  href?: string; // Link destination
  ariaLabel?: string;
  role?: string; // ARIA role
  isVisible: boolean; // Whether the element is currently visible to the user
  // For forms/tables, this might contain nested ParsedElement[] or a structured representation
  fields?: ParsedElement[]; // For forms
  rows?: string[][]; // For tables (simple 2D array of text content)
  // Tool-specific metadata
  toolType?: string; // e.g., 'Google Docs', 'Confluence', 'Jira'
  documentTitle?: string;
  documentAuthor?: string;
  documentStatus?: string; // e.g., 'Draft', 'Published', 'Open', 'In Progress'
  documentId?: string; // Confluence page ID, Jira issue key, etc.
}

/**
 * Represents the structured data extracted from a webpage.
 */
export interface PageData {
  pageTitle: string;
  url: string;
  mainContent: string; // Summarized or chunked main text content
  interactiveElements: ParsedElement[];
  headings: ParsedElement[];
  forms: ParsedElement[]; // Now includes forms
  tables: ParsedElement[]; // Now includes tables
  documentToolData?: ParsedElement; // Optional: data specific to a detected document tool
}

// --- Helper Functions (keep these as private methods or move to a separate utility file) ---

/**
 * Helper function to generate a robust CSS selector for an element.
 * Tries ID, data attributes, name, ARIA label, then a generic Nth-of-type selector.
 */
function getElementSelector(el: Element): string {
  if (el.id) return `#${el.id}`;
  // Add common data attributes used for automation/testing
  if (el.hasAttribute("data-test-id"))
    return `[data-test-id="${el.getAttribute("data-test-id")}"]`;
  if (el.hasAttribute("data-qa-id"))
    return `[data-qa-id="${el.getAttribute("data-qa-id")}"]`;
  if (el.hasAttribute("data-automation-id"))
    return `[data-automation-id="${el.getAttribute("data-automation-id")}"]`;
  if (el.hasAttribute("name")) return `[name="${el.getAttribute("name")}"]`;
  if (el.hasAttribute("aria-label"))
    return `[aria-label="${el.getAttribute("aria-label")}"]`;
  if (el.hasAttribute("role") && el.getAttribute("role") === "button")
    return `${el.tagName.toLowerCase()}[role="button"]`; // Specific role selector

  // Fallback to a more generic, but less robust, selector
  // Use a unique Nth-of-type selector relative to its parent if possible
  if (el.parentElement) {
    const siblings = Array.from(el.parentElement.children);
    const sameTagSiblings = siblings.filter((s) => s.tagName === el.tagName);
    if (sameTagSiblings.length > 1) {
      const indexInSiblings = sameTagSiblings.indexOf(el);
      return `${getElementSelector(
        el.parentElement
      )} > ${el.tagName.toLowerCase()}:nth-of-type(${indexInSiblings + 1})`;
    }
    return `${getElementSelector(
      el.parentElement
    )} > ${el.tagName.toLowerCase()}`;
  }
  return el.tagName.toLowerCase(); // Least specific, might match many
}

/**
 * Helper to check if an element is visible in the DOM.
 */
function isElementVisible(el: Element): boolean {
  if (!(el instanceof HTMLElement || el instanceof SVGElement)) return false;
  const style = window.getComputedStyle(el);
  const rect = el.getBoundingClientRect();

  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    style.opacity !== "0" &&
    rect.width > 0 &&
    rect.height > 0 &&
    rect.x < window.innerWidth &&
    rect.y < window.innerHeight &&
    rect.x + rect.width > 0 &&
    rect.y + rect.height > 0
  );
}

// --- PageParser Class ---

/**
 * A class responsible for parsing the current webpage's DOM and extracting
 * relevant information in a structured format.
 */
export class PageParser {
  private document: Document;
  private window: Window;

  constructor(
    documentContext: Document = document,
    windowContext: Window = window
  ) {
    this.document = documentContext;
    this.window = windowContext;
  }

  /**
   * Parses the current webpage to extract its title, URL, main content,
   * interactive elements, forms, tables, and specific document tool data.
   */
  public parseCurrentPage(): PageData {
    const pageTitle = this.document.title;
    const url = this.window.location.href;

    const mainContent = this.extractMainContent();
    const interactiveElements = this.extractInteractiveElements();
    const headings = this.extractHeadings();
    const forms = this.extractForms();
    const tables = this.extractTables();
    const documentToolData = this.extractDocumentToolData(url); // New method

    return {
      pageTitle,
      url,
      mainContent,
      interactiveElements,
      headings,
      forms,
      tables,
      documentToolData,
    };
  }

  /**
   * Extracts significant text content from the page.
   * Can be extended with more sophisticated text extraction and filtering.
   */
  private extractMainContent(): string {
    const bodyTextChunks: string[] = [];
    // Prioritize visible text from common content elements
    this.document
      .querySelectorAll(
        'p, li, span, div.text, article, section, [role="main"], [role="document"]'
      )
      .forEach((el) => {
        if (
          isElementVisible(el) &&
          el.textContent &&
          el.textContent.trim().length > 20
        ) {
          bodyTextChunks.push(el.textContent.trim());
        }
      });
    // Add text from inputs/textareas for context
    this.document
      .querySelectorAll('input[type="text"], input[type="search"], textarea')
      .forEach((el) => {
        if (
          isElementVisible(el) &&
          (el as HTMLInputElement | HTMLTextAreaElement).value.trim().length > 0
        ) {
          bodyTextChunks.push(
            `Input field "${
              (el as HTMLInputElement | HTMLTextAreaElement).name ||
              (el as HTMLInputElement | HTMLTextAreaElement).id ||
              el.getAttribute("aria-label") ||
              "unnamed"
            }": "${(
              el as HTMLInputElement | HTMLTextAreaElement
            ).value.trim()}"`
          );
        }
      });

    // Join with double newline for readability, limit total length
    return bodyTextChunks.join("\n\n").substring(0, 5000); // Limit raw text length for initial processing
  }

  /**
   * Extracts all visible interactive elements (buttons, links, inputs, etc.).
   */
  private extractInteractiveElements(): ParsedElement[] {
    const elements: ParsedElement[] = [];
    this.document
      .querySelectorAll(
        'button, a, input, textarea, select, [role="button"], [role="link"], [role="checkbox"], [role="radio"]'
      )
      .forEach((el) => {
        const visible = isElementVisible(el);
        if (!visible) return;

        const parsedElement: ParsedElement = {
          id: el.id || undefined,
          type: el.tagName.toLowerCase(),
          tagName: el.tagName,
          selector: getElementSelector(el),
          isVisible: visible,
          text:
            el.textContent?.trim() ||
            el.getAttribute("aria-label")?.trim() ||
            el.getAttribute("title")?.trim() ||
            undefined,
          ariaLabel: el.getAttribute("aria-label")?.trim() || undefined,
          role: el.getAttribute("role")?.trim() || undefined,
        };

        if (
          el instanceof HTMLInputElement ||
          el instanceof HTMLTextAreaElement
        ) {
          parsedElement.value = el.value;
          parsedElement.placeholder = el.placeholder;
          parsedElement.name = el.name;
          if (el instanceof HTMLInputElement && el.type === "submit") {
            parsedElement.type = "submit_button";
          } else if (el instanceof HTMLInputElement && el.type === "checkbox") {
            parsedElement.type = "checkbox";
            parsedElement.value = (el as HTMLInputElement).checked
              ? "checked"
              : "unchecked";
          } else if (el instanceof HTMLInputElement && el.type === "radio") {
            parsedElement.type = "radio";
            parsedElement.value = (el as HTMLInputElement).checked
              ? "checked"
              : "unchecked";
          }
        } else if (el instanceof HTMLAnchorElement) {
          parsedElement.href = el.href;
        } else if (el instanceof HTMLSelectElement) {
          parsedElement.value = el.value;
          parsedElement.text = Array.from(el.options)
            .map((opt) => opt.text)
            .join(", "); // List options
        } else if (el.getAttribute("role") === "button") {
          // Handle ARIA buttons
          parsedElement.type = "button";
        } else if (el.getAttribute("role") === "link") {
          // Handle ARIA links
          parsedElement.type = "link";
          parsedElement.href = el.getAttribute("href") || undefined;
        }

        elements.push(parsedElement);
      });
    return elements;
  }

  /**
   * Extracts headings for structural context.
   */
  private extractHeadings(): ParsedElement[] {
    const headings: ParsedElement[] = [];
    this.document.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((el) => {
      if (
        isElementVisible(el) &&
        el.textContent &&
        el.textContent.trim().length > 0
      ) {
        headings.push({
          id: el.id || undefined,
          type: "heading",
          tagName: el.tagName,
          selector: getElementSelector(el),
          text: el.textContent.trim(),
          isVisible: true,
        });
      }
    });
    return headings;
  }

  /**
   * Extracts data from HTML forms.
   */
  public extractForms(): ParsedElement[] {
    const forms: ParsedElement[] = [];
    this.document.querySelectorAll("form").forEach((formEl, formIndex) => {
      if (!isElementVisible(formEl)) return;

      const formFields: ParsedElement[] = [];
      formEl
        .querySelectorAll(
          'input, textarea, select, button[type="submit"], [role="checkbox"], [role="radio"]'
        )
        .forEach((fieldEl) => {
          if (!isElementVisible(fieldEl)) return;

          const field: ParsedElement = {
            id: fieldEl.id || undefined,
            type: fieldEl.tagName.toLowerCase(),
            tagName: fieldEl.tagName,
            selector: getElementSelector(fieldEl),
            isVisible: true,
            text:
              fieldEl.textContent?.trim() ||
              fieldEl.getAttribute("aria-label")?.trim() ||
              fieldEl.getAttribute("title")?.trim() ||
              undefined,
            ariaLabel: fieldEl.getAttribute("aria-label")?.trim() || undefined,
            role: fieldEl.getAttribute("role")?.trim() || undefined,
          };

          if (
            fieldEl instanceof HTMLInputElement ||
            fieldEl instanceof HTMLTextAreaElement
          ) {
            field.value = fieldEl.value;
            field.placeholder = fieldEl.placeholder;
            field.name = fieldEl.name;
            if (fieldEl instanceof HTMLInputElement) {
              if (fieldEl.type === "submit") field.type = "submit_button";
              else if (fieldEl.type === "checkbox")
                field.value = fieldEl.checked ? "checked" : "unchecked";
              else if (fieldEl.type === "radio")
                field.value = fieldEl.checked ? "checked" : "unchecked";
            }
          } else if (fieldEl instanceof HTMLSelectElement) {
            field.value = fieldEl.value;
            field.text = Array.from(fieldEl.options)
              .map((opt) => opt.text)
              .join(", ");
          } else if (
            fieldEl.getAttribute("role") === "checkbox" ||
            fieldEl.getAttribute("role") === "radio"
          ) {
            field.type = fieldEl.getAttribute("role") || "";
            field.value =
              fieldEl.getAttribute("aria-checked") === "true"
                ? "checked"
                : "unchecked";
          }

          formFields.push(field);
        });

      forms.push({
        id: formEl.id || undefined,
        type: "form",
        tagName: "FORM",
        selector: getElementSelector(formEl),
        isVisible: true,
        text:
          formEl.getAttribute("aria-label") ||
          formEl.getAttribute("name") ||
          `Form ${formIndex + 1}`,
        fields: formFields,
      });
    });
    return forms;
  }

  /**
   * Extracts data from HTML tables.
   */
  public extractTables(): ParsedElement[] {
    const tables: ParsedElement[] = [];
    this.document.querySelectorAll("table").forEach((tableEl, tableIndex) => {
      if (!isElementVisible(tableEl)) return;

      const rows: string[][] = [];
      tableEl.querySelectorAll("tr").forEach((rowEl) => {
        const rowData: string[] = [];
        rowEl.querySelectorAll("th, td").forEach((cellEl) => {
          rowData.push(cellEl.textContent?.trim() || "");
        });
        if (rowData.length > 0) {
          rows.push(rowData);
        }
      });

      if (rows.length > 0) {
        tables.push({
          id: tableEl.id || undefined,
          type: "table",
          tagName: "TABLE",
          selector: getElementSelector(tableEl),
          isVisible: true,
          text:
            tableEl.getAttribute("aria-label") ||
            tableEl.caption?.textContent ||
            `Table ${tableIndex + 1}`,
          rows: rows,
        });
      }
    });
    return tables;
  }

  /**
   * Detects and extracts specific metadata/content for known document tools.
   * This is where tool-specific heuristics are applied.
   */
  private extractDocumentToolData(url: string): ParsedElement | undefined {
    let toolType: string | undefined;
    let documentTitle: string | undefined;
    let documentId: string | undefined;
    let documentStatus: string | undefined; // e.g., Jira status, Confluence page status

    // --- Google Docs ---
    if (url.includes("docs.google.com/document/d/")) {
      toolType = "Google Docs";
      documentId = url.split("/d/")[1]?.split("/")[0];
      documentTitle = this.document
        .querySelector(".docs-title-input")
        ?.textContent?.trim();
      // Google Docs is highly dynamic; extracting content beyond basic text is complex.
      // We rely heavily on mainContent for the actual document text.
      // Actionable items might be 'File' menu, 'Share' button, etc.
    }
    // --- Confluence ---
    else if (url.includes("atlassian.net/wiki/spaces/")) {
      toolType = "Confluence";
      documentTitle = this.document
        .querySelector("#title-text")
        ?.textContent?.trim();
      documentId =
        this.document
          .querySelector('meta[name="ajs-page-id"]')
          ?.getAttribute("content") || undefined;
      documentStatus =
        this.document
          .querySelector(".page-status-lozenge")
          ?.textContent?.trim() || undefined;
    }
    // --- Jira ---
    else if (url.includes("atlassian.net/jira/software/projects/")) {
      toolType = "Jira";
      documentId =
        this.document.querySelector("#key-val")?.textContent?.trim() ||
        this.document
          .querySelector(
            '[data-test-id="issue.views.issue-base.foundation.summary.heading"]'
          )
          ?.textContent?.trim();
      documentTitle =
        this.document.querySelector("#summary-val")?.textContent?.trim() ||
        this.document
          .querySelector(
            '[data-test-id="issue.views.issue-base.foundation.summary.heading"]'
          )
          ?.getAttribute("aria-label")
          ?.trim();
      documentStatus =
        this.document.querySelector("#status-val")?.textContent?.trim() ||
        this.document
          .querySelector(
            '[data-test-id="issue.views.issue-base.foundation.status.status-field-status"]'
          )
          ?.textContent?.trim();
    }
    // --- Notion ---
    else if (url.includes("notion.so/")) {
      toolType = "Notion";
      documentTitle = this.document
        .querySelector(".notion-page-title-text")
        ?.textContent?.trim();
      documentId = url.split("/").pop()?.split("?")[0]; // Notion IDs are part of the URL path
    }
    // --- ClickUp ---
    else if (url.includes("app.clickup.com/")) {
      toolType = "ClickUp";
      documentTitle =
        this.document
          .querySelector(".task-name__overlay")
          ?.textContent?.trim() ||
        this.document
          .querySelector(".cu-task-view__heading-text")
          ?.textContent?.trim();
      // ClickUp IDs are often in the URL, e.g., /t/123456789/
      const match = url.match(/\/t\/(\d+)/);
      documentId = match ? match[1] : undefined;
      documentStatus =
        this.document
          .querySelector(".cu-task-status__name")
          ?.textContent?.trim() || undefined;
    }

    if (toolType) {
      return {
        type: "document_tool_meta",
        tagName: "META", // A pseudo-tag for metadata
        selector: "body", // General selector for page context
        isVisible: true,
        toolType,
        documentTitle,
        documentId,
        documentStatus,
      };
    }
    return undefined;
  }
}
