import { IPromptRepository } from "~/popup/domain/interfaces/IPromptRepository";
import { Prompt } from "~/popup/domain/entities/Prompt";
import { Logger } from "~/shared/utils/logger";
import { STORAGE_KEY } from "~/shared/constants/config";

export class ChromeStorageRepository implements IPromptRepository {
  async addPrompt(prompt: Prompt): Promise<void> {
    const prompts = await this.getPrompts();
    prompts.push(prompt);
    await this.setPrompts(prompts);
    Logger.debug("Prompt added:", prompt);
  }

  async getPrompts(): Promise<Prompt[]> {
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY], (result) => {
        const promptsData = result[STORAGE_KEY] || [];
        // CRITICAL: Map the raw data back to instances of the Prompt class
        const prompts = promptsData.map(
          (p: any) =>
            new Prompt(
              p.id,
              p.text,
              p.timestamp,
              p.type, // New: Deserialize type
              p.status, // New: Deserialize status
              p.meta // New: Deserialize meta
            )
        );
        // Ensure prompts are sorted by timestamp, as they might not be stored in order
        prompts.sort(
          (a: { timestamp: number }, b: { timestamp: number }) =>
            a.timestamp - b.timestamp
        );
        resolve(prompts);
      });
    });
  }

  async clearPrompts(): Promise<void> {
    return new Promise<void>((resolve) => {
      chrome.storage.local.remove(STORAGE_KEY, () => {
        Logger.debug("Prompts cleared from storage.");
        resolve();
      });
    });
  }

  async updatePrompt(updatedPrompt: Prompt): Promise<void> {
    const prompts = await this.getPrompts();
    const index = prompts.findIndex((p) => p.id === updatedPrompt.id);
    if (index !== -1) {
      prompts[index] = updatedPrompt;
      await this.setPrompts(prompts);
      Logger.debug("Prompt updated:", updatedPrompt);
    } else {
      Logger.warn(
        "Attempted to update non-existent prompt, adding instead:",
        updatedPrompt
      );
      // If it doesn't exist, we'll add it. This handles cases where a prompt might
      // be updated before its initial addition is fully committed, or a race condition.
      await this.addPrompt(updatedPrompt);
    }
  }

  private async setPrompts(prompts: Prompt[]): Promise<void> {
    return new Promise<void>((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: prompts }, () => {
        resolve();
      });
    });
  }
}
