import {
  getActiveProviderId,
  listProviders,
} from "@/features/providers/services/providerService";
import type { ChatMessage } from "../types/chat.types";

export interface SendMessageInput {
  history: ChatMessage[];
  signal?: AbortSignal;
  onToken?: (token: string) => void;
}

function toApiMessages(history: ChatMessage[]) {
  return history.map(({ role, content }) => ({ role, content }));
}

async function getActiveProvider() {
  const providers = await listProviders();
  const activeId = getActiveProviderId();
  const provider = providers.find((item) => item.id === activeId) ?? providers[0];

  if (!provider) throw new Error("No AI provider configured.");
  if (!provider.baseUrl) throw new Error("Provider base URL is missing.");
  if (!provider.model) {
    throw new Error(`Select a model for ${provider.name} in Providers.`);
  }

  return provider;
}

export async function sendMessage(input: SendMessageInput): Promise<ChatMessage> {
  const provider = await getActiveProvider();
  const endpoint = `${provider.baseUrl.replace(/\/$/, "")}/chat/completions`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (provider.apiKey) headers.Authorization = `Bearer ${provider.apiKey}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    signal: input.signal,
    body: JSON.stringify({
      model: provider.model,
      messages: toApiMessages(input.history),
      stream: true,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(
      `${provider.name} request failed (${response.status})${body ? `: ${body.slice(0, 300)}` : ""}`,
    );
  }

  if (!response.body) {
    throw new Error("The provider returned no response stream.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";

  const consume = (chunk: string) => {
    buffer += chunk.replace(/\r\n/g, "\n");
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === "[DONE]") continue;

      try {
        const json = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const token = json.choices?.[0]?.delta?.content ?? "";
        if (token) {
          content += token;
          input.onToken?.(token);
        }
      } catch {
        // Ignore malformed/non-JSON SSE lines emitted by some compatible servers.
      }
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      consume(decoder.decode(value, { stream: true }));
    }
    consume(decoder.decode());
  } finally {
    reader.releaseLock();
  }

  if (!content) {
    throw new Error("The provider returned an empty assistant response.");
  }

  return {
    id: crypto.randomUUID(),
    role: "assistant",
    content,
    createdAt: new Date().toISOString(),
  };
}
