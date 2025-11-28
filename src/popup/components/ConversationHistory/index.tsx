import React, { useRef, useEffect } from "react";
import {
  Prompt,
  PromptType,
  PromptStatus,
} from "~/popup/domain/entities/Prompt";
import * as styles from "./ConversationHistory.module.scss";

interface ConversationHistoryProps {
  history: Prompt[];
  isLoading?: boolean;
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

// Sender name mapping
const senderNames = {
  [PromptType.User]: "You",
  [PromptType.AI_Text]: "Rhoda (AI agent)",
  [PromptType.AI_Action]: "Rhoda (AI agent)",
  [PromptType.AI_Error]: "Rhoda (AI agent)",
};

// Status suffix mapping
const statusSuffixes: Record<PromptStatus, string> = {
  [PromptStatus.Pending]: " (Pending)",
  [PromptStatus.Error]: " (Error)",
  [PromptStatus.Success]: "",
};

// Helper function to render action status
const renderActionStatus = (prompt: Prompt) => {
  if (prompt.type !== PromptType.AI_Action) return null;

  const isCompleted = prompt.status === PromptStatus.Success;
  const isPending = prompt.status === PromptStatus.Pending;

  if (isPending) {
    return (
      <div className={styles.actionStatus}>
        <span className={styles.loadingSpinner}></span>
        <span>
          Action started ({prompt.meta?.actionType || "processing"})... ✓
        </span>
      </div>
    );
  }

  if (isCompleted) {
    const stepCount = prompt.meta?.stepCount || 1;
    return (
      <div className={styles.actionStatus}>
        <span>
          Completed ({stepCount} {stepCount === 1 ? "step" : "steps"}) ✓
        </span>
      </div>
    );
  }

  return null;
};

// Helper function to render reasoning
const renderReasoning = (prompt: Prompt) => {
  if (!prompt.meta?.reasoning) return null;

  const isPending = prompt.status === PromptStatus.Pending;

  return (
    <div className={styles.reasoningSection}>
      {isPending && <span className={styles.loadingSpinner}></span>}
      <em>Reasoning: {prompt.meta.reasoning}</em>
    </div>
  );
};

export const ConversationHistory: React.FC<ConversationHistoryProps> = ({
  history,
  isLoading = false,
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
                {senderNames[prompt.type]}
                {statusSuffixes[prompt.status]}:
              </strong>
              <p className={styles.promptText}>{prompt.text}</p>

              {/* Action status for AI actions */}
              {renderActionStatus(prompt)}

              {/* Reasoning section */}
              {renderReasoning(prompt)}

              {/* Additional meta info for non-action prompts */}
              {prompt.meta &&
                prompt.type !== PromptType.AI_Action &&
                prompt.meta.actionType && (
                  <p className={styles.promptMeta}>
                    <em>Action Type: {prompt.meta.actionType}</em>
                    {prompt.meta.selector && (
                      <span>
                        , Selector: <code>{prompt.meta.selector}</code>
                      </span>
                    )}
                    {prompt.meta.value && (
                      <span>, Value: "{prompt.meta.value}"</span>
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
      
      {/* Animated reasoning/loading indicator when processing */}
      {isLoading && (
        <div className={styles.reasoningIndicator}>
          <div className={styles.reasoningContent}>
            <div className={styles.thinkingSpinner}></div>
            <div className={styles.reasoningText}>
              <span className={styles.reasoningLabel}>AI is thinking</span>
              <div className={styles.thinkingDots}>
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </div>
            </div>
          </div>
          <div className={styles.reasoningSubtext}>
            Analyzing page context and determining the best action...
          </div>
        </div>
      )}
      
      <div ref={messagesEndRef} /> {/* Element to scroll to */}
    </div>
  );
};
