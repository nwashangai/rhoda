import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { AiInputForm } from "./components/AiInputForm";
import { ConversationHistory } from "./components/ConversationHistory";
import { PromptService } from "./services/PromptService";
import { ChromeStorageRepository } from "./infrastructure/ChromeStorageRepository";
import { Prompt } from "./domain/entities/Prompt";
import { Logger } from "~/shared/utils/logger";

// Import App-specific styles as a module
import * as styles from "./App.module.scss";

const App: React.FC = () => {
  const promptRepository = new ChromeStorageRepository();
  const promptService = new PromptService(promptRepository);

  const [history, setHistory] = useState<Prompt[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const loadHistory = async () => {
      const storedHistory = await promptService.getPromptHistory();
      setHistory(storedHistory);
      Logger.debug("Loaded prompt history:", storedHistory);
    };
    loadHistory();

    // Listen for messages from background script (e.g., action results)
    const messageListener = (message: chrome.runtime.Message) => {
      Logger.debug("Popup received message:", message);
      // You might want to update history with AI's final response or action results here
      // For now, we'll just log. The initial AI_PROMPT response is handled by sendPromptToAI.
    };
    chrome.runtime.onMessage.addListener(messageListener);

    return () => {
      chrome.runtime.onMessage.removeListener(messageListener);
    };
  }, []);

  const handleSendPrompt = async (promptText: string) => {
    setIsLoading(true);
    try {
      await promptService.sendPromptToAI(promptText);
      const updatedHistory = await promptService.getPromptHistory();
      setHistory(updatedHistory);
    } catch (error) {
      Logger.error("Error sending prompt from popup:", error);
      // Handle error display
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = async () => {
    if (confirm("Are you sure you want to clear all conversation history?")) {
      await promptService.clearPromptHistory();
      setHistory([]);
      Logger.info("Conversation history cleared.");
    }
  };

  return (
    <div className={styles.appContainer}>
      <h1 className={styles.appHeader}>Rhoda Web Navigator</h1>
      <AiInputForm onSendPrompt={handleSendPrompt} isLoading={isLoading} />
      <button
        onClick={handleClearHistory}
        className={styles.clearHistoryButton}
      >
        Clear History
      </button>
      <ConversationHistory history={history} isLoading={isLoading} />
    </div>
  );
};

const rootElement = document.getElementById("root");
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
