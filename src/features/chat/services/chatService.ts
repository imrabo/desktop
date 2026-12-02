import { getSettings } from "@/features/settings/services/settingsService";
import { resolveModelProfile } from "@/features/models/services/modelService";
import { executeEnabledToolCall, getEnabledToolDefinitions } from "@/features/tools/services/toolRegistry";
import type { ModelProfile } from "@/features/models/types/model.types";
import type { ChatMessage, ToolExecution } from "../types/chat.types";

export interface SendMessageInput {
  history: ChatMessage[];
  signal?: AbortSignal;
  onToken?: (token: string) => void;
  onUsage?: (usage: { promptTokens?: number; completionTokens?: number }) => void;
  onToolExecution?: (execution: ToolExecution) => void;
  toolAllowlist?: string[];
  allowAgentDelegation?: boolean;
  modelProfileId?: string;
  useGlobalSystemPrompt?: boolean;
  maxToolRounds?: number;
  maxToolCalls?: number;
}

type FunctionCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};
type ApiMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_call_id?: string;
  tool_calls?: FunctionCall[];
};
type ToolCallDelta = { index: number; id?: string; function?: { name?: string; arguments?: string } };
type StreamResult = {
  content: string;
  toolCalls: FunctionCall[];
  usage: { promptTokens?: number; completionTokens?: number };
};
type CompletionOptions = {
  endpoint: string;
  headers: Record<string, string>;
  model: string;
  messages: ApiMessage[];
  signal?: AbortSignal;
  tools?: Awaited<ReturnType<typeof getEnabledToolDefinitions>>;
  toolChoice?: "auto" | "none";
  profile: ModelProfile | null;
  onToken?: (token: string) => void;
  onUsage?: SendMessageInput["onUsage"];
};

function getCompletionBody(options: CompletionOptions): Record<string, unknown> {
  const profile = options.profile;
  const body: Record<string, unknown> = {
    model: options.model,
    messages: options.messages,
    stream: profile?.streaming ?? true,
  };
  if (profile) {
    body.max_tokens = profile.maxOutputTokens;
    body.temperature = profile.temperature;
    body.top_p = profile.topP;
    body.frequency_penalty = profile.frequencyPenalty;
    body.presence_penalty = profile.presencePenalty;
    if (profile.seed !== undefined && profile.seed !== null) body.seed = profile.seed;
    if (profile.stopSequences.length) body.stop = profile.stopSequences;
  }
  if (profile?.streaming !== false) body.stream_options = { include_usage: true };
  if (options.tools?.length) body.tools = options.tools;
  if (options.toolChoice) body.tool_choice = options.toolChoice;
  else if (options.tools?.length) body.tool_choice = "auto";
  return body;
}

function parseToolCalls(raw: unknown): FunctionCall[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const call = item as Record<string, unknown>;
    const fn = call.function && typeof call.function === "object"
      ? call.function as Record<string, unknown>
      : {};
    const name = typeof fn.name === "string" ? fn.name : "";
    if (!name) return [];
    return [{
      id: typeof call.id === "string" ? call.id : `tool-call-${index}`,
      type: "function" as const,
      function: {
        name,
        arguments: typeof fn.arguments === "string" ? fn.arguments : "{}",
      },
    }];
  });
}

async function streamCompletion(options: CompletionOptions): Promise<StreamResult> {
  const body = getCompletionBody(options);
  const send = async (requestBody: Record<string, unknown>) => fetch(options.endpoint, {
    method: "POST",
    headers: options.headers,
    signal: options.signal,
    body: JSON.stringify(requestBody),
  });

  let response = await send(body);
  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    const compatibleBody = { ...body };
    let retry = false;
    if ("stream_options" in compatibleBody && /stream_options|unknown parameter|unsupported parameter/i.test(errorBody)) {
      delete compatibleBody.stream_options;
      retry = true;
    }
    if (retry) response = await send(compatibleBody);
    else {
      if (options.tools?.length && /tool|function|unsupported|not support|unknown parameter/i.test(errorBody)) {
        throw new Error("The selected model/provider rejected tool calling. Disable tool calling for this model or choose a compatible model.");
      }
      throw new Error(`AI provider request failed (${response.status})${errorBody ? `: ${errorBody.slice(0, 500)}` : ""}`);
    }
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    if (options.tools?.length && /tool|function|unsupported|not support|unknown parameter/i.test(errorBody)) {
      throw new Error("The selected model/provider rejected tool calling. Disable tool calling for this model or choose a compatible model.");
    }
    throw new Error(`AI provider request failed (${response.status})${errorBody ? `: ${errorBody.slice(0, 500)}` : ""}`);
  }

  if (body.stream === false) {
    const data = await response.json() as {
      choices?: Array<{ message?: { content?: string | null; tool_calls?: unknown } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const message = data.choices?.[0]?.message;
    const content = message?.content ?? "";
    if (content) options.onToken?.(content);
    const usage = {
      promptTokens: data.usage?.prompt_tokens,
      completionTokens: data.usage?.completion_tokens,
    };
    options.onUsage?.(usage);
    return { content, toolCalls: parseToolCalls(message?.tool_calls), usage };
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
        choices?: Array<{ delta?: { content?: string | null; tool_calls?: ToolCallDelta[] } }>;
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
    .sort(([left], [right]) => left - right)
    .map(([index, call]) => ({
      id: call.id || `tool-call-${index}`,
      type: "function" as const,
      function: { name: call.name, arguments: call.arguments || "{}" },
    }))
    .filter((call) => call.function.name);
  return { content, toolCalls, usage };
}

function buildApiMessages(history: ChatMessage[], globalPrompt: string, profilePrompt: string): ApiMessage[] {
  const systemMessages = history.filter((message) => message.role === "system").map((message) => message.content.trim()).filter(Boolean);
  const userMessages = history.filter((message) => message.role !== "system");
  const systemPrompt = [globalPrompt.trim(), profilePrompt.trim(), ...systemMessages].filter(Boolean).join("\n\n");
  return [
    ...(systemPrompt ? [{ role: "system" as const, content: systemPrompt }] : []),
    ...userMessages.map(({ role, content }) => ({ role, content })),
  ];
}

export async function sendMessage(input: SendMessageInput): Promise<ChatMessage> {
  const [settings, resolved] = await Promise.all([
    getSettings(),
    resolveModelProfile(input.modelProfileId),
  ]);
  const { provider, profile } = resolved;
  const endpoint = `${provider.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const headers = {
    "Content-Type": "application/json",
    ...(provider.apiKey ? { Authorization: `Bearer ${provider.apiKey}` } : {}),
  };
  const apiMessages = buildApiMessages(
    input.history,
    settings.systemPromptEnabled && (input.useGlobalSystemPrompt ?? true) ? settings.systemPrompt : "",
    profile?.systemPromptOverride ?? "",
  );

  const canCallTools = settings.toolCallingEnabled && (profile?.toolCalling ?? true);
  const availableTools = canCallTools
    ? await getEnabledToolDefinitions(input.toolAllowlist, { allowAgentDelegation: input.allowAgentDelegation })
    : [];
  const maxToolRounds = canCallTools
    ? Math.min(settings.toolCallingMaxRounds, Math.max(input.maxToolRounds ?? settings.toolCallingMaxRounds, 1))
    : 0;
  const maxToolCalls = Math.min(settings.toolCallingMaxCalls, Math.max(input.maxToolCalls ?? settings.toolCallingMaxCalls, 1));
  let totalToolCalls = 0;
  let latestUsage: StreamResult["usage"] = {};
  let accumulatedContent = "";
  const toolExecutions: ToolExecution[] = [];
  const emitExecution = (execution: ToolExecution) => {
    const index = toolExecutions.findIndex((item) => item.id === execution.id);
    if (index < 0) toolExecutions.push(execution);
    else toolExecutions[index] = execution;
    input.onToolExecution?.(execution);
  };

  for (let round = 0; round <= maxToolRounds; round += 1) {
    const finalTurn = round === maxToolRounds;
    const messages = finalTurn && maxToolRounds > 0
      ? [...apiMessages, {
          role: "system" as const,
          content: "Do not request or execute any more tools. Give the user the best final answer using the conversation and tool results already available. State any remaining uncertainty clearly.",
        }]
      : apiMessages;

    const result = await streamCompletion({
      endpoint,
      headers,
      model: provider.model,
      messages,
      signal: input.signal,
      profile,
      tools: availableTools,
      toolChoice: finalTurn && maxToolRounds > 0 && availableTools.length ? "none" : undefined,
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
    if (finalTurn) break;

    apiMessages.push({
      role: "assistant",
      content: result.content || null,
      tool_calls: result.toolCalls,
    });

    let remainingCalls = Math.max(0, maxToolCalls - totalToolCalls);
    for (const call of result.toolCalls) {
      const startedAt = new Date().toISOString();
      const execution: ToolExecution = {
        id: call.id,
        name: call.function.name,
        arguments: call.function.arguments,
        status: "pending",
      };
      emitExecution(execution);

      if (input.signal?.aborted) {
        emitExecution({ ...execution, status: "cancelled", completedAt: new Date().toISOString() });
        throw new DOMException("Tool execution cancelled.", "AbortError");
      }

      if (remainingCalls <= 0) {
        const result = JSON.stringify({ error: "This response reached its configured tool execution budget. Continue with the results already returned." });
        emitExecution({ ...execution, status: "failed", error: "Tool execution budget reached.", result, completedAt: new Date().toISOString() });
        apiMessages.push({ role: "tool", tool_call_id: call.id, content: result });
        continue;
      }

      remainingCalls -= 1;
      totalToolCalls += 1;
      const executionStarted = performance.now();
      emitExecution({ ...execution, status: "running", startedAt });
      let toolContent: string;
      try {
        toolContent = await executeEnabledToolCall(call.function.name, call.function.arguments, {
          allowlist: input.toolAllowlist,
          allowAgentDelegation: input.allowAgentDelegation,
        });
        emitExecution({
          ...execution,
          status: "completed",
          startedAt,
          completedAt: new Date().toISOString(),
          durationMs: Math.max(0, Math.round(performance.now() - executionStarted)),
          result: toolContent.slice(0, 20_000),
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Tool execution failed.";
        toolContent = JSON.stringify({ error: errorMessage });
        emitExecution({
          ...execution,
          status: input.signal?.aborted ? "cancelled" : "failed",
          startedAt,
          completedAt: new Date().toISOString(),
          durationMs: Math.max(0, Math.round(performance.now() - executionStarted)),
          error: errorMessage,
          result: toolContent,
        });
      }
      apiMessages.push({
        role: "tool",
        tool_call_id: call.id,
        content: toolContent.slice(0, 20_000),
      });
      if (input.signal?.aborted) throw new DOMException("Tool execution cancelled.", "AbortError");
    }
  }

  const finalContent = accumulatedContent.trim()
    ? accumulatedContent
    : "I couldn't produce a final response from the available tool results. Please review the results and retry with a narrower task.";
  return {
    id: crypto.randomUUID(),
    role: "assistant",
    content: finalContent,
    createdAt: new Date().toISOString(),
    metrics: {
      promptTokens: latestUsage.promptTokens,
      completionTokens: latestUsage.completionTokens,
    },
    toolExecutions,
  };
}
