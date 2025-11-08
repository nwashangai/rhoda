import { Prompt } from "~/popup/domain/entities/Prompt";

export interface IPromptRepository {
  addPrompt(prompt: Prompt): Promise<void>;
  getPrompts(): Promise<Prompt[]>;
  clearPrompts(): Promise<void>;
  updatePrompt(prompt: Prompt): Promise<void>;
}
