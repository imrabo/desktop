import { useCallback, useEffect, useRef, useState } from "react";
import { sendMessage } from "../services/chatService";
import type { ChatMessage } from "../types/chat.types";

const STORAGE_KEY = "imrabo.chat.messages.v1";

function loadMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function persist(messages: ChatMessage[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
}

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>(loadMessages);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const newChat = () => {
      abortRef.current?.abort();
      setMessages([]);
      setError(null);
      persist([]);
    };

    window.addEventListener("imrabo:new-chat", newChat);
    return () => window.removeEventListener("imrabo:new-chat", newChat);
  }, []);

  const send = useCallback(
    async (content: string) => {
      const value = content.trim();
      if (!value || isSending) return;

      setError(null);
      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: value,
        createdAt: new Date().toISOString(),
      };

      const nextMessages = [...messages, userMessage];
      setMessages(nextMessages);
      persist(nextMessages);
      setIsSending(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await sendMessage({
          history: nextMessages,
          signal: controller.signal,
          onToken: (token) => {
            setMessages((current) => {
              const last = current[current.length - 1];
              if (!last || last.role !== "assistant") return current;
              const updated = [...current];
              updated[updated.length - 1] = {
                ...last,
                content: last.content + token,
              };
              return updated;
            });
          },
        });

        setMessages((current) => {
          const updated = [...current, response];
          persist(updated);
          return updated;
        });
      } catch (cause) {
        if (controller.signal.aborted) return;
        const message = cause instanceof Error ? cause.message : "Request failed.";
        setError(message);
      } finally {
        abortRef.current = null;
        setIsSending(false);
      }
    },
    [isSending, messages],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsSending(false);
  }, []);

  const clear = useCallback(() => {
    stop();
    setMessages([]);
    setError(null);
    persist([]);
  }, [stop]);

  return { messages, isSending, error, send, stop, clear };
}
