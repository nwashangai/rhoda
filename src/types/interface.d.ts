declare var process: {
  env: {
    HF_MODEL_ID?: string;
    HF_ACCESS_TOKEN?: string;
    GEMINI_API_KEY?: string;
    GEMINI_MODEL_NAME?: string;
    NODE_ENV?: "development" | "production" | "test";
    LLM?: "HuggingFace" | "Gemini" | string;
    STORAGE_KEY?: string;
  };
};

export interface EnhancedPageContext {
  // Basic page information
  url: string;
  title: string;
  metaDescription: string;
  metaKeywords: string;
  ogTitle?: string;
  ogDescription?: string;
  canonicalUrl?: string;

  // Complete content for LLM reasoning
  fullPageText: string;
  mainContent: string;
  cleanHeadings: string[];
  meaningfulParagraphs: string[];
  importantLinks: Array<{ text: string; href: string; }>;
  structuredLists: string[];

  // All interactive elements with full context
  allInteractiveElements: Array<{
    tag: string;
    text: string;
    fullText: string;
    selector: string;
    attributes: Record<string, string>;
    isVisible: boolean;
    isEnabled: boolean;
    position: { x: number; y: number; width: number; height: number };
    parentContext: { tag: string; className: string; id: string } | null;
    computedStyle: Record<string, string>;
  }>;

  // Structured page elements
  headings: Array<{
    level: number;
    text: string;
    selector: string;
    position: { x: number; y: number; width: number; height: number };
    id: string;
    className: string;
  }>;

  forms: Array<{
    action: string;
    method: string;
    enctype: string;
    selector: string;
    fieldCount: number;
    fields: Array<{
      tag: string;
      type: string;
      name: string;
      id: string;
      placeholder: string;
      required: boolean;
      disabled: boolean;
      value: string;
      selector: string;
      attributes: Record<string, string>;
    }>;
    attributes: Record<string, string>;
  }>;

  // Page structure
  pageStructure: {
    doctype: string;
    htmlLang: string;
    hasFrames: boolean;
    frameCount: number;
    hasIframes: boolean;
    iframeCount: number;
    hasDialogs: boolean;
    hasTooltips: boolean;
  };

  // Current page state
  pageState: {
    readyState: string;
    visibilityState: string;
    hasFocus: boolean;
    activeElement: string;
    activeElementSelector: string;
    scrollPosition: {
      x: number;
      y: number;
      maxX: number;
      maxY: number;
    };
  };

  // Environment information
  viewport: {
    width: number;
    height: number;
    scrollTop: number;
    scrollLeft: number;
    devicePixelRatio: number;
  };
  userAgent: string;
  timestamp: number;

  // Summary for debugging
  summary: {
    interactiveElementCount: number;
    fileInputCount: number;
    buttonCount: number;
    linkCount: number;
    formCount: number;
    headingCount: number;
    contentLength: number;
  };

  error?: string;
}
