import { readJson, writeJson } from "@/core/storage/json-store";
import type { ChatConversation, ChatMessage } from "../types/chat.types";

const STORAGE_KEY = "conversations";
const LEGACY_KEY = "imrabo.chat.messages.v1";

export interface ChatProject {
  id: string;
  name: string;
  createdAt: string;
}

export interface ConversationState {
  conversations: ChatConversation[];
  projects: ChatProject[];
}

const EMPTY_STATE: ConversationState = { conversations: [], projects: [] };
let legacyMigration: Promise<ConversationState> | null = null;

function makeTitle(content: string): string {
  const normalized = content.replace(/\s+/g, " ").trim();
  return normalized.length > 48 ? `${normalized.slice(0, 45)}…` : normalized || "New conversation";
}

export async function loadConversationState(): Promise<ConversationState> {
  const state = await readJson<ConversationState>(STORAGE_KEY, EMPTY_STATE);
  if (state.conversations.length) return state;
  if (legacyMigration) return legacyMigration;

  try {
    const legacy = localStorage.getItem(LEGACY_KEY);
    const messages = legacy ? (JSON.parse(legacy) as ChatMessage[]) : [];
    if (!messages.length) return state;

    legacyMigration = (async () => {
      const migrated: ChatConversation = {
        id: crypto.randomUUID(),
        title: makeTitle(messages.find((message) => message.role === "user")?.content ?? ""),
        messages,
        updatedAt: new Date().toISOString(),
        projectId: null,
      };
      const next = { ...state, conversations: [migrated] };
      await saveConversationState(next);
      return next;
    })();

    return await legacyMigration;
  } catch {
    return state;
  } finally {
    legacyMigration = null;
  }
}

export async function saveConversationState(state: ConversationState): Promise<void> {
  await writeJson(STORAGE_KEY, state);
  window.dispatchEvent(new CustomEvent("imrabo:conversations-changed", { detail: state }));
}

export function createConversation(): ChatConversation {
  return {
    id: crypto.randomUUID(),
    title: "New conversation",
    messages: [],
    updatedAt: new Date().toISOString(),
    projectId: null,
  };
}

export function titleFromMessages(messages: ChatMessage[]): string {
  const firstUser = messages.find((message) => message.role === "user");
  return makeTitle(firstUser?.content ?? "");
}
