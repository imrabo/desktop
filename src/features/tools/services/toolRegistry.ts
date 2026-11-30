import { isTauri } from "@tauri-apps/api/core";
import { z } from "zod";

import { listWorkspaceDirectory, readWorkspaceFile, writeWorkspaceFile } from "@/core/storage/tauri-filesystem";
import { readJson, writeJson } from "@/core/storage/json-store";
import {
  calculatorInputSchema,
  readFileInputSchema,
  writeFileInputSchema,
  listDirectoryInputSchema,
  searchWorkspaceInputSchema,
  runAgentInputSchema,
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
      const args = z.object({ json: z.string().min(1).max(100_000) }).strict().parse(rawArguments);
      return { json: JSON.stringify(JSON.parse(args.json), null, 2) };
    }
    case "text_statistics": {
      const args = z.object({ text: z.string().max(100_000) }).strict().parse(rawArguments);
      const words = args.text.trim() ? args.text.trim().split(/\s+/).length : 0;
      return {
        characters: args.text.length,
        words,
        lines: args.text ? args.text.split(/\r?\n/).length : 0,
      };
    }
    case "get_current_datetime": {
      const args = z.object({}).strict().parse(rawArguments);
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
    case "list_agents": {
      z.object({}).strict().parse(rawArguments);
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
