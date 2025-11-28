import { Logger } from "~/shared/utils/logger";

/**
 * Utility class for cleaning and extracting meaningful page content.
 * Removes ads, navigation, footers, and other noise to provide clean content to LLM.
 */
export class PageContentCleaner {
  
  private static readonly AD_SELECTORS = [
    // Common ad containers
    '.ad', '.ads', '.advertisement', '.ad-box', '.google-ad',
    '.ad-banner', '.ad-wrapper', '.ad-container', '.ad-content',
    '.banner-ad', '.sidebar-ads', '.header-ads', '.footer-ads',
    
    // ID-based ad selectors
    '#ad', '#ads', '#advertisement', '#ad-banner',
    'div[id*="ad-"]', 'div[id*="ads-"]', 'div[id*="google-ad"]',
    'div[class*="ad-"]', 'div[class*="ads-"]', 'div[class*="advertisement"]',
    
    // Google AdSense and common ad networks
    'iframe[src*="ads.google.com"]', 'iframe[src*="doubleclick.net"]',
    'iframe[src*="googlesyndication.com"]', 'iframe[src*="amazon-adsystem.com"]',
    '.adsbygoogle', '.google-auto-placed',
    
    // Social media widgets
    '.fb-like', '.twitter-follow-button', '.social-share',
    'iframe[src*="facebook.com/plugins"]', 'iframe[src*="twitter.com/widgets"]',
    
    // Cookie banners and popups
    '.cookie-banner', '.cookie-notice', '.gdpr-banner',
    '.popup', '.modal', '.overlay', '[role="dialog"]',
    
    // Navigation and UI clutter
    '.nav', '.navigation', '.navbar', '.menu', '.sidebar',
    '.header', '.footer', '.breadcrumb', '.pagination',
    '.related-articles', '.recommended', '.trending'
  ];

  private static readonly NOISE_SELECTORS = [
    // Scripts and styles
    'script', 'style', 'noscript',
    
    // Hidden elements
    '[hidden]', '[style*="display: none"]', '[style*="visibility: hidden"]',
    '.hidden', '.invisible', '.sr-only',
    
    // Comments and meta
    '.comments', '.comment-section', '.meta', '.metadata',
    '.share-buttons', '.social-media', '.tags'
  ];

  /**
   * Extracts clean, meaningful content from the current page.
   * @returns Object containing clean text and structured content
   */
  public static getCleanPageContent(): {
    cleanText: string;
    title: string;
    mainContent: string;
    headings: string[];
    links: Array<{ text: string; href: string }>;
    lists: string[];
    paragraphs: string[];
  } {
    try {
      Logger.info("Starting page content cleaning...");
      
      // Clone the document body to work offline
      const bodyClone = document.body.cloneNode(true) as HTMLElement;
      
      // Remove ads and noise
      this.removeElementsBySelectors(bodyClone, [...this.AD_SELECTORS, ...this.NOISE_SELECTORS]);
      
      // Try to identify main content area
      const mainContent = this.extractMainContent(bodyClone);
      
      // Extract structured content
      const result = {
        cleanText: this.getCleanText(bodyClone),
        title: document.title || '',
        mainContent: this.getCleanText(mainContent),
        headings: this.extractHeadings(bodyClone),
        links: this.extractLinks(bodyClone),
        lists: this.extractLists(bodyClone),
        paragraphs: this.extractParagraphs(bodyClone)
      };
      
      Logger.info("Page content cleaning completed", {
        cleanTextLength: result.cleanText.length,
        headingsCount: result.headings.length,
        linksCount: result.links.length,
        listsCount: result.lists.length,
        paragraphsCount: result.paragraphs.length
      });
      
      return result;
      
    } catch (error) {
      Logger.error("Error during page content cleaning:", error);
      
      // Fallback to basic text extraction
      return {
        cleanText: document.body.innerText || document.body.textContent || '',
        title: document.title || '',
        mainContent: '',
        headings: [],
        links: [],
        lists: [],
        paragraphs: []
      };
    }
  }

  /**
   * Removes elements matching the provided selectors from the clone.
   */
  private static removeElementsBySelectors(container: HTMLElement, selectors: string[]): void {
    selectors.forEach(selector => {
      try {
        const elements = container.querySelectorAll(selector);
        elements.forEach(element => {
          if (element.parentNode) {
            element.parentNode.removeChild(element);
          }
        });
      } catch (error) {
        // Ignore invalid selectors
        Logger.debug(`Invalid selector skipped: ${selector}`);
      }
    });
  }

  /**
   * Attempts to identify and extract the main content area.
   */
  private static extractMainContent(container: HTMLElement): HTMLElement {
    // Try common main content selectors in order of preference
    const mainSelectors = [
      'main',
      '[role="main"]',
      '.main-content',
      '.content',
      '.article-content',
      '.post-content',
      '#main',
      '#content',
      '.container .content',
      'article'
    ];

    for (const selector of mainSelectors) {
      const mainElement = container.querySelector(selector) as HTMLElement;
      if (mainElement && this.hasSubstantialContent(mainElement)) {
        Logger.debug(`Found main content using selector: ${selector}`);
        return mainElement;
      }
    }

    // Fallback: find the element with the most text content
    return this.findElementWithMostContent(container);
  }

  /**
   * Checks if an element has substantial text content.
   */
  private static hasSubstantialContent(element: HTMLElement): boolean {
    const text = element.innerText || element.textContent || '';
    return text.trim().length > 100; // At least 100 characters
  }

  /**
   * Finds the element with the most text content.
   */
  private static findElementWithMostContent(container: HTMLElement): HTMLElement {
    let maxLength = 0;
    let bestElement = container;

    const candidates = container.querySelectorAll('div, section, article');
    candidates.forEach(element => {
      const text = element.textContent || '';
      if (text.length > maxLength) {
        maxLength = text.length;
        bestElement = element as HTMLElement;
      }
    });

    return bestElement;
  }

  /**
   * Extracts clean text from an element.
   */
  private static getCleanText(element: HTMLElement): string {
    const text = element.innerText || element.textContent || '';
    return text
      .replace(/\s+/g, ' ') // Normalize whitespace
      .replace(/\n\s*\n/g, '\n') // Remove extra newlines
      .trim();
  }

  /**
   * Extracts all headings from the container.
   */
  private static extractHeadings(container: HTMLElement): string[] {
    const headings: string[] = [];
    const headingElements = container.querySelectorAll('h1, h2, h3, h4, h5, h6');
    
    headingElements.forEach(heading => {
      const text = heading.textContent?.trim();
      if (text && text.length > 0) {
        headings.push(text);
      }
    });

    return headings;
  }

  /**
   * Extracts meaningful links from the container.
   */
  private static extractLinks(container: HTMLElement): Array<{ text: string; href: string }> {
    const links: Array<{ text: string; href: string }> = [];
    const linkElements = container.querySelectorAll('a[href]');

    linkElements.forEach(link => {
      const text = link.textContent?.trim();
      const href = link.getAttribute('href');
      
      if (text && href && text.length > 0 && text.length < 100) {
        // Filter out very short or very long link texts
        links.push({ text, href });
      }
    });

    return links.slice(0, 20); // Limit to first 20 meaningful links
  }

  /**
   * Extracts list items from the container.
   */
  private static extractLists(container: HTMLElement): string[] {
    const lists: string[] = [];
    const listElements = container.querySelectorAll('ul, ol');

    listElements.forEach(list => {
      const items: string[] = [];
      const listItems = list.querySelectorAll('li');
      
      listItems.forEach(item => {
        const text = item.textContent?.trim();
        if (text && text.length > 0) {
          items.push(text);
        }
      });

      if (items.length > 0) {
        lists.push(items.join(' • '));
      }
    });

    return lists.slice(0, 10); // Limit to first 10 lists
  }

  /**
   * Extracts meaningful paragraphs from the container.
   */
  private static extractParagraphs(container: HTMLElement): string[] {
    const paragraphs: string[] = [];
    const paragraphElements = container.querySelectorAll('p');

    paragraphElements.forEach(p => {
      const text = p.textContent?.trim();
      if (text && text.length > 30 && text.length < 500) {
        // Filter paragraphs that are too short or too long
        paragraphs.push(text);
      }
    });

    return paragraphs.slice(0, 15); // Limit to first 15 paragraphs
  }
}