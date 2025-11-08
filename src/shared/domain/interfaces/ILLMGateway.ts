import { WebAction } from "~/content-script/domain/entities/WebAction"; // Assuming WebAction is in a shared location or we move it

/**
 * Represents the structured response expected from the LLM for an action.
 */
export interface LLMActionResponse {
  actionType: WebAction["type"];
  selector: string;
  value?: string | null;
  meta?: Record<string, any>;
  reasoning?: string; // Optional: LLM's explanation for its decision
}

/**
 * Represents the structured response expected from the LLM for a textual reply.
 */
export interface LLMTextResponse {
  text: string;
  reasoning?: string;
}

/**
 * Represents the overall structured output from the LLM.
 * An LLM can either decide to perform an action OR provide a textual response.
 * In more advanced scenarios, it could be an array of actions, or actions + text.
 */
export type LLMResponse =
  | { type: "action"; data: LLMActionResponse }
  | { type: "text"; data: LLMTextResponse };

/**
 * Defines the contract for interacting with an LLM service.
 */
export interface ILLMGateway {
  /**
   * Sends a user prompt and page context to the LLM to get a structured response.
   * @param prompt The user's natural language instruction.
   * @param pageContext A summary of the current web page.
   * @returns A promise resolving to a structured LLMResponse.
   */
  getLLMResponse(prompt: string, pageContext: string): Promise<LLMResponse>;
}
