import { getActiveProviderId, listProviders } from "@/features/providers/services/providerService";
import { executeEnabledToolCall, getEnabledToolDefinitions } from "@/features/tools/services/toolRegistry";
import type { ChatMessage } from "../types/chat.types";

export interface SendMessageInput {
  history: ChatMessage[];
  signal?: AbortSignal;
  onToken?: (token: string) => void;
  onUsage?: (usage: { promptTokens?: number; completionTokens?: number }) => void;
  toolAllowlist?: string[];
  allowAgentDelegation?: boolean;
  maxToolRounds?: number;
  maxToolCalls?: number;
}

type ApiMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_call_id?: string;
  tool_calls?: Array<{ id: string; type: "function"; function: { name: string; arguments: string } }>;
};
type ToolCallDelta = { index: number; id?: string; function?: { name?: string; arguments?: string } };
type StreamResult = {
  content: string;
  toolCalls: Array<{ id: string; type: "function"; function: { name: string; arguments: string } }>;
  usage: { promptTokens?: number; completionTokens?: number };
};

async function getActiveProvider() {
  const [providers, activeId] = await Promise.all([listProviders(), getActiveProviderId()]);
  const provider = providers.find((item) => item.id === activeId) ?? providers.find((item) => item.configured) ?? providers[0];
  if (!provider) throw new Error("No AI provider configured.");
  if (!provider.baseUrl) throw new Error("Provider base URL is missing.");
  if (!provider.model) throw new Error(`Select a model for ${provider.name} in Providers.`);
  return provider;
}

function toApiMessages(history: ChatMessage[]): ApiMessage[] {
  return history.map(({ role, content }) => ({ role, content }));
}

async function streamCompletion(options: {
  endpoint: string;
  headers: Record<string, string>;
  model: string;
  messages: ApiMessage[];
  signal?: AbortSignal;
  tools?: Awaited<ReturnType<typeof getEnabledToolDefinitions>>;
  onToken?: (token: string) => void;
  onUsage?: SendMessageInput["onUsage"];
}): Promise<StreamResult> {
  const body: Record<string, unknown> = {
    model: options.model,
    messages: options.messages,
    stream: true,
    stream_options: { include_usage: true },
  };
  if (options.tools?.length) {
    body.tools = options.tools;
    body.tool_choice = "auto";
  }

  let response = await fetch(options.endpoint, {
    method: "POST",
    headers: options.headers,
    signal: options.signal,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    if (/stream_options|unknown parameter|unsupported parameter/i.test(errorBody)) {
      const compatibleBody = { ...body };
      delete compatibleBody.stream_options;
      response = await fetch(options.endpoint, {
        method: "POST",
        headers: options.headers,
        signal: options.signal,
        body: JSON.stringify(compatibleBody),
      });
    } else {
      throw new Error(`AI provider request failed (${response.status})${errorBody ? `: ${errorBody.slice(0, 500)}` : ""}`);
    }
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    if (options.tools?.length && /tool|function|unsupported|not support|unknown parameter/i.test(errorBody)) {
      throw new Error("The selected model/provider rejected tool calling. Choose a tool-calling model or disable unsupported tools. Provider response: " + errorBody.slice(0, 350));
    }
    throw new Error(`AI provider request failed (${response.status})${errorBody ? `: ${errorBody.slice(0, 500)}` : ""}`);
  }
  if (!response.body) throw new Error("The provider returned no response stream.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  const calls = new Map<number, { id: string; name: string; arguments: string }>();
  let usage: StreamResult["usage"] = {};

  const consume = (chunk: string) => {
    buffer += chunk.replace(/\r\n/g, "\n");
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === "[DONE]") continue;

      let json: {
        choices?: Array<{
          delta?: { content?: string | null; tool_calls?: ToolCallDelta[] };
          message?: { content?: string | null; tool_calls?: ToolCallDelta[] };
        }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      try { json = JSON.parse(data); } catch { continue; }

      if (json.usage) {
        usage = { promptTokens: json.usage.prompt_tokens, completionTokens: json.usage.completion_tokens };
        options.onUsage?.(usage);
      }

      const choice = json.choices?.[0];
      const token = choice?.delta?.content ?? "";
      if (token) {
        content += token;
        options.onToken?.(token);
      }

      for (const delta of choice?.delta?.tool_calls ?? []) {
        const current = calls.get(delta.index) ?? { id: "", name: "", arguments: "" };
        if (delta.id) current.id += delta.id;
        if (delta.function?.name) current.name += delta.function.name;
        if (delta.function?.arguments) current.arguments += delta.function.arguments;
        calls.set(delta.index, current);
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
    if (buffer.trim().startsWith("data:")) consume("\n");
  } finally {
    reader.releaseLock();
  }

  const toolCalls = [...calls.entries()]
    .sort(([a], [b]) => a - b)
    .map(([index, call]) => ({
      id: call.id || `tool-call-${index}`,
      type: "function" as const,
      function: { name: call.name, arguments: call.arguments || "{}" },
    }))
    .filter((call) => call.function.name);

  return { content, toolCalls, usage };
}

export async function sendMessage(input: SendMessageInput): Promise<ChatMessage> {
  const provider = await getActiveProvider();
  const endpoint = `${provider.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const headers = {
    "Content-Type": "application/json",
    ...(provider.apiKey ? { Authorization: `Bearer ${provider.apiKey}` } : {}),
  };
  const apiMessages = toApiMessages(input.history);
  const availableTools = await getEnabledToolDefinitions(input.toolAllowlist, { allowAgentDelegation: input.allowAgentDelegation });
  let latestUsage: StreamResult["usage"] = {};
  let accumulatedContent = "";
  const maxToolRounds = Math.min(Math.max(input.maxToolRounds ?? 4, 1), 8);
  const maxToolCalls = Math.min(Math.max(input.maxToolCalls ?? 8, 1), 16);
  let totalToolCalls = 0;

  for (let round = 0; round <= maxToolRounds; round += 1) {
    const result = await streamCompletion({
      endpoint,
      headers,
      model: provider.model,
      messages: apiMessages,
      signal: input.signal,
      tools: availableTools,
      onToken: (token) => {
        accumulatedContent += token;
        input.onToken?.(token);
      },
      onUsage: (usage) => {
        latestUsage = usage;
        input.onUsage?.(usage);
      },
    });

    if (result.toolCalls.length === 0) break;
    if (round === maxToolRounds) throw new Error("Tool-calling round limit reached. Ask the model to finish with the results it has.");
    totalToolCalls += result.toolCalls.length;
    if (totalToolCalls > maxToolCalls) throw new Error("The model requested too many tool executions in one message.");

    apiMessages.push({
      role: "assistant",
      content: result.content || null,
      tool_calls: result.toolCalls,
    });

    for (const call of result.toolCalls) {
      if (input.signal?.aborted) throw new DOMException("Tool execution cancelled.", "AbortError");
      let toolContent: string;
      try {
        toolContent = await executeEnabledToolCall(call.function.name, call.function.arguments, {
          allowlist: input.toolAllowlist,
          allowAgentDelegation: input.allowAgentDelegation,
        });
      } catch (error) {
        toolContent = JSON.stringify({
          error: error instanceof Error ? error.message : "Tool execution failed.",
        });
      }
      apiMessages.push({
        role: "tool",
        tool_call_id: call.id,
        content: toolContent.slice(0, 20_000),
      });
    }
  }

  if (!accumulatedContent.trim()) throw new Error("The provider completed without an assistant response.");
  return {
    id: crypto.randomUUID(),
    role: "assistant",
    content: accumulatedContent,
    createdAt: new Date().toISOString(),
    metrics: {
      promptTokens: latestUsage.promptTokens,
      completionTokens: latestUsage.completionTokens,
    },
  };
}
