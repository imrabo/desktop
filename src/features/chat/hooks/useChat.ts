import { useCallback, useEffect, useRef, useState } from "react";
import { sendMessage } from "../services/chatService";
import { getSettings } from "@/features/settings/services/settingsService";
import { resolveAgentExecutionConfig } from "@/features/agents/services/agentRuntime";
import type { ChatMessage, ToolExecution } from "../types/chat.types";
import { createConversation, loadConversationState, saveConversationState, titleFromMessages } from "../services/conversationStore";

export function useChat(conversationId?: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeConversationId, setActiveConversationId] = useState(conversationId ?? "");
  const [ready, setReady] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);

  useEffect(() => {
    let active = true;
    setReady(false);
    loadConversationState().then(async (state) => {
      if (!active) return;
      let conversation = conversationId ? state.conversations.find((item) => item.id === conversationId) : state.conversations.find((item) => item.messages.length > 0);
      if (!conversation) {
        conversation = createConversation();
        await saveConversationState({ ...state, conversations: [conversation, ...state.conversations] });
      }
      setActiveConversationId(conversation.id);
      setMessages(conversation.messages);
      messagesRef.current = conversation.messages;
      setError(null);
      setReady(true);
    });
    return () => { active = false; abortRef.current?.abort(); };
  }, [conversationId]);

  const persist = useCallback(async (nextMessages: ChatMessage[]) => {
    if (!activeConversationId) return;
    const state = await loadConversationState();
    const previous = state.conversations.find((item) => item.id === activeConversationId);
    const next = {
      id: activeConversationId,
      title: previous?.title === "New conversation" || !previous?.title ? titleFromMessages(nextMessages) : previous.title,
      messages: nextMessages,
      updatedAt: new Date().toISOString(),
      projectId: previous?.projectId ?? null,
    };
    await saveConversationState({ ...state, conversations: [next, ...state.conversations.filter((item) => item.id !== activeConversationId)] });
  }, [activeConversationId]);

  const updateAssistant = useCallback((update: (message: ChatMessage) => ChatMessage) => {
    const current = messagesRef.current;
    const last = current[current.length - 1];
    const assistant = last?.role === "assistant"
      ? last
      : { id: crypto.randomUUID(), role: "assistant" as const, content: "", createdAt: new Date().toISOString() };
    const updated = last?.role === "assistant"
      ? [...current.slice(0, -1), update(assistant)]
      : [...current, update(assistant)];
    messagesRef.current = updated;
    setMessages(updated);
    void persist(updated);
  }, [persist]);

  const send = useCallback(async (content: string) => {
    const value = content.trim();
    if (!value || isSending || !ready) return;
    setError(null);
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content: value, createdAt: new Date().toISOString() };
    const nextMessages = [...messagesRef.current, userMessage];
    setMessages(nextMessages);
    messagesRef.current = nextMessages;
    await persist(nextMessages);
    setIsSending(true);
    const startedAt = performance.now();
    let firstTokenAt: number | null = null;
    let outputCharacters = 0;
    let reportedUsage: { promptTokens?: number; completionTokens?: number } = {};
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const settings = await getSettings();
      const { agent, toolAllowlist, allowAgentDelegation } = await resolveAgentExecutionConfig(settings.selectedAgentId ?? "default");
      const agentSystemPrompt = [
        agent.description,
        agent.instructions ? "Specialist instructions:\n" + agent.instructions : "",
        agent.systemPrompt ? "Agent system prompt:\n" + agent.systemPrompt : "",
        agent.capabilities?.length ? "Capabilities: " + agent.capabilities.join(", ") : "",
      ].filter(Boolean).join("\n\n");
      const requestHistory = agentSystemPrompt
        ? [{ id: crypto.randomUUID(), role: "system" as const, content: agentSystemPrompt, createdAt: new Date().toISOString() }, ...nextMessages]
        : nextMessages;

      const response = await sendMessage({
        history: requestHistory,
        signal: controller.signal,
        toolAllowlist,
        allowAgentDelegation,
        modelProfileId: agent.modelProfileId,
        useGlobalSystemPrompt: agent.useGlobalSystemPrompt,
        maxToolRounds: agent.maxToolRounds,
        maxToolCalls: agent.maxToolCalls,
        onUsage: (usage) => { reportedUsage = usage; },
        onToolExecution: (execution: ToolExecution) => {
          updateAssistant((message) => {
            const executions = [...(message.toolExecutions ?? [])];
            const index = executions.findIndex((item) => item.id === execution.id);
            if (index >= 0) executions[index] = execution;
            else executions.push(execution);
            return { ...message, toolExecutions: executions };
          });
        },
        onToken: (token) => {
          if (firstTokenAt === null) firstTokenAt = performance.now();
          outputCharacters += token.length;
          const current = messagesRef.current;
          const last = current[current.length - 1];
          const updated = last?.role === "assistant"
            ? [...current.slice(0, -1), { ...last, content: last.content + token }]
            : [...current, { id: crypto.randomUUID(), role: "assistant" as const, content: token, createdAt: new Date().toISOString() }];
          messagesRef.current = updated;
          setMessages(updated);
        },
      });

      const durationMs = Math.max(1, Math.round(performance.now() - (firstTokenAt ?? startedAt)));
      const estimatedCompletionTokens = Math.max(1, Math.ceil(outputCharacters / 4));
      const estimatedPromptTokens = Math.max(1, Math.ceil(nextMessages.reduce((total, item) => total + item.content.length, 0) / 4));
      const completionTokens = response.metrics?.completionTokens ?? reportedUsage.completionTokens ?? estimatedCompletionTokens;
      const promptTokens = response.metrics?.promptTokens ?? reportedUsage.promptTokens ?? estimatedPromptTokens;
      const estimated = (!response.metrics?.completionTokens && !reportedUsage.completionTokens) || (!response.metrics?.promptTokens && !reportedUsage.promptTokens);
      const current = messagesRef.current;
      const last = current[current.length - 1];
      const existingExecutions = last?.role === "assistant" ? last.toolExecutions ?? [] : [];
      const executions = response.toolExecutions?.length ? response.toolExecutions : existingExecutions;
      const finalResponse: ChatMessage = {
        ...response,
        toolExecutions: executions,
        metrics: { promptTokens, completionTokens, tokensPerSecond: Math.round((completionTokens / (durationMs / 1000)) * 10) / 10, durationMs, estimated },
      };
      const withoutStreamingAssistant = last?.role === "assistant" ? current.slice(0, -1) : current;
      const updated = [...withoutStreamingAssistant, finalResponse];
      setMessages(updated);
      messagesRef.current = updated;
      await persist(updated);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Request failed.");
      await persist(messagesRef.current);
    } finally {
      abortRef.current = null;
      setIsSending(false);
    }
  }, [isSending, persist, ready, updateAssistant]);

  const retry = useCallback(async () => {
    const previous = messagesRef.current;
    const lastUser = [...previous].reverse().find((message) => message.role === "user");
    if (!lastUser || isSending) return;
    const lastIndex = previous.lastIndexOf(lastUser);
    const context = previous.slice(0, lastIndex);
    setMessages(context);
    messagesRef.current = context;
    await persist(context);
    await send(lastUser.content);
  }, [isSending, persist, send]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsSending(false);
  }, []);

  const clear = useCallback(async () => {
    stop();
    setMessages([]);
    messagesRef.current = [];
    setError(null);
    await persist([]);
  }, [persist, stop]);

  return { messages, isSending, error, send, stop, clear, retry, ready, conversationId: activeConversationId };
}
