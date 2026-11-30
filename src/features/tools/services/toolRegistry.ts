import { isTauri } from "@tauri-apps/api/core";

import { listWorkspaceDirectory, readWorkspaceFile, writeWorkspaceFile } from "@/core/storage/tauri-filesystem";
import { readJson, writeJson } from "@/core/storage/json-store";
import {
  emptyInputSchema,
  formatJsonInputSchema,
  textStatisticsInputSchema,
  calculatorInputSchema,
  readFileInputSchema,
  writeFileInputSchema,
  listDirectoryInputSchema,
  searchWorkspaceInputSchema,
  runAgentInputSchema,
  listMemoryInputSchema,
  readMemoryInputSchema,
  searchMemoriesInputSchema,
  createMemoryInputSchema,
  updateMemoryInputSchema,
  deleteMemoryInputSchema,
} from "../schemas/tool.schema";
import type { BuiltinToolDefinition, BuiltinToolSettings, ToolExecutionContext } from "../types/tool.types";

const SETTINGS_KEY = "builtin-tool-settings";

const toolCatalog: Omit<BuiltinToolDefinition, "enabled">[] = [
  {
    id: "calculator",
    name: "Calculator",
    description: "Evaluate arithmetic expressions with parentheses, decimals, powers, and basic operators.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: true,
    parameters: {
      type: "object",
      properties: { expression: { type: "string", description: "Arithmetic expression, e.g. (25 * 4) / 2" } },
      required: ["expression"],
      additionalProperties: false,
    },
  },
  {
    id: "format_json",
    name: "Format JSON",
    description: "Validate and pretty-print a JSON string.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { json: { type: "string" } }, required: ["json"], additionalProperties: false },
  },
  {
    id: "text_statistics",
    name: "Text statistics",
    description: "Count characters, words, and lines in text.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false },
  },
  {
    id: "get_current_datetime",
    name: "Current date and time",
    description: "Get the current local date, time, and timezone offset.",
    category: "System",
    permission: "No additional permission",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    id: "read_file",
    name: "Read workspace file",
    description: "Read a UTF-8 file inside the ImRabo-managed workspace.",
    category: "Workspace",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { path: { type: "string", description: "Workspace-relative path." } }, required: ["path"], additionalProperties: false },
  },
  {
    id: "write_file",
    name: "Write workspace file",
    description: "Create or update a UTF-8 file inside the ImRabo-managed workspace.",
    category: "Workspace",
    permission: "Workspace write",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"], additionalProperties: false },
  },
  {
    id: "list_directory",
    name: "List workspace directory",
    description: "List files and folders in a workspace directory.",
    category: "Workspace",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { path: { type: "string", description: "Workspace-relative directory. Empty string means workspace root." } }, additionalProperties: false },
  },
  {
    id: "search_workspace",
    name: "Search workspace files",
    description: "Search text in workspace files with bounded directory depth and result count.",
    category: "Workspace",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { query: { type: "string" }, path: { type: "string" }, maxResults: { type: "integer", minimum: 1, maximum: 50 } }, required: ["query"], additionalProperties: false },
  },
  {
    id: "list_memories",
    name: "List memories",
    description: "List saved memory documents and their paths.",
    category: "Memory",
    permission: "Memory read",
    available: isTauri(),
    availabilityReason: "Memory tools require the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    id: "read_memory",
    name: "Read memory",
    description: "Read a saved ImRabo memory document.",
    category: "Memory",
    permission: "Memory read",
    available: isTauri(),
    availabilityReason: "Memory tools require the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
  },
  {
    id: "search_memories",
    name: "Search memories",
    description: "Find matching text across saved memory documents.",
    category: "Memory",
    permission: "Memory read",
    available: isTauri(),
    availabilityReason: "Memory tools require the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { query: { type: "string" }, maxResults: { type: "integer", minimum: 1, maximum: 50 } }, required: ["query"], additionalProperties: false },
  },
  {
    id: "create_memory",
    name: "Create memory",
    description: "Create a new saved ImRabo memory document.",
    category: "Memory",
    permission: "Memory write",
    available: isTauri(),
    availabilityReason: "Memory tools require the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { title: { type: "string" }, content: { type: "string" } }, required: ["title"], additionalProperties: false },
  },
  {
    id: "update_memory",
    name: "Update memory",
    description: "Update the contents of an existing saved memory document.",
    category: "Memory",
    permission: "Memory write",
    available: isTauri(),
    availabilityReason: "Memory tools require the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"], additionalProperties: false },
  },
  {
    id: "delete_memory",
    name: "Delete memory",
    description: "Delete a saved memory document except the primary MEMORY.md file.",
    category: "Memory",
    permission: "Memory write",
    available: isTauri(),
    availabilityReason: "Memory tools require the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
  },
  {
    id: "list_agents",
    name: "List available sub-agents",
    description: "List local sub-agents that can be delegated tasks.",
    category: "Agents",
    permission: "Agent discovery",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    id: "run_agent",
    name: "Delegate task to sub-agent",
    description: "Delegate a bounded task to a configured ImRabo sub-agent.",
    category: "Agents",
    permission: "Agent execution",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { agentId: { type: "string" }, prompt: { type: "string" } }, required: ["agentId", "prompt"], additionalProperties: false },
  },
  {
    id: "http_get",
    name: "HTTP GET",
    description: "Make an allowlisted HTTP GET request through the local-agent runtime.",
    category: "System",
    permission: "Network access",
    available: false,
    availabilityReason: "Requires a permission-controlled local-agent runtime bridge.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { url: { type: "string", format: "uri" } }, required: ["url"], additionalProperties: false },
  },
  {
    id: "run_command",
    name: "Run command",
    description: "Execute a local process using the local-agent runtime.",
    category: "System",
    permission: "Shell execution",
    available: false,
    availabilityReason: "Requires a separate permission-controlled runtime bridge. It is not available to the renderer.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { command: { type: "string" } }, required: ["command"], additionalProperties: false },
  },
];

type JsonSchema = Record<string, unknown>;

async function enabledSettings(): Promise<BuiltinToolSettings> {
  return readJson<BuiltinToolSettings>(SETTINGS_KEY, { enabledById: {} });
}

export async function listBuiltinTools(): Promise<BuiltinToolDefinition[]> {
  const settings = await enabledSettings();
  return toolCatalog.map((tool) => ({
    ...tool,
    enabled: tool.available && (settings.enabledById[tool.id] ?? tool.defaultEnabled),
  }));
}

export async function setBuiltinToolEnabled(id: string, enabled: boolean): Promise<BuiltinToolDefinition> {
  const tool = toolCatalog.find((item) => item.id === id);
  if (!tool) throw new Error(`Unknown built-in tool: ${id}`);
  if (!tool.available && enabled) throw new Error(tool.availabilityReason ?? "This tool is unavailable.");

  const settings = await enabledSettings();
  await writeJson<BuiltinToolSettings>(SETTINGS_KEY, {
    enabledById: { ...settings.enabledById, [id]: enabled },
  });

  const updated = await listBuiltinTools();
  return updated.find((item) => item.id === id)!;
}

export async function listAllTools(): Promise<BuiltinToolDefinition[]> {
  const [builtins, connectors] = await Promise.all([
    listBuiltinTools(),
    import("@/features/catalog/services/connectorRuntime").then((module) => module.listInstalledConnectors()),
  ]);

  const connectorTools: BuiltinToolDefinition[] = connectors.flatMap((connector) =>
    connector.runtimeTools.map((tool) => ({
      id: `${connector.id}__${tool.name}`,
      name: `${connector.name}: ${tool.name}`,
      description: tool.description || `Use ${tool.name} from ${connector.name}.`,
      category: "Connectors" as const,
      permission: `Connector: ${connector.name}`,
      available: connector.connected,
      availabilityReason: connector.connected ? undefined : "Connect this connector from the Connectors page first.",
      defaultEnabled: false,
      enabled: connector.connected && connector.enabled && connector.enabledToolNames.includes(tool.name),
      parameters: tool.inputSchema,
      source: "connector" as const,
      connectorId: connector.id,
      connectorToolName: tool.name,
    })),
  );

  return [...builtins.map((tool) => ({ ...tool, source: "builtin" as const })), ...connectorTools];
}

export async function setToolEnabled(id: string, enabled: boolean): Promise<BuiltinToolDefinition> {
  const builtin = toolCatalog.find((tool) => tool.id === id);
  if (builtin) {
    const updated = await setBuiltinToolEnabled(id, enabled);
    return { ...updated, source: "builtin" };
  }

  const separator = id.indexOf("__");
  if (separator < 1) throw new Error(`Unknown tool: ${id}`);
  const connectorId = id.slice(0, separator);
  const toolName = id.slice(separator + 2);
  const { setConnectorToolEnabled } = await import("@/features/catalog/services/connectorRuntime");
  const updated = await setConnectorToolEnabled(connectorId, toolName, enabled);
  const tool = updated.runtimeTools.find((item) => item.name === toolName);
  if (!tool) throw new Error("Connector tool was not found after updating its state.");

  return {
    id,
    name: `${updated.name}: ${tool.name}`,
    description: tool.description,
    category: "Connectors",
    permission: `Connector: ${updated.name}`,
    available: updated.connected,
    enabled: updated.connected && updated.enabled && updated.enabledToolNames.includes(tool.name),
    defaultEnabled: false,
    parameters: tool.inputSchema,
    source: "connector",
    connectorId,
    connectorToolName: toolName,
  };
}

export async function getEnabledToolDefinitions(
  allowlist?: string[],
  options: { allowAgentDelegation?: boolean } = {},
) {
  const tools = await listBuiltinTools();
  const builtinDefinitions = tools
    .filter((tool) =>
      tool.enabled &&
      (!allowlist || allowlist.includes(tool.id)) &&
      (options.allowAgentDelegation !== false || !["run_agent", "list_agents"].includes(tool.id)),
    )
    .map((tool) => ({
      type: "function" as const,
      function: {
        name: tool.id,
        description: tool.description,
        parameters: tool.parameters as JsonSchema,
      },
    }));

  const { getConnectorToolDefinitions } = await import("@/features/catalog/services/connectorRuntime");
  const connectorDefinitions = await getConnectorToolDefinitions();

  return [
    ...builtinDefinitions,
    ...connectorDefinitions.filter((tool) =>
      !allowlist || allowlist.includes(tool.function.name),
    ),
  ];
}

function safeCalculate(source: string): number {
  const tokens = source.match(/\s*(?:\d+(?:\.\d*)?|\.\d+|[()+\-*/%^])\s*/g);
  if (!tokens || tokens.join("").replace(/\s/g, "") !== source.replace(/\s/g, "")) {
    throw new Error("Expression contains unsupported characters.");
  }

  const values = tokens.map((token) => token.trim()).filter(Boolean);
  let index = 0;

  const expression = (): number => {
    let value = product();
    while (values[index] === "+" || values[index] === "-") {
      const operator = values[index++];
      const right = product();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  };

  const primary = (): number => {
    const token = values[index++];
    if (token === "+" || token === "-") {
      const value = primary();
      return token === "-" ? -value : value;
    }
    if (token === "(") {
      const value = expression();
      if (values[index++] !== ")") throw new Error("Missing closing parenthesis.");
      return value;
    }
    if (!token || !/^\d+(?:\.\d*)?$|^\.\d+$/.test(token)) {
      throw new Error("Invalid arithmetic expression.");
    }
    return Number(token);
  };

  const power = (): number => {
    const value = primary();
    if (values[index] === "^") {
      index += 1;
      return value ** power();
    }
    return value;
  };

  const product = (): number => {
    let value = power();
    while (["*", "/", "%"].includes(values[index])) {
      const operator = values[index++];
      const right = power();
      if ((operator === "/" || operator === "%") && right === 0) {
        throw new Error("Division by zero.");
      }
      value = operator === "*" ? value * right : operator === "/" ? value / right : value % right;
    }
    return value;
  };

  const result = expression();
  if (index !== values.length || !Number.isFinite(result)) {
    throw new Error("Invalid or non-finite result.");
  }
  return Number(result.toPrecision(12));
}

async function searchWorkspace(query: string, startPath: string, maxResults: number) {
  const found: Array<{ path: string; line: number; text: string }> = [];

  const visit = async (directory: string, depth: number): Promise<void> => {
    if (depth > 3 || found.length >= maxResults) return;

    const entries = await listWorkspaceDirectory(directory);
    for (const entry of entries) {
      if (found.length >= maxResults) break;

      if (entry.is_directory) {
        if (!entry.name.startsWith(".") && entry.name !== "node_modules") {
          await visit(entry.path, depth + 1);
        }
      } else if (/\.(txt|md|json|ts|tsx|js|jsx|css|html|yaml|yml|toml)$/i.test(entry.name)) {
        try {
          const content = await readWorkspaceFile(entry.path);
          content.split(/\r?\n/).forEach((line, lineIndex) => {
            if (found.length < maxResults && line.toLowerCase().includes(query.toLowerCase())) {
              found.push({ path: entry.path, line: lineIndex + 1, text: line.slice(0, 300) });
            }
          });
        } catch {
          // Skip unreadable, unsupported, or binary files.
        }
      }
    }
  };

  await visit(startPath, 0);
  return found;
}

export async function executeBuiltinTool(
  id: string,
  rawArguments: unknown,
  context: ToolExecutionContext = {},
): Promise<unknown> {
  const definition = (await listBuiltinTools()).find((tool) => tool.id === id);
  if (!definition || !definition.enabled) {
    throw new Error(`Tool "${id}" is disabled or unavailable.`);
  }

  switch (id) {
    case "calculator": {
      const args = calculatorInputSchema.parse(rawArguments);
      return { result: safeCalculate(args.expression) };
    }
    case "format_json": {
      const args = formatJsonInputSchema.parse(rawArguments);
      return { json: JSON.stringify(JSON.parse(args.json), null, 2) };
    }
    case "text_statistics": {
      const args = textStatisticsInputSchema.parse(rawArguments);
      const words = args.text.trim() ? args.text.trim().split(/\s+/).length : 0;
      return {
        characters: args.text.length,
        words,
        lines: args.text ? args.text.split(/\r?\n/).length : 0,
      };
    }
    case "get_current_datetime": {
      emptyInputSchema.parse(rawArguments);
      return {
        iso: new Date().toISOString(),
        local: new Date().toString(),
        timezoneOffsetMinutes: new Date().getTimezoneOffset(),
      };
    }
    case "read_file": {
      const args = readFileInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      return { path: args.path, content: await readWorkspaceFile(args.path) };
    }
    case "write_file": {
      const args = writeFileInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      await writeWorkspaceFile(args.path, args.content);
      return { path: args.path, saved: true };
    }
    case "list_directory": {
      const args = listDirectoryInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      return { entries: await listWorkspaceDirectory(args.path) };
    }
    case "search_workspace": {
      const args = searchWorkspaceInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      return { matches: await searchWorkspace(args.query, args.path, args.maxResults) };
    }
    case "list_memories": {
      listMemoryInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Memory tools require the installed desktop application.");
      const { memoryService } = await import("@/features/memory/services/memoryService");
      return { memories: await memoryService.list() };
    }
    case "read_memory": {
      const args = readMemoryInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Memory tools require the installed desktop application.");
      const { memoryService } = await import("@/features/memory/services/memoryService");
      return await memoryService.get(args.path);
    }
    case "search_memories": {
      const args = searchMemoriesInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Memory tools require the installed desktop application.");
      const { memoryService } = await import("@/features/memory/services/memoryService");
      const documents = await memoryService.list();
      const matches = documents
        .flatMap((document) => document.content.split(/\r?\n/).map((line, index) => ({
          path: document.path,
          title: document.title,
          line: index + 1,
          text: line.trim(),
        })))
        .filter((entry) => entry.text.toLowerCase().includes(args.query.toLowerCase()))
        .slice(0, args.maxResults);
      return { matches };
    }
    case "create_memory": {
      const args = createMemoryInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Memory tools require the installed desktop application.");
      const { memoryService } = await import("@/features/memory/services/memoryService");
      return await memoryService.create(args.title, args.content);
    }
    case "update_memory": {
      const args = updateMemoryInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Memory tools require the installed desktop application.");
      const { memoryService } = await import("@/features/memory/services/memoryService");
      return await memoryService.update(args.path, args.content);
    }
    case "delete_memory": {
      const args = deleteMemoryInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Memory tools require the installed desktop application.");
      const { memoryService } = await import("@/features/memory/services/memoryService");
      await memoryService.delete(args.path);
      return { deleted: true, path: args.path };
    }
    case "list_agents": {
      emptyInputSchema.parse(rawArguments);
      const { listAgents } = await import("@/features/agents/services/agentService");
      const agents = await listAgents();
      return {
        agents: agents
          .filter((agent) => agent.enabled !== false)
          .map(({ id, name, description }) => ({ id, name, description })),
      };
    }
    case "run_agent": {
      if (context.allowAgentDelegation === false) {
        throw new Error("Nested agent delegation is disabled.");
      }
      const args = runAgentInputSchema.parse(rawArguments);
      const { runAgent } = await import("@/features/agents/services/agentRuntime");
      const result = await runAgent({
        agentId: args.agentId,
        prompt: args.prompt,
        allowAgentDelegation: false,
      });
      return { agentId: result.agentId, response: result.message.content };
    }
    default:
      throw new Error(`Tool "${id}" has no desktop executor.`);
  }
}

export async function executeEnabledToolCall(
  id: string,
  rawArguments: string,
  options: { allowlist?: string[]; allowAgentDelegation?: boolean } = {},
): Promise<string> {
  if (options.allowlist && !options.allowlist.includes(id)) {
    throw new Error(`Tool "${id}" is not allowed for this agent.`);
  }

  try {
    JSON.parse(rawArguments || "{}");
  } catch {
    throw new Error(`Tool "${id}" arguments were not valid JSON.`);
  }

  if (toolCatalog.some((tool) => tool.id === id)) {
    const result = await executeBuiltinTool(id, JSON.parse(rawArguments || "{}"), {
      allowAgentDelegation: options.allowAgentDelegation,
    });
    return JSON.stringify(result);
  }

  const { executeConnectorTool } = await import("@/features/catalog/services/connectorRuntime");
  return executeConnectorTool(id, rawArguments);
}
