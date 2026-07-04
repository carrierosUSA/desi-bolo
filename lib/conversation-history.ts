import type { AiResponse } from "@/lib/ai";

export type ConversationMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  kind?: string;
  result?: AiResponse;
  error?: string;
  createdAt: string;
};

const STORAGE_KEY = "desi-bolo-conversation";

export const welcomeMessage = (): ConversationMessage => ({
  id: "welcome",
  role: "assistant",
  kind: "Welcome",
  content:
    "Ask Nova naturally. No need to choose perfect words. I can translate, write emails, explain ideas, and help with live conversations.",
  createdAt: new Date().toISOString(),
});

export function loadConversation(): ConversationMessage[] {
  if (typeof window === "undefined") {
    return [welcomeMessage()];
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return [welcomeMessage()];
    }

    const parsed = JSON.parse(stored) as ConversationMessage[];

    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [welcomeMessage()];
    }

    return parsed;
  } catch {
    return [welcomeMessage()];
  }
}

export function saveConversation(messages: ConversationMessage[]) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
}

export function clearConversation() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(STORAGE_KEY);
}

export function createMessage(
  message: Omit<ConversationMessage, "id" | "createdAt">,
): ConversationMessage {
  return {
    ...message,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
}
