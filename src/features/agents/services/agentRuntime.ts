import { getAgent } from "./agentService";
import { sendMessage } from "@/features/chat/services/chatService";
import type { ChatMessage } from "@/features/chat/types/chat.types";

export interface AgentRunInput {
  agentId: string;
  prompt: string;
  signal?: AbortSignal;
  onToken?: (token: string) => void;
  allowAgentDelegation?: boolean;
}
export interface AgentRunResult {
  agentId: string;
  message: ChatMessage;
  startedAt: string;
  completedAt: string;
}

export async function runAgent(input: AgentRunInput): Promise<AgentRunResult> {
  const prompt = input.prompt.trim();
  if (!prompt) throw new Error("A non-empty agent prompt is required.");
  if (prompt.length > 20_000) throw new Error("Agent prompt exceeds the 20,000 character limit.");

  const agent = await getAgent(input.agentId);
  if (!agent) throw new Error("Agent not found.");
  if (agent.enabled === false) throw new Error("This agent is disabled.");

  const startedAt = new Date().toISOString();
  const systemInstructions = [
    agent.description || "You are a helpful assistant.",
    agent.instructions ? `\nSpecialist instructions:\n${agent.instructions}` : "",
    agent.capabilities?.length ? `\nCapabilities: ${agent.capabilities.join(", ")}` : "",
    agent.maxIterations ? `\nMaximum execution iterations: ${agent.maxIterations}.` : "",
    "\nFollow the user task, respect the tools explicitly enabled for this agent, and do not claim actions you did not perform.",
  ].join("");

  const history: ChatMessage[] = [
    { id: crypto.randomUUID(), role: "system", content: systemInstructions, createdAt: startedAt },
    { id: crypto.randomUUID(), role: "user", content: prompt, createdAt: startedAt },
  ];

  const message = await sendMessage({
    history,
    signal: input.signal,
    onToken: input.onToken,
    toolAllowlist: agent.enabledTools ?? [],
    allowAgentDelegation: input.allowAgentDelegation ?? true,
  });

  return {
    agentId: agent.id,
    message,
    startedAt,
    completedAt: new Date().toISOString(),
  };
}
