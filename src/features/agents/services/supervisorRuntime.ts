import { readJson, writeJson } from "@/core/storage/json-store";
import { runAgent, type AgentRunResult } from "./agentRuntime";
import { getAgent } from "./agentService";

export type SupervisorTaskStatus = "queued" | "blocked" | "running" | "completed" | "failed" | "cancelled" | "timed_out";
export type SupervisorEventType = "started" | "progress" | "blocked" | "completed" | "failed" | "cancelled" | "timed_out";
export interface SupervisorTask {
  id: string;
  agentId: string;
  prompt: string;
  dependsOn?: string[];
  maxRetries?: number;
  expectedOutput?: string;
}
export interface SupervisorTaskReport {
  taskId: string;
  agentId: string;
  status: SupervisorTaskStatus;
  summary: string;
  attempts: number;
  startedAt?: string;
  completedAt?: string;
  error?: string;
  usage: { promptTokens: number; completionTokens: number };
}
export interface SupervisorEvent {
  executionId: string;
  taskId?: string;
  type: SupervisorEventType;
  at: string;
  detail?: string;
}
export interface SupervisorExecution {
  id: string;
  status: "running" | "completed" | "failed" | "cancelled";
  createdAt: string;
  updatedAt: string;
  taskReports: SupervisorTaskReport[];
  usage: { promptTokens: number; completionTokens: number };
}
export interface SupervisorBudget {
  maxTasks: number;
  maxConcurrency: number;
  maxRetries: number;
  maxPromptTokens: number;
  maxCompletionTokens: number;
  timeoutMs: number;
}
export interface SupervisorRunInput {
  mainAgentId: string;
  tasks: SupervisorTask[];
  signal?: AbortSignal;
  budget?: Partial<SupervisorBudget>;
  onEvent?: (event: SupervisorEvent) => void;
  verify?: (reports: SupervisorTaskReport[]) => Promise<boolean>;
}
export interface SupervisorRunResult {
  execution: SupervisorExecution;
  reports: SupervisorTaskReport[];
  verified: boolean;
}

const HISTORY_KEY = "supervisor-execution-history";
const MAX_HISTORY = 50;
const DEFAULT_BUDGET: SupervisorBudget = {
  maxTasks: 12,
  maxConcurrency: 4,
  maxRetries: 1,
  maxPromptTokens: 40_000,
  maxCompletionTokens: 20_000,
  timeoutMs: 15 * 60_000,
};
let persistenceQueue: Promise<void> = Promise.resolve();

function emit(input: SupervisorRunInput, executionId: string, type: SupervisorEventType, taskId?: string, detail?: string) {
  input.onEvent?.({ executionId, taskId, type, at: new Date().toISOString(), detail });
}

async function persist(execution: SupervisorExecution): Promise<void> {
  persistenceQueue = persistenceQueue.then(async () => {
    const history = await readJson<SupervisorExecution[]>(HISTORY_KEY, []);
    await writeJson(HISTORY_KEY, [execution, ...history.filter((item) => item.id !== execution.id)].slice(0, MAX_HISTORY));
  });
  await persistenceQueue;
}

function validateTasks(tasks: SupervisorTask[], maxTasks: number): Map<string, SupervisorTask> {
  if (!tasks.length) throw new Error("At least one sub-agent task is required.");
  if (tasks.length > maxTasks) throw new Error(`Task count exceeds the configured limit of ${maxTasks}.`);
  const byId = new Map<string, SupervisorTask>();
  for (const task of tasks) {
    if (!task.id.trim() || byId.has(task.id)) throw new Error("Task IDs must be non-empty and unique.");
    if (!task.agentId.trim() || !task.prompt.trim()) throw new Error(`Task ${task.id} requires an agent and a prompt.`);
    byId.set(task.id, task);
  }
  for (const task of tasks) {
    for (const dependency of task.dependsOn ?? []) {
      if (!byId.has(dependency)) throw new Error(`Task ${task.id} depends on unknown task ${dependency}.`);
      if (dependency === task.id) throw new Error(`Task ${task.id} cannot depend on itself.`);
    }
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string) => {
    if (visiting.has(id)) throw new Error("Task dependencies contain a cycle.");
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of byId.get(id)?.dependsOn ?? []) visit(dependency);
    visiting.delete(id);
    visited.add(id);
  };
  for (const id of byId.keys()) visit(id);
  return byId;
}

export async function runSupervisorExecution(input: SupervisorRunInput): Promise<SupervisorRunResult> {
  const budget = { ...DEFAULT_BUDGET, ...input.budget };
  budget.maxTasks = Math.max(1, Math.min(50, Math.floor(budget.maxTasks)));
  budget.maxConcurrency = Math.max(1, Math.min(8, Math.floor(budget.maxConcurrency)));
  budget.maxRetries = Math.max(0, Math.min(3, Math.floor(budget.maxRetries)));
  const tasks = validateTasks(input.tasks, budget.maxTasks);
  const mainAgent = await getAgent(input.mainAgentId);
  if (!mainAgent || mainAgent.enabled === false) throw new Error("The selected main agent is unavailable or disabled.");

  const executionId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const reports = new Map<string, SupervisorTaskReport>();
  const execution: SupervisorExecution = {
    id: executionId, status: "running", createdAt, updatedAt: createdAt,
    taskReports: [], usage: { promptTokens: 0, completionTokens: 0 },
  };
  const timeout = AbortSignal.timeout(Math.max(1_000, budget.timeoutMs));
  const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout;
  const controllers = new Map<string, AbortController>();

  const updateExecution = async () => {
    execution.taskReports = [...reports.values()];
    execution.updatedAt = new Date().toISOString();
    await persist(execution);
  };
  const runTask = async (task: SupervisorTask) => {
    const startedAt = new Date().toISOString();
    const report: SupervisorTaskReport = {
      taskId: task.id, agentId: task.agentId, status: "running", summary: "",
      attempts: 0, startedAt, usage: { promptTokens: 0, completionTokens: 0 },
    };
    reports.set(task.id, report);
    emit(input, executionId, "started", task.id);
    await updateExecution();
    const controller = new AbortController();
    controllers.set(task.id, controller);
    const taskSignal = AbortSignal.any([signal, controller.signal]);
    const dependencies = (task.dependsOn ?? []).map((id) => reports.get(id));
    const dependencyContext = dependencies.map((item) => `Dependency ${item?.taskId} (${item?.status}): ${item?.summary}`).join("\\n");
    const taskPrompt = [
      "You are an isolated ImRabo sub-agent. Execute only the assigned task and report concise results to the main agent.",
      "You cannot delegate, create agents, communicate with other sub-agents, or expand your tool permissions.",
      `Task ID: ${task.id}`,
      task.expectedOutput ? `Expected output: ${task.expectedOutput}` : "",
      dependencyContext ? `Approved dependency reports:\\n${dependencyContext}` : "",
      `Assigned task:\\n${task.prompt}`,
    ].filter(Boolean).join("\\n\\n");
    const attemptsAllowed = Math.min(budget.maxRetries, task.maxRetries ?? budget.maxRetries) + 1;
    try {
      for (let attempt = 1; attempt <= attemptsAllowed; attempt += 1) {
        if (taskSignal.aborted) throw taskSignal.reason ?? new DOMException("Execution cancelled.", "AbortError");
        report.attempts = attempt;
        try {
          const result: AgentRunResult = await runAgent({
            agentId: task.agentId,
            prompt: taskPrompt,
            signal: taskSignal,
            allowAgentDelegation: false,
            modelProfileId: mainAgent.modelProfileId,
          });
          const usage = result.message.metrics;
          report.usage = {
            promptTokens: Math.max(0, usage?.promptTokens ?? 0),
            completionTokens: Math.max(0, usage?.completionTokens ?? 0),
          };
          execution.usage.promptTokens += report.usage.promptTokens;
          execution.usage.completionTokens += report.usage.completionTokens;
          if (execution.usage.promptTokens > budget.maxPromptTokens || execution.usage.completionTokens > budget.maxCompletionTokens) {
            throw new Error("Parent execution token budget exceeded.");
          }
          report.summary = String(result.message.content ?? "").slice(0, 8_000);
          report.status = "completed";
          report.completedAt = new Date().toISOString();
          emit(input, executionId, "completed", task.id);
          await updateExecution();
          return;
        } catch (error) {
          if (taskSignal.aborted || error instanceof Error && error.message === "Parent execution token budget exceeded.") throw error;
          report.error = error instanceof Error ? error.message : "Sub-agent task failed.";
          if (attempt < attemptsAllowed) {
            emit(input, executionId, "progress", task.id, `Retrying attempt ${attempt + 1} of ${attemptsAllowed}.`);
            continue;
          }
          report.status = "failed";
          report.completedAt = new Date().toISOString();
          emit(input, executionId, "failed", task.id, report.error);
          await updateExecution();
          return;
        }
      }
    } catch (error) {
      report.error = error instanceof Error ? error.message : "Sub-agent task failed.";
      report.status = signal.aborted ? (timeout.aborted ? "timed_out" : "cancelled") : "failed";
      report.completedAt = new Date().toISOString();
      emit(input, executionId, report.status === "timed_out" ? "timed_out" : report.status === "cancelled" ? "cancelled" : "failed", task.id, report.error);
      await updateExecution();
      if (signal.aborted) throw error;
    } finally {
      controllers.delete(task.id);
    }
  };

  try {
    await persist(execution);
    const pending = new Set(tasks.keys());
    const active = new Map<string, Promise<void>>();
    while (pending.size || active.size) {
      if (signal.aborted) throw signal.reason ?? new DOMException("Execution cancelled.", "AbortError");
      for (const id of [...pending]) {
        const task = tasks.get(id)!;
        const deps = (task.dependsOn ?? []).map((dep) => reports.get(dep));
        if (deps.some((dep) => dep?.status === "failed" || dep?.status === "cancelled" || dep?.status === "timed_out")) {
          const report: SupervisorTaskReport = { taskId: id, agentId: task.agentId, status: "blocked", summary: "A dependency did not complete.", attempts: 0, completedAt: new Date().toISOString(), usage: { promptTokens: 0, completionTokens: 0 } };
          reports.set(id, report);
          pending.delete(id);
          emit(input, executionId, "blocked", id, report.summary);
        }
      }
      const ready = [...pending].filter((id) => (tasks.get(id)?.dependsOn ?? []).every((dep) => reports.get(dep)?.status === "completed"));
      while (ready.length && active.size < budget.maxConcurrency) {
        const id = ready.shift()!;
        pending.delete(id);
        const task = tasks.get(id)!;
        const promise = runTask(task);
        active.set(id, promise);
      }
      if (active.size) {
        const settled = await Promise.race([...active.entries()].map(async ([id, promise]) => { await promise; return id; }));
        active.delete(settled);
      } else if (pending.size) {
        throw new Error("Task scheduler stalled: no dependency-ready tasks remain.");
      }
      await updateExecution();
    }
    const allCompleted = [...reports.values()].every((item) => item.status === "completed");
    const verified = allCompleted && (input.verify ? await input.verify([...reports.values()]) : false);
    execution.status = allCompleted ? "completed" : "failed";
    execution.updatedAt = new Date().toISOString();
    await updateExecution();
    return { execution, reports: [...reports.values()], verified };
  } catch (error) {
    for (const controller of controllers.values()) controller.abort();
    execution.status = signal.aborted ? "cancelled" : "failed";
    execution.updatedAt = new Date().toISOString();
    await updateExecution();
    throw error;
  }
}

export async function listSupervisorExecutions(limit = 20): Promise<SupervisorExecution[]> {
  const safeLimit = Math.max(1, Math.min(MAX_HISTORY, Math.floor(limit)));
  const history = await readJson<SupervisorExecution[]>(HISTORY_KEY, []);
  return history.slice(0, safeLimit);
}
