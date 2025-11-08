// Augment the global Chrome types if needed, though most are available via @types/chrome
// This is often useful for custom message passing types or specific API behaviors.
declare namespace chrome.runtime {
    interface Message {
        type: string;
        payload?: any;
    }
}
