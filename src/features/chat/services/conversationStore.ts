import { readJson, writeJson } from "@/core/storage/json-store";
import type { ChatConversation, ChatMessage } from "../types/chat.types";
import { remoteConversationApi, type RemoteConversation } from "./remoteConversationApi";
import { remoteMessageApi, type RemoteMessage } from "./remoteMessageApi";
import { remoteAgentApi } from "@/features/agents/services/remoteAgentApi";

const STORAGE_KEY = "conversations";
const LEGACY_KEY = "imrabo.chat.messages.v1";
const EMPTY_STATE: ConversationState = { conversations: [], projects: [] };
export interface ChatProject { id: string; name: string; createdAt: string; }
export interface ConversationState { conversations: ChatConversation[]; projects: ChatProject[]; }
let legacyMigration: Promise<ConversationState> | null = null;
let syncQueue: Promise<void> = Promise.resolve();

const workspaceId = () => {
  const value = Number(localStorage.getItem("imrabo:workspace-id"));
  return Number.isSafeInteger(value) && value > 0 ? value : null;
};
const userId = () => {
  const value = Number(localStorage.getItem("imrabo:user-id"));
  return Number.isSafeInteger(value) && value > 0 ? value : null;
};
const fingerprint = (role: string, content: string, createdAt: string) => `${role}\u0000${content}\u0000${createdAt}`;

function toLocal(remote: RemoteConversation, messages: RemoteMessage[]): ChatConversation {
  return {
    id: String(remote.id),
    title: remote.title,
    messages: messages
      .filter((message) => message.role !== "system")
      .map((message) => ({
        id: String(message.id),
        role: message.role === "tool" ? "assistant" : message.role,
        content: message.content,
        createdAt: String(message.metadata?.created_at ?? message.created_at),
        metrics: message.token_usage as ChatMessage["metrics"],
      })),
    updatedAt: remote.updated_at,
    projectId: null,
  };
}

async function syncConversationToCloud(conversation: ChatConversation): Promise<void> {
  const wid = workspaceId();
  const uid = userId();
  if (!wid || !uid) return;

  let remoteId = Number(conversation.id);
  if (!Number.isSafeInteger(remoteId) || remoteId <= 0) {
    const agents = await remoteAgentApi.list();
    const agent = agents.find((item) => item.is_default && item.enabled) ?? agents.find((item) => item.enabled);
    if (!agent) throw new Error("No enabled cloud agent is available.");
    const created = await remoteConversationApi.create({
      workspace_id: wid,
      agent_id: agent.id,
      title: conversation.title || "New Chat",
      summary: "",
      created_by: uid,
    });
    remoteId = created.id;

    // Persist the server-assigned conversation ID before writing its messages.
    const current = await readJson<ConversationState>(STORAGE_KEY, EMPTY_STATE);
    await writeJson(STORAGE_KEY, {
      ...current,
      conversations: current.conversations.map((item) =>
        item.id === conversation.id ? { ...item, id: String(remoteId) } : item,
      ),
    });
  }

  const remoteMessages = await remoteMessageApi.list();
  const existing = remoteMessages.filter((message) => message.conversation_id === remoteId);
  const known = new Set(existing.map((message) =>
    fingerprint(message.role, message.content, String(message.metadata?.created_at ?? message.created_at)),
  ));

  for (const message of conversation.messages) {
    if (message.role === "system") continue;
    const role = message.role === "tool" ? "assistant" : message.role;
    const key = fingerprint(role, message.content, message.createdAt);
    if (known.has(key)) continue;
    await remoteMessageApi.create({
      conversation_id: remoteId,
      workspace_id: wid,
      role,
      content: message.content,
      status: "completed",
      token_usage: { ...(message.metrics ?? {}) },
      metadata: { local_id: message.id, created_at: message.createdAt, original_role: message.role },
    });
    known.add(key);
  }

  await remoteConversationApi.update(remoteId, {
    title: conversation.title,
    last_message_at: conversation.updatedAt,
    message_count: conversation.messages.filter((message) => message.role !== "system").length,
  });
}

async function syncAllFromCloud(state: ConversationState): Promise<ConversationState> {
  const wid = workspaceId();
  if (!wid) return state;
  try {
    const [remoteConversations, remoteMessages] = await Promise.all([
      remoteConversationApi.list(),
      remoteMessageApi.list(),
    ]);
    const cloud = remoteConversations
      .filter((item) => item.workspace_id === wid)
      .map((item) => toLocal(
        item,
        remoteMessages.filter((message) => message.conversation_id === item.id)
          .sort((a, b) => a.created_at.localeCompare(b.created_at)),
      ));
    const cloudIds = new Set(cloud.map((item) => item.id));
    const localOnly = state.conversations.filter((item) => !/^\d+$/.test(item.id) && !cloudIds.has(item.id));
    return {
      ...state,
      conversations: [...localOnly, ...cloud].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    };
  } catch (error) {
    console.warn("Unable to load cloud conversations; using local cache.", error);
    return state;
  }
}

export async function loadConversationState(): Promise<ConversationState> {
  let state = await readJson<ConversationState>(STORAGE_KEY, EMPTY_STATE);
  if (!state.conversations.length) {
    if (legacyMigration) return legacyMigration;
    try {
      const legacy = localStorage.getItem(LEGACY_KEY);
      const messages = legacy ? JSON.parse(legacy) as ChatMessage[] : [];
      if (messages.length) {
        legacyMigration = (async () => {
          const migrated: ChatConversation = {
            id: crypto.randomUUID(),
            title: titleFromMessages(messages),
            messages,
            updatedAt: new Date().toISOString(),
            projectId: null,
          };
          const next = { ...state, conversations: [migrated] };
          await writeJson(STORAGE_KEY, next);
          return next;
        })();
        state = await legacyMigration;
      }
    } catch {
      // Keep the readable local cache if the legacy format is invalid.
    } finally {
      legacyMigration = null;
    }
  }
  if (workspaceId() && userId()) state = await syncAllFromCloud(state);
  return state;
}

export async function saveConversationState(state: ConversationState): Promise<void> {
  await writeJson(STORAGE_KEY, state);
  window.dispatchEvent(new CustomEvent("imrabo:conversations-changed", { detail: state }));
  const latest = state.conversations[0];
  if (latest && workspaceId() && userId()) {
    syncQueue = syncQueue
      .then(() => syncConversationToCloud(latest))
      .catch((error) => console.warn("Conversation sync failed; local changes were retained.", error));
  }
}

export function createConversation(): ChatConversation {
  return { id: crypto.randomUUID(), title: "New conversation", messages: [], updatedAt: new Date().toISOString(), projectId: null };
}
export function titleFromMessages(messages: ChatMessage[]): string {
  const first = messages.find((message) => message.role === "user");
  const normalized = (first?.content ?? "").replace(/\s+/g, " ").trim();
  return normalized.length > 48 ? `${normalized.slice(0, 45)}…` : normalized || "New conversation";
}
