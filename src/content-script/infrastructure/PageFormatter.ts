import { PageData } from "./PageParser";

export function formatPageDataForLLM(
  pageData: PageData, // Pass the entire PageData object now
  userQuery: string,
  relevantMainContent?: string // Optional, if using semantic chunking
): string {
  let formattedData = `
# Current Webpage Context

**URL:** ${pageData.url}
**Title:** ${pageData.pageTitle}

## User Request
\`\`\`
${userQuery}
\`\`\`
`;

  // Add Document Tool Data if detected
  if (pageData.documentToolData) {
    formattedData += `
## Document Tool Detected
**Tool Type:** ${pageData.documentToolData.toolType}
**Document Title:** ${pageData.documentToolData.documentTitle || "N/A"}
**Document ID:** ${pageData.documentToolData.documentId || "N/A"}
**Document Status:** ${pageData.documentToolData.documentStatus || "N/A"}
`;
  }

  // Use relevantMainContent if provided, otherwise fallback to full mainContent
  const contentToDisplay = relevantMainContent || pageData.mainContent;
  if (contentToDisplay.length > 0) {
    formattedData += `
## Main Page Content (Summary/Relevant Snippets)
\`\`\`
${contentToDisplay}
\`\`\`
`;
  }

  // Add Headings for structure
  if (pageData.headings.length > 0) {
    formattedData += `
## Headings
`;
    pageData.headings.forEach((h) => {
      formattedData += `* ${h.tagName}: "${h.text}" (Selector: \`${h.selector}\`)\n`;
    });
  }

  // Add Forms
  if (pageData.forms.length > 0) {
    formattedData += `
## Forms
`;
    pageData.forms.forEach((form, formIndex) => {
      formattedData += `**Form ${formIndex + 1}** (Text: "${
        form.text
      }", Selector: \`${form.selector}\`)\n`;
      form.fields?.forEach((field) => {
        formattedData += `  - Type: \`${field.type}\`, Name: \`${
          field.name || "N/A"
        }\`, Label: "${field.text || field.placeholder || "N/A"}", Value: "${
          field.value || "N/A"
        }" (Selector: \`${field.selector}\`)\n`;
      });
      formattedData += "\n";
    });
  }

  // Add Tables
  if (pageData.tables.length > 0) {
    formattedData += `
## Tables
`;
    pageData.tables.forEach((table, tableIndex) => {
      formattedData += `**Table ${tableIndex + 1}** (Text: "${
        table.text
      }", Selector: \`${table.selector}\`)\n`;
      table.rows?.slice(0, 5).forEach((row) => {
        // Limit rows to avoid overwhelming LLM
        formattedData += `  - | ${row.join(" | ")} |\n`;
      });
      if (table.rows && table.rows.length > 5) {
        formattedData += `  ... (truncated ${
          table.rows.length - 5
        } more rows)\n`;
      }
      formattedData += "\n";
    });
  }

  // Add Interactive Elements
  if (pageData.interactiveElements.length > 0) {
    formattedData += `
## Interactive Elements (Other)
`;
    pageData.interactiveElements.forEach((el, index) => {
      formattedData += `**${index + 1}. Type:** \`${el.type}\`\n`;
      if (el.text) formattedData += `   **Text:** "${el.text}"\n`;
      if (el.value) formattedData += `   **Current Value:** "${el.value}"\n`;
      if (el.placeholder)
        formattedData += `   **Placeholder:** "${el.placeholder}"\n`;
      if (el.name) formattedData += `   **Name:** \`${el.name}\`\n`;
      if (el.href) formattedData += `   **Link:** "${el.href}"\n`;
      if (el.ariaLabel)
        formattedData += `   **ARIA Label:** "${el.ariaLabel}"\n`;
      if (el.role) formattedData += `   **Role:** \`${el.role}\`\n`;
      if (el.selector) formattedData += `   **Selector:** \`${el.selector}\`\n`;
      formattedData += "\n";
    });
  }

  formattedData += `
Based on the user's request and the provided page context, determine the most appropriate action.
If a simple action (like click, type, navigate) is sufficient, output a JSON object:
\`\`\`json
{ "action": "click" | "type" | "navigate" | "check" | "uncheck" | "select", "selector": "CSS_SELECTOR", "value"?: "TEXT_TO_TYPE" | "URL" | "OPTION_VALUE" }
\`\`\`
If the task requires deeper analysis or external knowledge, or if you cannot confidently determine an action, state "DELEGATE:" followed by a clear, specific question for a more powerful AI.
`;

  return formattedData.trim();
}
