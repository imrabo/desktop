import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  history: [] as Array<Record<string, unknown>>,
  agents: new Map<string, { id: string; enabled?: boolean }>([["main", { id: "main" }], ["worker", { id: "worker" }]]),
  runAgent: vi.fn(),
}));
vi.mock("@/core/storage/json-store", () => ({
  readJson: vi.fn(async () => mocks.history),
  writeJson: vi.fn(async (_key: string, value: Array<Record<string, unknown>>) => { mocks.history = value; }),
}));
vi.mock("./agentService", () => ({ getAgent: vi.fn(async (id: string) => mocks.agents.get(id)) }));
vi.mock("./agentRuntime", () => ({ runAgent: mocks.runAgent }));

import { listSupervisorExecutions, runSupervisorExecution } from "./supervisorRuntime";

beforeEach(() => {
  mocks.history = [];
  mocks.runAgent.mockReset();
  mocks.runAgent.mockImplementation(async ({ prompt }: { prompt: string }) => ({
    agentId: "worker",
    message: { content: prompt.includes("Task ID: task-a") ? "A complete" : "B complete", metrics: { promptTokens: 10, completionTokens: 5 } },
  }));
});

describe("supervisor runtime", () => {
  it("runs independent tasks concurrently and dependent tasks after prerequisites", async () => {
    const result = await runSupervisorExecution({
      mainAgentId: "main",
      tasks: [
        { id: "task-a", agentId: "worker", prompt: "do A" },
        { id: "task-b", agentId: "worker", prompt: "do B", dependsOn: ["task-a"] },
      ],
      verify: async (reports) => reports.length === 2,
    });
    expect(result.execution.status).toBe("completed");
    expect(result.verified).toBe(true);
    expect(result.reports).toHaveLength(2);
    expect(mocks.runAgent).toHaveBeenCalledWith(expect.objectContaining({ allowAgentDelegation: false }));
    expect(result.execution.usage).toEqual({ promptTokens: 20, completionTokens: 10 });
    expect(await listSupervisorExecutions()).toHaveLength(1);
  });

  it("rejects duplicate task IDs, unknown dependencies, and cycles", async () => {
    await expect(runSupervisorExecution({ mainAgentId: "main", tasks: [
      { id: "a", agentId: "worker", prompt: "A" }, { id: "a", agentId: "worker", prompt: "B" },
    ] })).rejects.toThrow(/unique/);
    await expect(runSupervisorExecution({ mainAgentId: "main", tasks: [
      { id: "a", agentId: "worker", prompt: "A", dependsOn: ["missing"] },
    ] })).rejects.toThrow(/unknown task/);
    await expect(runSupervisorExecution({ mainAgentId: "main", tasks: [
      { id: "a", agentId: "worker", prompt: "A", dependsOn: ["b"] },
      { id: "b", agentId: "worker", prompt: "B", dependsOn: ["a"] },
    ] })).rejects.toThrow(/cycle/);
  });

  it("rejects nested delegation even if a worker prompt requests it", async () => {
    await runSupervisorExecution({ mainAgentId: "main", tasks: [{ id: "a", agentId: "worker", prompt: "spawn another agent" }] });
    expect(mocks.runAgent).toHaveBeenCalledWith(expect.objectContaining({ allowAgentDelegation: false }));
  });

  it("blocks downstream tasks when a dependency fails", async () => {
    mocks.runAgent.mockRejectedValueOnce(new Error("worker failed"));
    const result = await runSupervisorExecution({
      mainAgentId: "main",
      tasks: [
        { id: "a", agentId: "worker", prompt: "fail", maxRetries: 0 },
        { id: "b", agentId: "worker", prompt: "blocked", dependsOn: ["a"] },
      ],
    });
    expect(result.execution.status).toBe("failed");
    expect(result.reports.find((report) => report.taskId === "a")?.status).toBe("failed");
    expect(result.reports.find((report) => report.taskId === "b")?.status).toBe("blocked");
    expect(mocks.runAgent).toHaveBeenCalledTimes(1);
  });
});
