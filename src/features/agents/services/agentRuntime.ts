import { getAgent } from "./agentService";
import { sendMessage } from "@/features/chat/services/chatService";
import type { ChatMessage } from "@/features/chat/types/chat.types";

export interface AgentRunInput {
  agentId: string;
  prompt: string;
  signal?: AbortSignal;
  onToken?: (token: string) => void;
}
export interface AgentRunResult { agentId: string; message: ChatMessage; startedAt: string; completedAt: string; }
export async function runAgent(input: AgentRunInput): Promise<AgentRunResult> {
  const prompt = input.prompt.trim();
  if (!prompt) throw new Error("A non-empty agent prompt is required.");
  if (prompt.length > 100_000) throw new Error("Agent prompt exceeds the 100,000 character limit.");
  const agent = await getAgent(input.agentId);
  if (!agent) throw new Error("Agent not found.");
  const startedAt = new Date().toISOString();
  const history: ChatMessage[] = [
    { id: crypto.randomUUID(), role: "system", content: agent.description || "You are a helpful assistant.", createdAt: startedAt },
    { id: crypto.randomUUID(), role: "user", content: prompt, createdAt: startedAt },
  ];
  const message = await sendMessage({ history, signal: input.signal, onToken: input.onToken });
  return { agentId: agent.id, message, startedAt, completedAt: new Date().toISOString() };
}
