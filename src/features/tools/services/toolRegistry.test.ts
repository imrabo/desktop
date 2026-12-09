import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  settings: new Map<string, unknown>(),
  axiosRequest: vi.fn(),
  files: new Map<string, string>([["notes.txt", "workspace note"], ["memory/MEMORY.md", "# Memory"]]),
  directories: new Map<string, Array<{ path: string; name: string; is_directory: boolean }>>(),
  memories: [{ path: "memory/MEMORY.md", title: "MEMORY", content: "# Memory" }] as Array<{ path: string; title: string; content: string }>,
  agents: [{ id: "agent-1", name: "Test agent", description: "Agent for tests", enabled: true, modelProfileId: "profile-1", maxToolRounds: 3, maxToolCalls: 6, maxDelegationDepth: 1 }],
  listWorkspaceDirectory: vi.fn(),
  readWorkspaceFile: vi.fn(),
  writeWorkspaceFile: vi.fn(),
  deleteWorkspaceFile: vi.fn(),
  createWorkspaceDirectory: vi.fn(),
  deleteWorkspaceDirectory: vi.fn(),
  copyWorkspaceFile: vi.fn(),
  moveWorkspaceFile: vi.fn(),
  getWorkspaceFileMetadata: vi.fn(),
  listMemory: vi.fn(),
  getMemory: vi.fn(),
  createMemory: vi.fn(),
  updateMemory: vi.fn(),
  deleteMemory: vi.fn(),
  listAgents: vi.fn(),
  getAgent: vi.fn(),
  runAgent: vi.fn(),
  delegateAgentTask: vi.fn(),
  getAgentJobStatus: vi.fn(),
  cancelAgentJob: vi.fn(),
  listAgentJobHistory: vi.fn(),
  initializeWorkspace: vi.fn(),
}));

vi.mock("axios", () => ({
  default: { request: mocks.axiosRequest },
}));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => true }));
vi.mock("@/core/storage/json-store", () => ({
  readJson: vi.fn(async (key: string, fallback: unknown) => mocks.settings.has(key) ? mocks.settings.get(key) : fallback),
  writeJson: vi.fn(async (key: string, value: unknown) => { mocks.settings.set(key, value); }),
}));
vi.mock("@/core/storage/tauri-filesystem", () => ({
  listWorkspaceDirectory: mocks.listWorkspaceDirectory,
  readWorkspaceFile: mocks.readWorkspaceFile,
  writeWorkspaceFile: mocks.writeWorkspaceFile,
  deleteWorkspaceFile: mocks.deleteWorkspaceFile,
  createWorkspaceDirectory: mocks.createWorkspaceDirectory,
  deleteWorkspaceDirectory: mocks.deleteWorkspaceDirectory,
  copyWorkspaceFile: mocks.copyWorkspaceFile,
  moveWorkspaceFile: mocks.moveWorkspaceFile,
  getWorkspaceFileMetadata: mocks.getWorkspaceFileMetadata,
  initializeWorkspace: mocks.initializeWorkspace,
}));
vi.mock("@/features/memory/services/memoryService", () => ({
  memoryService: {
    list: mocks.listMemory,
    get: mocks.getMemory,
    create: mocks.createMemory,
    update: mocks.updateMemory,
    delete: mocks.deleteMemory,
  },
}));
vi.mock("@/features/agents/services/agentService", () => ({
  listAgents: mocks.listAgents,
  getAgent: mocks.getAgent,
}));
vi.mock("@/features/agents/services/agentRuntime", () => ({ runAgent: mocks.runAgent }));
vi.mock("@/features/agents/services/agentJobService", () => ({ delegateAgentTask: mocks.delegateAgentTask, getAgentJobStatus: mocks.getAgentJobStatus, cancelAgentJob: mocks.cancelAgentJob, listAgentJobHistory: mocks.listAgentJobHistory }));
vi.mock("@/features/catalog/services/connectorRuntime", () => ({
  listInstalledConnectors: vi.fn(async () => []),
  getConnectorToolDefinitions: vi.fn(async () => []),
  executeConnectorTool: vi.fn(async () => "{}"),
}));

import {
  executeBuiltinTool,
  executeEnabledToolCall,
  getEnabledToolDefinitions,
  listAllTools,
  listBuiltinTools,
  setBuiltinToolEnabled,
} from "./toolRegistry";

const entries = [

  { id: "delegate_task", args: { agentId: "agent-1", prompt: "background task" }, expected: { id: "job-1", agentId: "agent-1", status: "queued" } },
  { id: "agent_status", args: { jobId: "job-1" }, expected: { id: "job-1", agentId: "agent-1", status: "running" } },
  { id: "cancel_agent", args: { jobId: "job-1" }, expected: { id: "job-1", agentId: "agent-1", status: "cancelled" } },
  { id: "agent_history", args: { agentId: "agent-1", limit: 10 }, expected: { jobs: [{ id: "job-1", agentId: "agent-1", status: "succeeded" }] } },


  { id: "unit_converter", args: { value: 1000, from: "m", to: "km" }, expected: { value: 1, from: "m", to: "km" } },
  { id: "timezone_converter", args: { dateTime: "2026-12-01T00:00:00Z", timeZone: "Asia/Kolkata" }, check: (result: unknown) => { expect((result as { iso: string }).iso).toBe("2026-12-01T00:00:00.000Z"); expect((result as { timeZone: string }).timeZone).toBe("Asia/Kolkata"); } },
  { id: "parse_csv", args: { csv: 'name,quote\nImRabo,"Hello, world"' }, expected: { header: ["name", "quote"], rows: [["ImRabo", "Hello, world"]], rowCount: 1 } },
  { id: "get_workspace_info", args: {}, expected: { root: "C:/ImRabo/workspace", memory: "C:/ImRabo/workspace/memory" } },
  { id: "file_preview", args: { path: "notes.txt", maxChars: 9 }, expected: { path: "notes.txt", preview: "workspace", truncated: true, totalCharacters: 14 } },
  { id: "file_checksum", args: { path: "notes.txt" }, expected: { path: "notes.txt", algorithm: "SHA-256", checksum: "fbe935e6d95499c4785083178b14e128f17d66d8fcadcc83219448708d4362b9" } },
  { id: "find_duplicate_files", args: { maxFiles: 10 }, check: (result: unknown) => expect((result as { duplicates: unknown[] }).duplicates).toHaveLength(1) },

  { id: "calculator", args: { expression: "(25 * 4) / 2 + 8" }, expected: { result: 58 } },
  { id: "advanced_calculator", args: { expression: "sqrt(81) + sin(pi / 2) + log10(100)" }, expected: { result: 12, angleUnit: "radians", constants: { pi: Math.PI, e: Math.E } } },
  { id: "format_json", args: { json: "{\"outer\":{\"value\":1}}" }, expected: { json: "{\n  \"outer\": {\n    \"value\": 1\n  }\n}" } },
  { id: "text_statistics", args: { text: "The quick brown fox jumps over the lazy dog." }, expected: { characters: 44, words: 9, lines: 1 } },
  { id: "date_difference", args: { startDate: "2026-12-01", endDate: "2026-12-03" }, expected: { days: 2, startDate: "2026-12-01", endDate: "2026-12-03" } },
  { id: "text_diff", args: { before: "one\ntwo", after: "one\nthree" }, expected: { added: ["three"], removed: ["two"], beforeLines: 2, afterLines: 2 } },
  { id: "regex_test", args: { pattern: "fox", text: "quick fox jumps" }, expected: { matched: true, count: 1, matches: [{ match: "fox", index: 6 }] } },
  { id: "generate_uuid", args: {}, check: (result: unknown) => expect((result as { uuid: string }).uuid).toMatch(/^[0-9a-f-]{36}$/i) },
  { id: "hash_text", args: { text: "abc" }, check: (result: unknown) => expect(result).toEqual({ algorithm: "SHA-256", hash: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" }) },
  { id: "base64_encode", args: { text: "ImRabo ✓" }, expected: { value: "SW1SYWJvIOKckw==" } },
  { id: "base64_decode", args: { value: "SW1SYWJvIOKckw==" }, expected: { text: "ImRabo ✓" } },
  { id: "url_encode", args: { value: "hello world&x=1" }, expected: { value: "hello%20world%26x%3D1" } },
  { id: "url_decode", args: { value: "hello%20world%26x%3D1" }, expected: { value: "hello world&x=1" } },
  { id: "read_file", args: { path: "notes.txt" }, expected: { path: "notes.txt", content: "workspace note" } },
  { id: "write_file", args: { path: "new.txt", content: "new content" }, expected: { path: "new.txt", saved: true } },
  { id: "list_directory", args: { path: "" }, expected: { entries: [{ path: "notes.txt", name: "notes.txt", is_directory: false }] } },
  { id: "search_workspace", args: { query: "needle", path: "" }, expected: { matches: [{ path: "notes.txt", line: 1, text: "needle in file" }] } },
  { id: "list_memories", args: {}, check: (result: unknown) => expect(result).toEqual({ memories: mocks.memories }) },
  { id: "read_memory", args: { path: "memory/MEMORY.md" }, expected: { path: "memory/MEMORY.md", title: "MEMORY", content: "# Memory" } },
  { id: "search_memories", args: { query: "memory" }, check: (result: unknown) => expect((result as { matches: unknown[] }).matches).toHaveLength(1) },
  { id: "create_memory", args: { title: "Testing", content: "test content" }, expected: { path: "memory/testing.md", title: "Testing", content: "test content" } },
  { id: "update_memory", args: { path: "memory/MEMORY.md", content: "updated" }, expected: { path: "memory/MEMORY.md", title: "MEMORY", content: "updated" } },
  { id: "delete_memory", args: { path: "memory/testing.md" }, expected: { deleted: true, path: "memory/testing.md" } },
  { id: "list_agents", args: {}, check: (result: unknown) => expect(result).toEqual({ agents: [{ id: "agent-1", name: "Test agent", description: "Agent for tests" }] }) },
  { id: "run_agent", args: { agentId: "agent-1", prompt: "test task" }, expected: { agentId: "agent-1", response: "agent response" } },
  { id: "get_agent_details", args: { agentId: "agent-1" }, expected: { id: "agent-1", name: "Test agent", description: "Agent for tests", enabled: true, modelProfileId: "profile-1", maxToolRounds: 3, maxToolCalls: 6, maxDelegationDepth: 1 } },
  { id: "edit_file", args: { path: "notes.txt", find: "workspace", replace: "managed" }, expected: { path: "notes.txt", saved: true, replacements: 1 } },
  { id: "delete_file", args: { path: "notes.txt" }, expected: { deleted: true, path: "notes.txt" } },
  { id: "create_directory", args: { path: "reports" }, expected: { created: true, path: "reports" } },
  { id: "delete_directory", args: { path: "empty" }, expected: { deleted: true, path: "empty" } },
  { id: "copy_file", args: { sourcePath: "notes.txt", destinationPath: "copy.txt" }, expected: { bytesCopied: 14, destinationPath: "copy.txt" } },
  { id: "move_file", args: { sourcePath: "notes.txt", destinationPath: "moved.txt" }, expected: { moved: true, sourcePath: "notes.txt", destinationPath: "moved.txt" } },
  { id: "rename_file", args: { path: "notes.txt", newPath: "renamed.txt" }, expected: { moved: true, sourcePath: "notes.txt", destinationPath: "renamed.txt" } },
  { id: "file_metadata", args: { path: "notes.txt" }, expected: { path: "notes.txt", is_file: true, is_directory: false, size_bytes: 14, modified_unix_seconds: 1 } },
  { id: "search_files", args: { query: "notes" }, expected: { matches: [{ path: "notes.txt", name: "notes.txt", isDirectory: false }] } },
  { id: "code_search", args: { query: "needle" }, expected: { matches: [{ path: "src/app.ts", line: 2, text: "needle in source" }] } },
  { id: "code_read_file", args: { path: "src/app.ts" }, expected: { path: "src/app.ts", content: "source" } },
  { id: "code_write_file", args: { path: "src/new.ts", content: "export {}" }, expected: { path: "src/new.ts", saved: true } },
  { id: "get_current_datetime", args: {}, check: (result: unknown) => expect((result as { iso: string }).iso).toMatch(/^\d{4}-\d{2}-\d{2}T/) },
  { id: "get_system_info", args: {}, check: (result: unknown) => expect((result as { platform: string }).platform).toBe("TestOS") },
  { id: "get_network_status", args: {}, expected: { online: true, effectiveType: "4g", downlinkMbps: 10, rttMs: 50, saveData: false } },
  { id: "show_notification", args: { title: "Test", body: "Notification body" }, expected: { shown: true } },
  { id: "clipboard_read", args: {}, expected: { text: "clipboard value" } },
  { id: "clipboard_write", args: { text: "copy me" }, expected: { copied: true } },
  { id: "open_url", args: { url: "https://example.com" }, expected: { openRequested: true, url: "https://example.com/" } },
  { id: "http_request", args: { url: "https://example.com/api", method: "GET" }, expected: { status: 200, ok: true, contentType: "application/json", body: "{\"ok\":true}" } },
  { id: "webhook_trigger", args: { url: "https://example.com/hook", payload: { event: "test" } }, expected: { status: 200, ok: true, contentType: "application/json", body: "{\"ok\":true}" } },
  { id: "search_knowledge", args: { query: "needle" }, expected: { matches: [{ path: "src/app.ts", line: 2, text: "needle in source" }] } },
] as Array<{ id: string; args: Record<string, unknown>; expected?: unknown; check?: (result: unknown) => void }>;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.settings.clear();
  mocks.files.clear();
  mocks.files.set("notes.txt", "workspace note");
  mocks.files.set("memory/MEMORY.md", "# Memory");
  mocks.directories.clear();
  mocks.directories.set("", [{ path: "notes.txt", name: "notes.txt", is_directory: false }]);
  mocks.directories.set("memory", [{ path: "memory/MEMORY.md", name: "MEMORY.md", is_directory: false }]);
  mocks.memories.splice(0, mocks.memories.length, { path: "memory/MEMORY.md", title: "MEMORY", content: "# Memory" });
  mocks.listWorkspaceDirectory.mockImplementation(async (path: string) => mocks.directories.get(path) ?? []);
  mocks.readWorkspaceFile.mockImplementation(async (path: string) => {
    if (/^(?:[A-Za-z]:[\\/]|\\\\|\/)/.test(path)) throw new Error("Absolute paths are not allowed.");
    const value = mocks.files.get(path);
    if (value === undefined) throw new Error(`File not found: ${path}`);
    return value;
  });
  mocks.writeWorkspaceFile.mockImplementation(async (path: string, content: string) => { mocks.files.set(path, content); });
  mocks.deleteWorkspaceFile.mockImplementation(async (path: string) => { mocks.files.delete(path); });
  mocks.createWorkspaceDirectory.mockResolvedValue(undefined);
  mocks.deleteWorkspaceDirectory.mockResolvedValue(undefined);
  mocks.copyWorkspaceFile.mockResolvedValue(14);
  mocks.moveWorkspaceFile.mockResolvedValue(undefined);
  mocks.getWorkspaceFileMetadata.mockResolvedValue({ path: "notes.txt", is_file: true, is_directory: false, size_bytes: 14, modified_unix_seconds: 1 });
  mocks.initializeWorkspace.mockResolvedValue({ root: "C:/ImRabo/workspace", memory: "C:/ImRabo/workspace/memory" });
  mocks.listMemory.mockImplementation(async () => mocks.memories);
  mocks.getMemory.mockResolvedValue({ path: "memory/MEMORY.md", title: "MEMORY", content: "# Memory" });
  mocks.createMemory.mockResolvedValue({ path: "memory/testing.md", title: "Testing", content: "test content" });
  mocks.updateMemory.mockResolvedValue({ path: "memory/MEMORY.md", title: "MEMORY", content: "updated" });
  mocks.deleteMemory.mockResolvedValue(undefined);
  mocks.listAgents.mockResolvedValue(mocks.agents);
  mocks.getAgent.mockResolvedValue(mocks.agents[0]);
  mocks.runAgent.mockResolvedValue({ agentId: "agent-1", message: { content: "agent response" } });
  mocks.delegateAgentTask.mockResolvedValue({ id: "job-1", agentId: "agent-1", status: "queued" });
  mocks.getAgentJobStatus.mockResolvedValue({ id: "job-1", agentId: "agent-1", status: "running" });
  mocks.cancelAgentJob.mockResolvedValue({ id: "job-1", agentId: "agent-1", status: "cancelled" });
  mocks.listAgentJobHistory.mockResolvedValue([{ id: "job-1", agentId: "agent-1", status: "succeeded" }]);
  vi.stubGlobal("navigator", {
    platform: "TestOS", userAgent: "Vitest", language: "en", hardwareConcurrency: 8, deviceMemory: 16,
    onLine: true, connection: { effectiveType: "4g", downlink: 10, rtt: 50, saveData: false },
    clipboard: { readText: vi.fn(async () => "clipboard value"), writeText: vi.fn(async () => undefined) },
  });
  vi.stubGlobal("screen", { width: 1920, height: 1080, colorDepth: 24 });
  vi.stubGlobal("Notification", class {
    static permission = "granted";
    constructor(public title: string, public options?: { body?: string }) {}
  });
  vi.stubGlobal("window", { open: vi.fn(() => ({})) });
  mocks.axiosRequest.mockResolvedValue({
    status: 200,
    data: "{\"ok\":true}",
    headers: { "content-type": "application/json" },
  });
  // Node's test runtime provides standards-compatible global btoa/atob.
  vi.stubGlobal("crypto", globalThis.crypto);
});

describe("unified tool connector catalog", () => {
  it("exposes native tool IDs through the shared connector definition", async () => {
    const [nativeTools, allTools] = await Promise.all([listBuiltinTools(), listAllTools()]);
    expect(allTools).toHaveLength(nativeTools.length);
    expect(allTools.every((tool) => tool.connectorId === "imrabo-core")).toBe(true);
    expect(allTools.every((tool) => tool.executorId === "native-tools")).toBe(true);
    expect(allTools.map((tool) => tool.id)).toEqual(nativeTools.map((tool) => tool.id));
  });

  it("builds model function schemas from the unified catalog", async () => {
    await setBuiltinToolEnabled("calculator", true);
    const definitions = await getEnabledToolDefinitions();
    expect(definitions.some((tool) => tool.function.name === "calculator")).toBe(true);
    expect(definitions.every((tool) => tool.type === "function" && tool.function.parameters)).toBe(true);
  });
});

describe("built-in tool catalog", () => {
  it("has unique IDs and only exposes unavailable definitions as unavailable", async () => {
    const tools = await listBuiltinTools();
    expect(tools).toHaveLength(61);
    expect(new Set(tools.map((tool) => tool.id)).size).toBe(61);
    expect(tools.every((tool) => tool.outputSchema?.type === "object")).toBe(true);
    expect(tools.filter((tool) => !tool.available).map((tool) => tool.id)).toEqual(["http_get", "run_command"]);
    expect(new Set(entries.map((entry) => entry.id))).toEqual(new Set(tools.filter((tool) => tool.available).map((tool) => tool.id)));
  });

  it.each(entries)("$id executes with valid arguments", async ({ id, args, expected, check }) => {
    const definition = (await listBuiltinTools()).find((tool) => tool.id === id);
    expect(definition, `Missing catalog entry: ${id}`).toBeDefined();
    if (!definition!.enabled) await setBuiltinToolEnabled(id, true);

    if (id === "search_workspace") {
      mocks.files.set("notes.txt", "needle in file");
    }
    if (id === "find_duplicate_files") {
      mocks.directories.set("", [{ path: "notes.txt", name: "notes.txt", is_directory: false }, { path: "copy.txt", name: "copy.txt", is_directory: false }]);
      mocks.files.set("copy.txt", "workspace note");
    }
    if (id === "code_search" || id === "search_knowledge") {
      mocks.listWorkspaceDirectory.mockImplementation(async (path: string) =>
        path === "" ? [{ path: "src", name: "src", is_directory: true }] :
        path === "src" ? [{ path: "src/app.ts", name: "app.ts", is_directory: false }] : []);
      mocks.files.set("src/app.ts", "first line\nneedle in source");
    }
    if (id === "code_read_file") {
      mocks.files.set("src/app.ts", "source");
    }

    const result = JSON.parse(await executeEnabledToolCall(id, JSON.stringify(args), { allowlist: [id], allowAgentDelegation: true }));
    if (check) check(result);
    else expect(result).toEqual(expected);
  });


  it("parses CSV quoted commas and escaped quote characters", async () => {
    await setBuiltinToolEnabled("parse_csv", true);
    const result = await executeBuiltinTool("parse_csv", { csv: 'name,quote\nImRabo,"hello, ""world"""' });
    expect(result).toEqual({ header: ["name", "quote"], rows: [["ImRabo", 'hello, "world"']], rowCount: 1 });
  });

  it("rejects malformed CSV and unsupported unit conversions", async () => {
    await setBuiltinToolEnabled("parse_csv", true);
    await setBuiltinToolEnabled("unit_converter", true);
    await expect(executeBuiltinTool("parse_csv", { csv: 'name,"unterminated' })).rejects.toThrow(/unterminated/);
    await expect(executeBuiltinTool("unit_converter", { value: 1, from: "kg", to: "km" })).rejects.toThrow(/same measurement group/);
  });

  it("rejects invalid time zones", async () => {
    await setBuiltinToolEnabled("timezone_converter", true);
    await expect(executeBuiltinTool("timezone_converter", { dateTime: "2026-12-01T00:00:00Z", timeZone: "Not/A_Zone" })).rejects.toThrow(/IANA time zone/);
  });

  it("returns ordered line changes for repeated lines", async () => {
    await setBuiltinToolEnabled("text_diff", true);
    const result = await executeBuiltinTool("text_diff", { before: "same\nremove\nsame", after: "same\nadd\nsame" });
    expect(result).toEqual({ added: ["add"], removed: ["remove"], beforeLines: 3, afterLines: 3 });
  });

  it("returns a clear error when notification permission is denied", async () => {
    await setBuiltinToolEnabled("show_notification", true);
    vi.stubGlobal("Notification", class { static permission = "denied"; });
    await expect(executeBuiltinTool("show_notification", { title: "Denied" })).rejects.toThrow(/permission has not been granted/);
  });

  it("rejects unavailable legacy tools rather than pretending they execute", async () => {
    await expect(executeBuiltinTool("http_get", { url: "https://example.com" })).rejects.toThrow(/disabled or unavailable/);
    await expect(executeBuiltinTool("run_command", { command: "whoami" })).rejects.toThrow(/disabled or unavailable/);
  });

  it("rejects invalid calculator expressions", async () => {
    await expect(executeBuiltinTool("calculator", { expression: "process.exit()" })).rejects.toThrow();
  });

  it("rejects absolute workspace paths", async () => {
    await expect(executeBuiltinTool("read_file", { path: "P:\\project\\MagicalStones\\test.py" })).rejects.toThrow(/absolute/i);
  });

  it("rejects nested agent delegation", async () => {
    await setBuiltinToolEnabled("run_agent", true);
    await expect(executeBuiltinTool("run_agent", { agentId: "agent-1", prompt: "nested" }, { allowAgentDelegation: false })).rejects.toThrow(/Nested agent delegation/);
  });

  it("rejects a tool call outside the agent allowlist", async () => {
    await expect(executeEnabledToolCall("calculator", JSON.stringify({ expression: "1+1" }), { allowlist: ["format_json"] })).rejects.toThrow(/not allowed for this agent/);
  });

  it("rejects non-HTTPS, local and private network requests", async () => {
    await setBuiltinToolEnabled("http_request", true);
    await expect(executeBuiltinTool("http_request", { url: "http://example.com" })).rejects.toThrow(/public HTTPS/);
    await expect(executeBuiltinTool("http_request", { url: "https://127.0.0.1/admin" })).rejects.toThrow(/public HTTPS/);
    await expect(executeBuiltinTool("http_request", { url: "https://localhost/admin" })).rejects.toThrow(/public HTTPS/);
  });

  it("requires a valid path for file metadata", async () => {
    await setBuiltinToolEnabled("file_metadata", true);
    await expect(executeBuiltinTool("file_metadata", {})).rejects.toThrow(/path is required/);
  });
});


describe("tool runner diagnostics", () => {
  it("runs the reported calculator expression through the same model-call dispatcher", async () => {
    await setBuiltinToolEnabled("calculator", true);
    const result = await executeEnabledToolCall("calculator", JSON.stringify({ expression: "(25*4)/2 + 10^2 - (3+7)" }));
    expect(JSON.parse(result)).toEqual({ result: 140 });
  });

  it("formats JSON through the enabled tool-call dispatcher", async () => {
    await setBuiltinToolEnabled("format_json", true);
    const result = await executeEnabledToolCall("format_json", JSON.stringify({ json: '{"ok":true,"nested":{"n":1}}' }));
    expect(JSON.parse(result)).toEqual({ json: '{\n  "ok": true,\n  "nested": {\n    "n": 1\n  }\n}' });
  });

  it("returns exact text statistics and keeps empty input well-defined", async () => {
    await setBuiltinToolEnabled("text_statistics", true);
    const result = JSON.parse(await executeEnabledToolCall("text_statistics", JSON.stringify({ text: "one two\nthree" })));
    expect(result).toEqual({ characters: 13, words: 3, lines: 2 });
    const empty = JSON.parse(await executeEnabledToolCall("text_statistics", JSON.stringify({ text: "" })));
    expect(empty).toEqual({ characters: 0, words: 0, lines: 0 });
  });

  it("rejects non-object JSON arguments with a clear contract error", async () => {
    await setBuiltinToolEnabled("calculator", true);
    await expect(executeEnabledToolCall("calculator", "[]")).rejects.toThrow();
    await expect(executeEnabledToolCall("calculator", "null")).rejects.toThrow();
  });

  it("does not report disabled tools as active or execute them", async () => {
    await setBuiltinToolEnabled("calculator", false);
    expect((await listBuiltinTools()).find((tool) => tool.id === "calculator")?.enabled).toBe(false);
    await expect(executeBuiltinTool("calculator", { expression: "1+1" })).rejects.toThrow(/disabled or unavailable/);
  });
});
