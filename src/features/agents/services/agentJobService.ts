import { readJson, writeJson } from "@/core/storage/json-store";
import { runAgent } from "./agentRuntime";

export type AgentJobStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled";
export interface AgentJob {
  id: string;
  agentId: string;
  prompt: string;
  status: AgentJobStatus;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  response?: string;
  error?: string;
}

const HISTORY_KEY = "agent-job-history";
const MAX_HISTORY = 100;
const activeControllers = new Map<string, AbortController>();

async function readHistory(): Promise<AgentJob[]> {
  const history = await readJson<unknown>(HISTORY_KEY, []);
  if (!Array.isArray(history)) return [];
  return history as AgentJob[];
}

async function saveJob(job: AgentJob): Promise<void> {
  const history = await readHistory();
  const next = [job, ...history.filter((item) => item.id !== job.id)].slice(0, MAX_HISTORY);
  await writeJson(HISTORY_KEY, next);
}

async function patchJob(id: string, patch: Partial<AgentJob>): Promise<AgentJob> {
  const history = await readHistory();
  const current = history.find((item) => item.id === id);
  if (!current) throw new Error("Agent job not found: " + id);
  const updated = { ...current, ...patch };
  await writeJson(HISTORY_KEY, [updated, ...history.filter((item) => item.id !== id)].slice(0, MAX_HISTORY));
  return updated;
}

export async function delegateAgentTask(input: { agentId: string; prompt: string }): Promise<AgentJob> {
  const prompt = input.prompt.trim();
  if (!input.agentId.trim()) throw new Error("agentId is required.");
  if (!prompt) throw new Error("A non-empty task prompt is required.");
  if (prompt.length > 20_000) throw new Error("Task prompt exceeds the 20,000 character limit.");

  const job: AgentJob = {
    id: crypto.randomUUID(),
    agentId: input.agentId,
    prompt,
    status: "queued",
    createdAt: new Date().toISOString(),
  };
  const controller = new AbortController();
  activeControllers.set(job.id, controller);
  await saveJob(job);

  void (async () => {
    try {
      await patchJob(job.id, { status: "running", startedAt: new Date().toISOString() });
      const result = await runAgent({
        agentId: input.agentId,
        prompt,
        signal: controller.signal,
        allowAgentDelegation: false,
      });
      const latest = (await readHistory()).find((item) => item.id === job.id);
      if (latest?.status !== "cancelled") {
        await patchJob(job.id, {
          status: "succeeded",
          response: String(result.message.content ?? "").slice(0, 20_000),
          completedAt: new Date().toISOString(),
        });
      }
    } catch (error) {
      const latest = (await readHistory()).find((item) => item.id === job.id);
      if (latest?.status !== "cancelled") {
        await patchJob(job.id, {
          status: controller.signal.aborted ? "cancelled" : "failed",
          error: error instanceof Error ? error.message : "Agent task failed.",
          completedAt: new Date().toISOString(),
        });
      }
    } finally {
      activeControllers.delete(job.id);
    }
  })();

  return job;
}

export async function getAgentJobStatus(jobId: string): Promise<AgentJob> {
  const job = (await readHistory()).find((item) => item.id === jobId);
  if (!job) throw new Error("Agent job not found: " + jobId);
  return job;
}

export async function cancelAgentJob(jobId: string): Promise<AgentJob> {
  const job = await getAgentJobStatus(jobId);
  const controller = activeControllers.get(jobId);
  if (!controller || !["queued", "running"].includes(job.status)) {
    throw new Error("Agent job is not currently running.");
  }
  controller.abort();
  return patchJob(jobId, { status: "cancelled", completedAt: new Date().toISOString() });
}

export async function listAgentJobHistory(options: { agentId?: string; limit?: number } = {}): Promise<AgentJob[]> {
  const limit = typeof options.limit === "number" ? Math.min(100, Math.max(1, Math.floor(options.limit))) : 20;
  return (await readHistory())
    .filter((job) => !options.agentId || job.agentId === options.agentId)
    .slice(0, limit);
}
