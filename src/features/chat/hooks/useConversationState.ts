import { useCallback, useEffect, useState } from "react";
import type { ChatConversation } from "../types/chat.types";
import { createConversation, loadConversationState, saveConversationState, type ConversationState, type ChatProject } from "../services/conversationStore";

export function useConversationState() {
  const [state, setState] = useState<ConversationState>({ conversations: [], projects: [] });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    loadConversationState().then((loaded) => {
      if (active) { setState(loaded); setReady(true); }
    });
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<ConversationState>).detail;
      if (detail) setState(detail);
    };
    window.addEventListener("imrabo:conversations-changed", onChanged);
    return () => { active = false; window.removeEventListener("imrabo:conversations-changed", onChanged); };
  }, []);

  const commit = useCallback(async (next: ConversationState) => {
    setState(next);
    await saveConversationState(next);
  }, []);

  const upsertConversation = useCallback(async (conversation: ChatConversation) => {
    const latest = await loadConversationState();
    const next = {
      ...latest,
      conversations: [conversation, ...latest.conversations.filter((item) => item.id !== conversation.id)]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    };
    await commit(next);
  }, [commit]);

  const createProject = useCallback(async (name: string) => {
    const latest = await loadConversationState();
    const project: ChatProject = { id: crypto.randomUUID(), name: name.trim(), createdAt: new Date().toISOString() };
    if (!project.name) return;
    await commit({ ...latest, projects: [project, ...latest.projects] });
  }, [commit]);

  const createChat = useCallback(async (projectId: string | null = null) => {
    const latest = await loadConversationState();
    const conversation = { ...createConversation(), projectId };
    await commit({ ...latest, conversations: [conversation, ...latest.conversations] });
    return conversation;
  }, [commit]);

  const assignConversation = useCallback(async (conversationId: string, projectId: string | null) => {
    const latest = await loadConversationState();
    await commit({
      ...latest,
      conversations: latest.conversations.map((item) =>
        item.id === conversationId ? { ...item, projectId, updatedAt: new Date().toISOString() } : item
      ),
    });
  }, [commit]);

  return { ...state, ready, upsertConversation, createProject, createChat, assignConversation };
}
