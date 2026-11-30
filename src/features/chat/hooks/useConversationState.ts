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

  const commit = useCallback((next: ConversationState) => {
    setState(next);
    void saveConversationState(next);
  }, []);

  const upsertConversation = useCallback((conversation: ChatConversation) => {
    const next = { ...state, conversations: [conversation, ...state.conversations.filter((item) => item.id !== conversation.id)].sort((a,b) => b.updatedAt.localeCompare(a.updatedAt)) };
    commit(next);
  }, [commit, state]);

  const createProject = useCallback((name: string) => {
    const project: ChatProject = { id: crypto.randomUUID(), name: name.trim(), createdAt: new Date().toISOString() };
    if (!project.name) return;
    commit({ ...state, projects: [project, ...state.projects] });
  }, [commit, state]);

  const createChat = useCallback((projectId: string | null = null) => {
    const conversation = { ...createConversation(), projectId };
    commit({ ...state, conversations: [conversation, ...state.conversations] });
    return conversation;
  }, [commit, state]);

  const assignConversation = useCallback((conversationId: string, projectId: string | null) => {
    commit({ ...state, conversations: state.conversations.map((item) => item.id === conversationId ? { ...item, projectId, updatedAt: new Date().toISOString() } : item) });
  }, [commit, state]);

  return { ...state, ready, upsertConversation, createProject, createChat, assignConversation };
}
