import { Readability } from '@mozilla/readability';
import { Logger } from '~/shared/utils/logger';

export interface ReadabilityProcessedPage {
  title: string;
  content: string;
  textContent: string;
  length: number;
  excerpt: string;
  byline?: string;
  dir?: string;
  siteName?: string;
  lang?: string;
  publishedTime?: string;
}

export interface ProcessedPageContext {
  // Readability processed content
  readableContent: ReadabilityProcessedPage | null;
  
  // Page metadata
  url: string;
  originalTitle: string;
  metaDescription: string;
  viewport: {
    width: number;
    height: number;
    scrollTop: number;
    scrollLeft: number;
  };
  
  // All interactive elements with full context
  interactiveElements: Array<{
    tag: string;
    type: string;
    text: string;
    selector: string;
    attributes: Record<string, string>;
    isVisible: boolean;
    position: { x: number; y: number; width: number; height: number };
    context?: string; // Surrounding context from readable content
  }>;
  
  // Forms analysis
  forms: Array<{
    action: string;
    method: string;
    selector: string;
    fields: Array<{
      tag: string;
      type: string;
      name: string;
      placeholder: string;
      required: boolean;
      value: string;
      selector: string;
    }>;
  }>;
  
  // Page structure
  headings: Array<{
    level: number;
    text: string;
    selector: string;
  }>;
  
  // Processing metadata
  processingInfo: {
    originalContentLength: number;
    readableContentLength: number;
    interactiveElementsCount: number;
    formsCount: number;
    timestamp: number;
  };
}

/**
 * Uses Mozilla's Readability library to extract clean, meaningful content
 * while preserving interactive elements for LLM processing
 */
export class ReadabilityPageProcessor {
  
  /**
   * Processes the current page using Readability and extracts interactive elements
   */
  static processPage(): ProcessedPageContext {
    Logger.info("Processing page with Readability...");
    
    const startTime = Date.now();
    
    // Clone the document for Readability processing
    const documentClone = document.cloneNode(true) as Document;
    
    // Use Readability to extract clean content
    const reader = new Readability(documentClone);
    const readableContent = reader.parse();
    
    Logger.debug("Readability processing completed:", {
      success: !!readableContent,
      title: readableContent?.title,
      contentLength: readableContent?.content?.length || 0,
      textLength: readableContent?.textContent?.length || 0
    });
    
    // Extract interactive elements from the original DOM
    const interactiveElements = this.extractInteractiveElements();
    
    // Extract forms
    const forms = this.extractForms();
    
    // Extract headings
    const headings = this.extractHeadings();
    
    // Get page metadata
    const metadata = this.extractMetadata();
    
    const processedContext: ProcessedPageContext = {
      readableContent: readableContent ? {
        title: readableContent.title || '',
        content: readableContent.content || '',
        textContent: readableContent.textContent || '',
        length: readableContent.length || 0,
        excerpt: readableContent.excerpt || '',
        byline: readableContent.byline || undefined,
        dir: readableContent.dir || undefined,
        siteName: readableContent.siteName || undefined,
        lang: readableContent.lang || undefined,
        publishedTime: readableContent.publishedTime || undefined
      } : null,
      url: window.location.href,
      originalTitle: document.title,
      metaDescription: metadata.description,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
        scrollTop: window.scrollY,
        scrollLeft: window.scrollX,
      },
      interactiveElements,
      forms,
      headings,
      processingInfo: {
        originalContentLength: document.body.innerText.length,
        readableContentLength: readableContent?.textContent?.length || 0,
        interactiveElementsCount: interactiveElements.length,
        formsCount: forms.length,
        timestamp: Date.now()
      }
    };
    
    const processingTime = Date.now() - startTime;
    Logger.info(`Page processing completed in ${processingTime}ms:`, {
      readableTitle: readableContent?.title,
      readableLength: readableContent?.textContent?.length,
      interactiveElements: interactiveElements.length,
      forms: forms.length
    });
    
    return processedContext;
  }
  
  /**
   * Extracts all interactive elements with their context
   */
  private static extractInteractiveElements(): ProcessedPageContext['interactiveElements'] {
    const elements: ProcessedPageContext['interactiveElements'] = [];
    
    // Comprehensive selector for all interactive elements
    const interactiveSelectors = [
      'input', 'button', 'select', 'textarea', 'a[href]',
      '[onclick]', '[role="button"]', '[tabindex]:not([tabindex="-1"])',
      'label', '[contenteditable="true"]', '[draggable="true"]',
      '[ondragover]', '[ondrop]', '[data-action]', '[data-click]'
    ];
    
    const allInteractive = new Set<HTMLElement>();
    
    // Collect all interactive elements
    interactiveSelectors.forEach(selector => {
      try {
        document.querySelectorAll(selector).forEach(el => {
          allInteractive.add(el as HTMLElement);
        });
      } catch (e) {
        // Skip invalid selectors
      }
    });
    
    // Process each element
    allInteractive.forEach((element, index) => {
      try {
        const rect = element.getBoundingClientRect();
        const isVisible = rect.width > 0 && rect.height > 0 && 
                         rect.top < window.innerHeight && rect.left < window.innerWidth &&
                         window.getComputedStyle(element).display !== 'none';
        
        if (isVisible) {
          // Get all attributes
          const attributes: Record<string, string> = {};
          if (element.attributes) {
            for (let i = 0; i < element.attributes.length; i++) {
              const attr = element.attributes[i];
              attributes[attr.name] = attr.value;
            }
          }
          
          // Get text content
          const text = [
            element.innerText,
            element.getAttribute('placeholder'),
            element.getAttribute('aria-label'),
            element.getAttribute('title'),
            element.getAttribute('alt')
          ].filter(Boolean).join(' | ').trim();
          
          elements.push({
            tag: element.tagName.toLowerCase(),
            type: element.getAttribute('type') || '',
            text: text.slice(0, 200), // Limit text length
            selector: this.generateSelector(element),
            attributes,
            isVisible: true,
            position: {
              x: rect.left + window.scrollX,
              y: rect.top + window.scrollY,
              width: rect.width,
              height: rect.height
            },
            context: this.getElementContext(element)
          });
        }
      } catch (error) {
        Logger.warn(`Error processing interactive element ${index}:`, error);
      }
    });
    
    return elements;
  }
  
  /**
   * Extracts form information
   */
  private static extractForms(): ProcessedPageContext['forms'] {
    const forms: ProcessedPageContext['forms'] = [];
    
    document.querySelectorAll('form').forEach(form => {
      const fields = Array.from(form.querySelectorAll('input, select, textarea, button')).map(field => ({
        tag: field.tagName.toLowerCase(),
        type: field.getAttribute('type') || '',
        name: field.getAttribute('name') || '',
        placeholder: field.getAttribute('placeholder') || '',
        required: field.hasAttribute('required'),
        value: (field as HTMLInputElement).value || '',
        selector: this.generateSelector(field as HTMLElement)
      }));
      
      forms.push({
        action: form.getAttribute('action') || '',
        method: form.getAttribute('method') || 'GET',
        selector: this.generateSelector(form),
        fields
      });
    });
    
    return forms;
  }
  
  /**
   * Extracts heading structure
   */
  private static extractHeadings(): ProcessedPageContext['headings'] {
    const headings: ProcessedPageContext['headings'] = [];
    
    document.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(heading => {
      headings.push({
        level: parseInt(heading.tagName[1]),
        text: heading.textContent?.trim() || '',
        selector: this.generateSelector(heading as HTMLElement)
      });
    });
    
    return headings;
  }
  
  /**
   * Extracts page metadata
   */
  private static extractMetadata() {
    return {
      description: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
      keywords: document.querySelector('meta[name="keywords"]')?.getAttribute('content') || '',
      ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '',
      ogDescription: document.querySelector('meta[property="og:description"]')?.getAttribute('content') || ''
    };
  }
  
  /**
   * Gets contextual information for an element
   */
  private static getElementContext(element: HTMLElement): string {
    const contexts: string[] = [];
    
    // Get surrounding text
    const parent = element.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children);
      const elementIndex = siblings.indexOf(element);
      
      // Get text from previous and next siblings
      if (siblings[elementIndex - 1]) {
        const prevText = siblings[elementIndex - 1].textContent?.trim();
        if (prevText && prevText.length < 100) contexts.push(`Before: ${prevText}`);
      }
      
      if (siblings[elementIndex + 1]) {
        const nextText = siblings[elementIndex + 1].textContent?.trim();
        if (nextText && nextText.length < 100) contexts.push(`After: ${nextText}`);
      }
    }
    
    return contexts.join(' | ').slice(0, 200);
  }
  
  /**
   * Generates a unique selector for an element
   */
  private static generateSelector(element: HTMLElement): string {
    // Simple selector generation - can be enhanced
    if (element.id) {
      return `#${element.id}`;
    }
    
    if (element.className && typeof element.className === 'string') {
      const classes = element.className.split(' ').filter(c => c && !c.startsWith('js-'));
      if (classes.length > 0) {
        return `${element.tagName.toLowerCase()}.${classes[0]}`;
      }
    }
    
    // Fallback to tag with nth-child
    const parent = element.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(el => el.tagName === element.tagName);
      const index = siblings.indexOf(element) + 1;
      return `${element.tagName.toLowerCase()}:nth-of-type(${index})`;
    }
    
    return element.tagName.toLowerCase();
  }
}