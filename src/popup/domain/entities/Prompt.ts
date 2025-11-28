export enum PromptType {
  User = "user",
  AI_Text = "ai_text",
  AI_Action = "ai_action",
  AI_Error = "ai_error", // For errors from the AI or communication errors
}

export enum PromptStatus {
  Pending = "pending",
  Success = "success",
  Error = "error",
}

export interface PromptMeta {
  actionType?: string; // e.g., 'click', 'type', 'scroll'
  selector?: string;
  value?: string;
  reasoning?: string;
  stepCount?: number; // Number of steps taken for completed actions
  // Any other relevant data for the AI's response
}

export class Prompt {
  public id: string; // Using string for IDs as Date.now() might not be unique enough in rapid succession
  public text: string;
  public timestamp: number; // Unix timestamp for consistency
  public type: PromptType; // New: Type of prompt (user, AI text, AI action, AI error)
  public status: PromptStatus; // New: Status of the prompt (pending, success, error)
  public meta?: PromptMeta; // New: Optional metadata for AI responses

  constructor(
    id: string,
    text: string,
    timestamp: number,
    type: PromptType = PromptType.User, // Default to User prompt
    status: PromptStatus = PromptStatus.Pending, // Default to Pending
    meta?: PromptMeta
  ) {
    this.id = id;
    this.text = text;
    this.timestamp = timestamp;
    this.type = type;
    this.status = status;
    this.meta = meta;
  }

  // Helper method to convert timestamp to readable string
  public getTimestampString(): string {
    return new Date(this.timestamp).toLocaleTimeString();
  }
}
