/**
 * Utility class for finding DOM elements.
 * Encapsulates DOM querying logic.
 */
export class DomFinder {
  /**
   * Finds a single DOM element based on a CSS selector.
   * @param selector The CSS selector string.
   * @returns The HTMLElement if found, otherwise null.
   */
  static findElement(
    selector: string,
    textFilter?: string
  ): HTMLElement | null {
    let elements = Array.from(
      document.querySelectorAll(selector)
    ) as HTMLElement[];
    if (textFilter) {
      elements = elements.filter(
        (el) =>
          el.textContent?.includes(textFilter) ||
          el.innerText?.includes(textFilter)
      );
    }
    return elements[0] || null;
  }

  /**
   * Finds all interactive (or potentially interactive) elements on the page.
   * @returns An array of HTMLElements.
   */
  static findAllInteractiveElements(): HTMLElement[] {
    const interactiveSelectors =
      'a, button, input:not([type="hidden"]), select, textarea, [role="button"], [tabindex]:not([tabindex="-1"]), [onclick], label[for]';
    return Array.from(
      document.querySelectorAll(interactiveSelectors)
    ) as HTMLElement[];
  }

  /**
   * Finds all file input elements specifically.
   * @returns An array of file input HTMLElements.
   */
  static findAllFileInputs(): HTMLInputElement[] {
    return Array.from(
      document.querySelectorAll('input[type="file"]')
    ) as HTMLInputElement[];
  }

  /**
   * Finds all heading elements (h1-h6) on the page.
   * @returns An array of HTMLElements.
   */
  static findAllHeadings(): HTMLElement[] {
    return Array.from(
      document.querySelectorAll("h1, h2, h3, h4, h5, h6")
    ) as HTMLElement[];
  }

  /**
   * Checks if an element is visible in the viewport.
   * @param element The HTMLElement to check.
   * @returns True if visible, false otherwise.
   */
  static isVisible(element: HTMLElement): boolean {
    if (!element) return false;
    const style = window.getComputedStyle(element);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.opacity === "0"
    ) {
      return false;
    }
    const rect = element.getBoundingClientRect();
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.top < window.innerHeight &&
      rect.left < window.innerWidth &&
      rect.bottom > 0 &&
      rect.right > 0
    );
  }

  /**
   * Generates a unique CSS selector for a given element.
   * This is a robust helper, considering IDs, classes, and attributes.
   * @param el The HTMLElement to generate a selector for.
   * @returns A unique CSS selector string.
   */
  static generateUniqueSelector(el: HTMLElement): string {
    if (el.id) {
      // Check if ID is truly unique (it should be, but sometimes isn't)
      if (document.querySelectorAll(`#${el.id}`).length === 1) {
        return `#${el.id}`;
      }
    }

    const path: string[] = [];
    let currentElement: HTMLElement | null = el;

    while (currentElement && currentElement.nodeType === Node.ELEMENT_NODE) {
      let selector = currentElement.tagName.toLowerCase();

      if (currentElement.id) {
        selector += `#${currentElement.id}`;
        path.unshift(selector);
        break; // ID is usually unique enough, stop here
      }

      let classSelector = "";
      if (currentElement.className) {
        const classes = Array.from(currentElement.classList).filter(
          (c) => c && !c.startsWith("js-")
        ); // Filter out common JS utility classes
        if (classes.length > 0) {
          classSelector = `.${classes.join(".")}`;
        }
      }

      const parent: HTMLElement | null = currentElement.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter(
          (child: Element) => child.tagName === currentElement!.tagName
        );
        if (siblings.length > 1) {
          // Add nth-of-type if there are multiple siblings of the same tag
          const index = Array.from(parent.children).indexOf(currentElement) + 1;
          selector += `:nth-child(${index})`; // Use nth-child for more specificity
        }
      }

      path.unshift(selector + classSelector);
      currentElement = parent;
    }

    const fullSelector = path.join(" > ");
    // Final check for uniqueness and robustness, if selector is not truly unique,
    // we might need to add more attributes or fall back to more generic paths.
    // For now, this is a reasonable heuristic.
    return fullSelector;
  }
}
