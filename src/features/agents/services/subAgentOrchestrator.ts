import { runAgent, type AgentRunResult } from "./agentRuntime";
export interface SubAgentTask { agentId: string; prompt: string; }
export interface SubAgentRunInput {
  tasks: SubAgentTask[];
  signal?: AbortSignal;
  maxTasks?: number;
  onTaskStart?: (index: number, task: SubAgentTask) => void;
  onTaskComplete?: (index: number, result: AgentRunResult) => void;
}
export async function runSubAgents(input: SubAgentRunInput): Promise<AgentRunResult[]> {
  const limit = Math.min(Math.max(input.maxTasks ?? 4, 1), 8);
  if (input.tasks.length === 0) return [];
  if (input.tasks.length > limit) throw new Error(`Sub-agent task count exceeds the configured limit of ${limit}.`);
  const results: AgentRunResult[] = [];
  for (let index = 0; index < input.tasks.length; index += 1) {
    if (input.signal?.aborted) throw new DOMException("Sub-agent orchestration cancelled.", "AbortError");
    const task = input.tasks[index];
    input.onTaskStart?.(index, task);
    const result = await runAgent({ ...task, signal: input.signal, allowAgentDelegation: false });
    results.push(result);
    input.onTaskComplete?.(index, result);
  }
  return results;
}
