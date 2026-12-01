import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  history: [] as Array<Record<string, unknown>>,
  runAgent: vi.fn(),
}));

vi.mock("@/core/storage/json-store", () => ({
  readJson: vi.fn(async (_key: string, fallback: unknown) => mocks.history.length ? mocks.history : fallback),
  writeJson: vi.fn(async (_key: string, value: Array<Record<string, unknown>>) => { mocks.history = value; }),
}));
vi.mock("./agentRuntime", () => ({ runAgent: mocks.runAgent }));

import {
  cancelAgentJob,
  delegateAgentTask,
  getAgentJobStatus,
  listAgentJobHistory,
} from "./agentJobService";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.history = [];
  mocks.runAgent.mockResolvedValue({
    agentId: "agent-1",
    message: { content: "background result" },
  });
});

describe("agent job service", () => {
  it("creates a queued job and records the completed result", async () => {
    const job = await delegateAgentTask({ agentId: "agent-1", prompt: "run background task" });
    expect(job.status).toBe("queued");
    expect(job.id).toBeTruthy();
    await vi.waitFor(async () => {
      const status = await getAgentJobStatus(job.id);
      expect(["running", "succeeded"]).toContain(status.status);
    });
    await vi.waitFor(async () => {
      const status = await getAgentJobStatus(job.id);
      expect(status.status).toBe("succeeded");
      expect(status.response).toBe("background result");
    });
    expect(mocks.runAgent).toHaveBeenCalledWith(expect.objectContaining({
      agentId: "agent-1",
      prompt: "run background task",
      allowAgentDelegation: false,
    }));
  });

  it("rejects empty agent IDs and prompts", async () => {
    await expect(delegateAgentTask({ agentId: "", prompt: "task" })).rejects.toThrow(/agentId/);
    await expect(delegateAgentTask({ agentId: "agent-1", prompt: " " })).rejects.toThrow(/non-empty/);
  });

  it("returns job history filtered by agent and limit", async () => {
    mocks.history = [
      { id: "a", agentId: "agent-1", status: "succeeded" },
      { id: "b", agentId: "agent-2", status: "failed" },
      { id: "c", agentId: "agent-1", status: "cancelled" },
    ];
    const jobs = await listAgentJobHistory({ agentId: "agent-1", limit: 1 });
    expect(jobs).toEqual([{ id: "a", agentId: "agent-1", status: "succeeded" }]);
  });

  it("reports missing jobs clearly", async () => {
    await expect(getAgentJobStatus("missing")).rejects.toThrow(/Agent job not found/);
  });

  it("cancels an active delegated job", async () => {
    mocks.runAgent.mockImplementation((_input: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
      _input.signal.addEventListener("abort", () => reject(new DOMException("Cancelled", "AbortError")), { once: true });
    }));
    const job = await delegateAgentTask({ agentId: "agent-1", prompt: "long task" });
    await vi.waitFor(async () => expect((await getAgentJobStatus(job.id)).status).toBe("running"));
    const cancelled = await cancelAgentJob(job.id);
    expect(cancelled.status).toBe("cancelled");
    await expect(cancelAgentJob(job.id)).rejects.toThrow(/not currently running/);
  });
});
