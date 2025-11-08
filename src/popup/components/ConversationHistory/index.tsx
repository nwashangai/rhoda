import React, { useRef, useEffect } from "react";
import {
  Prompt,
  PromptType,
  PromptStatus,
} from "~/popup/domain/entities/Prompt";
import * as styles from "./ConversationHistory.module.scss";

interface ConversationHistoryProps {
  history: Prompt[];
}

// Class mapping for prompt types
const promptTypeClasses = {
  [PromptType.User]: styles.userPrompt,
  [PromptType.AI_Text]: styles.aiTextPrompt,
  [PromptType.AI_Action]: styles.aiActionPrompt,
  [PromptType.AI_Error]: styles.aiErrorPrompt,
};

// Class mapping for sender styles
const senderClasses = {
  [PromptType.User]: styles.user,
  [PromptType.AI_Error]: styles.aiError,
  [PromptType.AI_Text]: styles.ai,
  [PromptType.AI_Action]: styles.ai,
};

// Status suffix mapping
const statusSuffixes: Record<PromptStatus, string> = {
  [PromptStatus.Pending]: " (Pending)",
  [PromptStatus.Error]: " (Error)",
  [PromptStatus.Success]: "",
};

export const ConversationHistory: React.FC<ConversationHistoryProps> = ({
  history,
}) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [history]); // Scroll to bottom whenever history changes

  return (
    <div className={styles.conversationHistory}>
      {history.length === 0 ? (
        <p className={styles.noConversation}>
          No conversation yet. Ask the AI something!
        </p>
      ) : (
        history.map((prompt) => {
          const typeClass = promptTypeClasses[prompt.type];
          const statusClass =
            prompt.status === PromptStatus.Error ? styles.errorStatus : "";
          const senderClass = senderClasses[prompt.type];

          return (
            <div
              key={prompt.id}
              className={[styles.promptEntry, typeClass, statusClass]
                .filter(Boolean)
                .join(" ")}
            >
              <strong className={[styles.promptSender, senderClass].join(" ")}>
                {prompt.type === PromptType.User ? "You" : "Rhoda (AI agent)"}
                {statusSuffixes[prompt.status]}:
              </strong>
              <p className={styles.promptText}>{prompt.text}</p>
              {prompt.meta &&
                (prompt.meta.reasoning || prompt.meta.actionType) && (
                  <p className={styles.promptMeta}>
                    {prompt.meta.reasoning && (
                      <em>Reasoning: {prompt.meta.reasoning}</em>
                    )}
                    {prompt.meta.actionType && (
                      <>
                        <br />
                        <em>Action Type: {prompt.meta.actionType}</em>
                        {prompt.meta.selector && (
                          <span>
                            , Selector: <code>{prompt.meta.selector}</code>
                          </span>
                        )}
                        {prompt.meta.value && (
                          <span>, Value: "{prompt.meta.value}"</span>
                        )}
                      </>
                    )}
                  </p>
                )}
              <small className={styles.promptTimestamp}>
                {new Date(prompt.timestamp).toLocaleTimeString()}{" "}
              </small>
            </div>
          );
        })
      )}
      <div ref={messagesEndRef} /> {/* Element to scroll to */}
    </div>
  );
};
