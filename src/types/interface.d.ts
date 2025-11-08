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
  url: string;
  title: string;
  bodyTextSummary: string; // A summary of the main body text
  interactiveElements: Array<{
    tag: string;
    text: string;
    selector: string; // A CSS selector to uniquely identify it
    ariaLabel?: string;
    role?: string;
    isVisible: boolean;
  }>;
  headings: Array<{
    level: number; // h1, h2, etc.
    text: string;
    selector: string;
  }>;
  // Add more structured data as needed, e.g., forms, lists, tables
}
