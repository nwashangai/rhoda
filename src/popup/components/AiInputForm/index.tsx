import React, { useState } from "react";
import { Logger } from "~/shared/utils/logger";
import * as styles from "./AiInputForm.module.scss";

interface AiInputFormProps {
  onSendPrompt: (prompt: string) => Promise<void>;
  isLoading: boolean;
}

export const AiInputForm: React.FC<AiInputFormProps> = ({
  onSendPrompt,
  isLoading,
}) => {
  const [prompt, setPrompt] = useState("");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (prompt.trim() && !isLoading) {
      Logger.debug("AI Input Form: Sending prompt", prompt);
      await onSendPrompt(prompt);
      setPrompt(""); // Clear input after sending
    }
  };

  Logger.info("Rendering AiInputForm component", styles);

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: "flex", gap: "8px", padding: "10px" }}
    >
      <input
        type="text"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Tell AI what to do..."
        disabled={isLoading}
        className={styles.textInput}
      />
      <button
        type="submit"
        disabled={!prompt.trim() || isLoading}
        className={styles.sendButton}
      >
        {isLoading ? "Sending..." : "Send"}
      </button>
    </form>
  );
};
