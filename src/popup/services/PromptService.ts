import { IPromptRepository } from "~/popup/domain/interfaces/IPromptRepository";
import {
  Prompt,
  PromptType,
  PromptStatus,
  PromptMeta,
} from "~/popup/domain/entities/Prompt";
import { MessageType } from "~/shared/constants/MessageTypes";
import { Logger } from "~/shared/utils/logger";

export class PromptService {
  private repository: IPromptRepository;

  constructor(repository: IPromptRepository) {
    this.repository = repository;
  }

  /**
   * Sends a user prompt to the AI in the background script and handles the response.
   * Updates the conversation history in storage.
   * @param promptText The user's input prompt.
   */
  public async sendPromptToAI(promptText: string): Promise<void> {
    const now = Date.now();
    // 1. Add user's prompt to history immediately
    const userPrompt = new Prompt(
      `user-${now}`, // Unique ID for user prompt
      promptText,
      now,
      PromptType.User,
      PromptStatus.Pending
    );
    await this.repository.addPrompt(userPrompt); // Use addPrompt

    try {
      // 2. Send message to background script
      Logger.info("Sending AI_PROMPT message to background script...");
      const responseFromBackground = await chrome.runtime.sendMessage({
        type: MessageType.AI_PROMPT,
        payload: { prompt: promptText },
      });

      Logger.debug("Response from background script:", responseFromBackground);

      // 3. Update user prompt status and add AI response to history
      let aiResponse: Prompt;
      const aiResponseTimestamp = Date.now();

      if (responseFromBackground.status === "success") {
        userPrompt.status = PromptStatus.Success;

        const meta: PromptMeta = {
          reasoning: responseFromBackground.reasoning,
        };

        // Handle both text and action responses from the AI
        if (responseFromBackground.action) {
          // This indicates an action was performed
          meta.actionType = responseFromBackground.action;
          // Add selector and value if they are returned by background script
          // Ensure the background script response includes these if applicable
          if (responseFromBackground.actionData?.selector)
            meta.selector = responseFromBackground.actionData.selector;
          if (responseFromBackground.actionData?.value)
            meta.value = responseFromBackground.actionData.value;

          aiResponse = new Prompt(
            `ai-action-${aiResponseTimestamp}`,
            responseFromBackground.message ||
              `Action ${responseFromBackground.action} executed.`,
            aiResponseTimestamp,
            PromptType.AI_Action,
            PromptStatus.Success,
            meta
          );
        } else {
          // This indicates a text response
          aiResponse = new Prompt(
            `ai-text-${aiResponseTimestamp}`,
            responseFromBackground.message,
            aiResponseTimestamp,
            PromptType.AI_Text,
            PromptStatus.Success,
            meta
          );
        }
      } else {
        userPrompt.status = PromptStatus.Error;
        aiResponse = new Prompt(
          `ai-error-${aiResponseTimestamp}`,
          `AI Error: ${
            responseFromBackground.message || "An unknown error occurred."
          }`,
          aiResponseTimestamp,
          PromptType.AI_Error,
          PromptStatus.Error
        );
      }
      await this.repository.updatePrompt(userPrompt); // Update user prompt status
      await this.repository.addPrompt(aiResponse); // Add AI's response
    } catch (error: any) {
      Logger.error("Error communicating with background script:", error);
      userPrompt.status = PromptStatus.Error;
      await this.repository.updatePrompt(userPrompt); // Update user prompt status to error

      const aiErrorResponse = new Prompt(
        `ai-comm-error-${Date.now()}`,
        `Communication Error: ${
          error.message || "Could not get response from AI."
        }`,
        Date.now(),
        PromptType.AI_Error,
        PromptStatus.Error
      );
      await this.repository.addPrompt(aiErrorResponse);
      throw error; // Re-throw to be caught by UI for display
    }
  }

  public async getPromptHistory(): Promise<Prompt[]> {
    return this.repository.getPrompts();
  }

  public async clearPromptHistory(): Promise<void> {
    await this.repository.clearPrompts();
  }
}
