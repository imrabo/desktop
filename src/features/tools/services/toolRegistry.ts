import { isTauri } from "@tauri-apps/api/core";

import { listWorkspaceDirectory, readWorkspaceFile, writeWorkspaceFile, deleteWorkspaceFile, createWorkspaceDirectory, deleteWorkspaceDirectory, copyWorkspaceFile, moveWorkspaceFile, getWorkspaceFileMetadata, initializeWorkspace } from "@/core/storage/tauri-filesystem";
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
import type { BuiltinToolSettings, ToolExecutionContext, ToolConnectorDefinition } from "../types/tool.types";

const SETTINGS_KEY = "tool-connector-settings";
const LEGACY_SETTINGS_KEY = "builtin-tool-settings";

const coreConnectorTools: Omit<ToolConnectorDefinition, "enabled" | "connectorId" | "executorId" | "connectorToolName">[] = [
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
    description: "Read a UTF-8 file inside the ImRabo-managed workspace or an explicitly authorized project folder. Accept workspace-relative paths or absolute paths within authorized roots.",
    category: "Workspace",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { path: { type: "string", description: "Workspace-relative path, or an absolute path inside an authorized project folder." } }, required: ["path"], additionalProperties: false },
  },
  {
    id: "write_file",
    name: "Write workspace file",
    description: "Create or update a UTF-8 file inside the managed workspace or an explicitly authorized project folder.",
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
    description: "List files and folders in the managed workspace or an explicitly authorized project directory.",
    category: "Workspace",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { path: { type: "string", description: "Workspace-relative or authorized absolute directory. Empty string means the managed workspace root." } }, additionalProperties: false },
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
  {
    id: "date_difference",
    name: "Date difference",
    description: "Calculate the number of days between two ISO dates.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { startDate: { type: "string" }, endDate: { type: "string" } }, required: ["startDate", "endDate"], additionalProperties: false },
  },
  {
    id: "text_diff",
    name: "Text diff",
    description: "Compare two text values and return added and removed lines.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { before: { type: "string" }, after: { type: "string" } }, required: ["before", "after"], additionalProperties: false },
  },
  {
    id: "regex_test",
    name: "Regex tester",
    description: "Test a bounded regular expression against text and return matches.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: false,
    parameters: { type: "object", properties: { pattern: { type: "string" }, text: { type: "string" }, flags: { type: "string" } }, required: ["pattern", "text"], additionalProperties: false },
  },
  {
    id: "generate_uuid",
    name: "UUID generator",
    description: "Generate a random UUID.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    id: "hash_text",
    name: "Text hash",
    description: "Calculate a SHA-256 hash of text.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: false,
    parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false },
  },
  {
    id: "base64_encode",
    name: "Base64 encode",
    description: "Encode UTF-8 text as Base64.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: false,
    parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false },
  },
  {
    id: "base64_decode",
    name: "Base64 decode",
    description: "Decode Base64 text as UTF-8.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: false,
    parameters: { type: "object", properties: { value: { type: "string" } }, required: ["value"], additionalProperties: false },
  },
  {
    id: "url_encode",
    name: "URL encode",
    description: "Percent-encode a string for use in a URL component.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: false,
    parameters: { type: "object", properties: { value: { type: "string" } }, required: ["value"], additionalProperties: false },
  },
  {
    id: "url_decode",
    name: "URL decode",
    description: "Decode a URL component.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: false,
    parameters: { type: "object", properties: { value: { type: "string" } }, required: ["value"], additionalProperties: false },
  },
  {
    id: "edit_file",
    name: "Edit workspace file",
    description: "Replace an exact text fragment in a workspace file.",
    category: "Workspace",
    permission: "Workspace write",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { path: { type: "string" }, find: { type: "string" }, replace: { type: "string" }, replaceAll: { type: "boolean" } }, required: ["path", "find", "replace"], additionalProperties: false },
  },
  {
    id: "delete_file",
    name: "Delete workspace file",
    description: "Delete a file from the managed workspace or an authorized project folder.",
    category: "Workspace",
    permission: "Workspace delete",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
  },
  {
    id: "create_directory",
    name: "Create workspace directory",
    description: "Create a directory inside the managed workspace or an authorized project folder.",
    category: "Workspace",
    permission: "Workspace write",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
  },
  {
    id: "delete_directory",
    name: "Delete empty workspace directory",
    description: "Delete an empty directory inside the managed workspace or an authorized project folder. Non-empty directories are not recursively deleted.",
    category: "Workspace",
    permission: "Workspace delete",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
  },
  {
    id: "copy_file",
    name: "Copy workspace file",
    description: "Copy a workspace file without overwriting an existing destination.",
    category: "Workspace",
    permission: "Workspace write",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { sourcePath: { type: "string" }, destinationPath: { type: "string" } }, required: ["sourcePath", "destinationPath"], additionalProperties: false },
  },
  {
    id: "move_file",
    name: "Move workspace file",
    description: "Move a workspace file without overwriting an existing destination.",
    category: "Workspace",
    permission: "Workspace write",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { sourcePath: { type: "string" }, destinationPath: { type: "string" } }, required: ["sourcePath", "destinationPath"], additionalProperties: false },
  },
  {
    id: "rename_file",
    name: "Rename workspace file",
    description: "Rename a workspace file without overwriting an existing destination.",
    category: "Workspace",
    permission: "Workspace write",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { path: { type: "string" }, newPath: { type: "string" } }, required: ["path", "newPath"], additionalProperties: false },
  },
  {
    id: "file_metadata",
    name: "Workspace file metadata",
    description: "Read size, type, and modification timestamp for a workspace path.",
    category: "Workspace",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
  },
  {
    id: "search_files",
    name: "Search workspace filenames",
    description: "Search file and directory names inside the managed workspace or an authorized project folder.",
    category: "Workspace",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { query: { type: "string" }, path: { type: "string" }, maxResults: { type: "integer", minimum: 1, maximum: 100 } }, required: ["query"], additionalProperties: false },
  },
  {
    id: "code_search",
    name: "Search source code",
    description: "Search supported source and configuration files in the managed workspace or an explicitly authorized project folder.",
    category: "Coding",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { query: { type: "string" }, path: { type: "string" }, maxResults: { type: "integer", minimum: 1, maximum: 50 } }, required: ["query"], additionalProperties: false },
  },
  {
    id: "code_read_file",
    name: "Read source file",
    description: "Read a UTF-8 source file from the managed workspace or an authorized project folder.",
    category: "Coding",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
  },
  {
    id: "code_write_file",
    name: "Write source file",
    description: "Create or update a UTF-8 source file in the managed workspace or an explicitly authorized project folder.",
    category: "Coding",
    permission: "Workspace write",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"], additionalProperties: false },
  },
  {
    id: "get_system_info",
    name: "System information",
    description: "Get desktop runtime, platform, architecture hints, display, and browser environment information.",
    category: "System",
    permission: "System read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    id: "get_network_status",
    name: "Network status",
    description: "Get the desktop network online status and browser connection hints.",
    category: "System",
    permission: "System read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    id: "show_notification",
    name: "Show desktop notification",
    description: "Display a desktop notification when notification permission is already granted.",
    category: "System",
    permission: "Notification permission",
    available: isTauri(),
    availabilityReason: "Requires notification support and permission granted by the user.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { title: { type: "string" }, body: { type: "string" } }, required: ["title"], additionalProperties: false },
  },
  {
    id: "clipboard_read",
    name: "Read clipboard",
    description: "Read clipboard text when the operating system and user permissions allow it.",
    category: "System",
    permission: "Clipboard read",
    available: isTauri(),
    availabilityReason: "Requires desktop clipboard API support and user permission.",
    defaultEnabled: false,
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    id: "clipboard_write",
    name: "Write clipboard",
    description: "Write text to the system clipboard.",
    category: "System",
    permission: "Clipboard write",
    available: isTauri(),
    availabilityReason: "Requires desktop clipboard API support.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false },
  },
  {
    id: "open_url",
    name: "Open HTTPS URL",
    description: "Open a public HTTPS URL in the default browser.",
    category: "System",
    permission: "External navigation",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { url: { type: "string", format: "uri" } }, required: ["url"], additionalProperties: false },
  },
  {
    id: "http_request",
    name: "HTTPS request",
    description: "Make a bounded HTTPS request to a public host. Connector integrations are preferred for authenticated APIs.",
    category: "Network",
    permission: "Network access",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application; CORS and host policy still apply.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { url: { type: "string" }, method: { type: "string", enum: ["GET", "POST", "PUT", "PATCH", "DELETE"] }, body: { type: "string" } }, required: ["url"], additionalProperties: false },
  },
  {
    id: "webhook_trigger",
    name: "Trigger HTTPS webhook",
    description: "Send a JSON payload to a public HTTPS webhook endpoint.",
    category: "Network",
    permission: "Webhook execution",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application; webhook credentials should be stored in a connector.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { url: { type: "string" }, payload: { type: "object" } }, required: ["url", "payload"], additionalProperties: false },
  },
  {
    id: "search_knowledge",
    name: "Search workspace knowledge",
    description: "Search text files and documentation in the managed workspace or an explicitly authorized project folder.",
    category: "Knowledge",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { query: { type: "string" }, path: { type: "string" }, maxResults: { type: "integer", minimum: 1, maximum: 50 } }, required: ["query"], additionalProperties: false },
  },
  {
    id: "advanced_calculator",
    name: "Advanced calculator",
    description: "Evaluate scientific expressions with trigonometric, logarithmic, exponential, and rounding functions.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { expression: { type: "string" } }, required: ["expression"], additionalProperties: false },
  },
  {
    id: "get_agent_details",
    name: "Get agent details",
    description: "Retrieve the configuration summary for a configured ImRabo agent.",
    category: "Agents",
    permission: "Agent discovery",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { agentId: { type: "string" } }, required: ["agentId"], additionalProperties: false },
  },

  {
    id: "unit_converter",
    name: "Unit converter",
    description: "Convert common length, mass, volume, speed, and temperature units.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { value: { type: "number" }, from: { type: "string" }, to: { type: "string" } }, required: ["value", "from", "to"], additionalProperties: false },
  },
  {
    id: "timezone_converter",
    name: "Time zone converter",
    description: "Format a date/time instant in a requested IANA time zone.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { dateTime: { type: "string" }, timeZone: { type: "string" } }, required: ["dateTime", "timeZone"], additionalProperties: false },
  },
  {
    id: "parse_csv",
    name: "CSV parser",
    description: "Parse CSV text, including quoted fields and escaped quotes.",
    category: "Productivity",
    permission: "No additional permission",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { csv: { type: "string" }, delimiter: { type: "string" }, hasHeader: { type: "boolean" } }, required: ["csv"], additionalProperties: false },
  },
  {
    id: "get_workspace_info",
    name: "Workspace information",
    description: "Return the exact managed workspace and memory directory paths. External project folders must be explicitly authorized in Tools before file access.",
    category: "Workspace",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    id: "file_preview",
    name: "Preview workspace file",
    description: "Read a bounded preview of a UTF-8 file in the managed workspace or an explicitly authorized project folder.",
    category: "Workspace",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: true,
    parameters: { type: "object", properties: { path: { type: "string" }, maxChars: { type: "integer", minimum: 1, maximum: 20000 } }, required: ["path"], additionalProperties: false },
  },
  {
    id: "file_checksum",
    name: "Workspace file checksum",
    description: "Calculate a SHA-256 checksum for a UTF-8 workspace file.",
    category: "Workspace",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
  },
  {
    id: "find_duplicate_files",
    name: "Find duplicate workspace files",
    description: "Find identical UTF-8 files in the managed workspace or an explicitly authorized project folder using SHA-256 checksums.",
    category: "Workspace",
    permission: "Workspace read",
    available: isTauri(),
    availabilityReason: "Available in the installed desktop application.",
    defaultEnabled: false,
    parameters: { type: "object", properties: { maxFiles: { type: "integer", minimum: 1, maximum: 1000 } }, additionalProperties: false },
  },

  {
    id: "delegate_task",
    name: "Delegate agent task",
    description: "Start an asynchronous task on a configured sub-agent and return its job ID.",
    category: "Agents",
    permission: "Agent execution",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { agentId: { type: "string" }, prompt: { type: "string" } }, required: ["agentId", "prompt"], additionalProperties: false },
  },
  {
    id: "agent_status",
    name: "Agent job status",
    description: "Get the current status and result summary of a delegated agent job.",
    category: "Agents",
    permission: "Agent discovery",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { jobId: { type: "string" } }, required: ["jobId"], additionalProperties: false },
  },
  {
    id: "cancel_agent",
    name: "Cancel agent job",
    description: "Cancel a running delegated agent job.",
    category: "Agents",
    permission: "Agent execution",
    available: true,
    defaultEnabled: false,
    parameters: { type: "object", properties: { jobId: { type: "string" } }, required: ["jobId"], additionalProperties: false },
  },
  {
    id: "agent_history",
    name: "Agent job history",
    description: "List recent delegated agent jobs, optionally filtered by agent ID.",
    category: "Agents",
    permission: "Agent discovery",
    available: true,
    defaultEnabled: true,
    parameters: { type: "object", properties: { agentId: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 100 } }, additionalProperties: false },
  },
];

type JsonSchema = Record<string, unknown>;

async function enabledSettings(): Promise<BuiltinToolSettings> {
  const current = await readJson<BuiltinToolSettings | null>(SETTINGS_KEY, null);
  if (current?.enabledById) return current;
  const legacy = await readJson<BuiltinToolSettings>(LEGACY_SETTINGS_KEY, { enabledById: {} });
  await writeJson<BuiltinToolSettings>(SETTINGS_KEY, legacy);
  return legacy;
}

export async function listCoreConnectorTools(): Promise<ToolConnectorDefinition[]> {
  const settings = await enabledSettings();
  return coreConnectorTools.map((tool) => ({
    ...tool,
    outputSchema: tool.outputSchema ?? { type: "object", description: "Structured JSON result returned by this tool." },
    enabled: tool.available && (settings.enabledById[tool.id] ?? tool.defaultEnabled),
    connectorId: "imrabo-core",
    executorId: "native-tools",
    connectorToolName: tool.id,
  }));
}

export async function setCoreConnectorToolEnabled(id: string, enabled: boolean): Promise<ToolConnectorDefinition> {
  const tool = coreConnectorTools.find((item) => item.id === id);
  if (!tool) throw new Error(`Unknown built-in tool: ${id}`);
  if (!tool.available && enabled) throw new Error(tool.availabilityReason ?? "This tool is unavailable.");

  const settings = await enabledSettings();
  await writeJson<BuiltinToolSettings>(SETTINGS_KEY, {
    enabledById: { ...settings.enabledById, [id]: enabled },
  });

  const updated = await listCoreConnectorTools();
  return updated.find((item) => item.id === id)!;
}

/** @deprecated Use listCoreConnectorTools. */
export const listBuiltinTools = listCoreConnectorTools;
/** @deprecated Use setCoreConnectorToolEnabled. */
export const setBuiltinToolEnabled = setCoreConnectorToolEnabled;

function connectorToolCategory(category: string): ToolConnectorDefinition["category"] {
  const normalized = category.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
  if (normalized.includes("browser")) return "Browser";
  if (normalized.includes("web") || normalized.includes("search")) return "Web";
  if (normalized.includes("coding") || normalized.includes("development") || normalized.includes("developer") || normalized.includes("git") || normalized.includes("devops")) return "Coding";
  if (normalized.includes("system") || normalized.includes("desktop") || normalized.includes("operating system")) return "System";
  if (normalized.includes("memory") || normalized.includes("knowledge") || normalized.includes("document")) return "Knowledge";
  if (normalized.includes("api") || normalized.includes("network") || normalized.includes("webhook")) return "Network";
  if (normalized.includes("agent")) return "Agents";
  return "Connectors";
}

export async function listAllTools(): Promise<ToolConnectorDefinition[]> {
  const [builtins, connectors] = await Promise.all([
    listCoreConnectorTools(),
    import("@/features/catalog/services/connectorRuntime").then((module) => module.listInstalledConnectors()),
  ]);

  const connectorTools: ToolConnectorDefinition[] = connectors.flatMap((connector) =>
    connector.runtimeTools.map((tool) => ({
      id: `${connector.id}__${tool.name}`,
      name: `${connector.name}: ${tool.name}`,
      description: tool.description || `Use ${tool.name} from ${connector.name}.`,
      category: connectorToolCategory(connector.category),
      permission: `Connector: ${connector.name}`,
      available: connector.connected,
      availabilityReason: connector.connected ? undefined : "Connect this connector from the Connectors page first.",
      defaultEnabled: false,
      enabled: connector.connected && connector.enabled && connector.enabledToolNames.includes(tool.name),
      parameters: tool.inputSchema,
      outputSchema: { type: "object", description: "Connector-defined structured result." },
      executorId: "installed-connector",
      connectorId: connector.id,
      connectorToolName: tool.name,
    })),
  );

  return [...builtins, ...connectorTools];
}

type ToolConnectorController = (tool: ToolConnectorDefinition, enabled: boolean) => Promise<void>;
const toolConnectorControllers = new Map<string, ToolConnectorController>();

export function registerToolConnectorController(executorId: string, controller: ToolConnectorController): () => void {
  if (!/^[a-zA-Z0-9._:-]{1,128}$/.test(executorId)) throw new Error("Tool connector executor ID is invalid.");
  toolConnectorControllers.set(executorId, controller);
  return () => { if (toolConnectorControllers.get(executorId) === controller) toolConnectorControllers.delete(executorId); };
}

export async function setToolEnabled(id: string, enabled: boolean): Promise<ToolConnectorDefinition> {
  const current = (await listAllTools()).find((tool) => tool.id === id);
  if (!current) throw new Error(`Unknown tool connector function: ${id}`);
  if (enabled && !current.available) throw new Error(current.availabilityReason ?? "This tool is unavailable.");
  const controller = toolConnectorControllers.get(current.executorId);
  if (!controller) throw new Error(`No enablement controller is registered for "${current.executorId}".`);
  await controller(current, enabled);
  const updated = (await listAllTools()).find((tool) => tool.id === id);
  if (!updated) throw new Error("Tool connector function disappeared after updating its state.");
  return updated;
}


export async function getEnabledToolDefinitions(
  allowlist?: string[],
  options: { allowAgentDelegation?: boolean } = {},
) {
  return (await listAllTools())
    .filter((tool) => tool.available && tool.enabled &&
      (!allowlist || allowlist.includes(tool.id)) &&
      (options.allowAgentDelegation !== false || !["run_agent", "list_agents"].includes(tool.id)))
    .map((tool) => ({
      type: "function" as const,
      function: { name: tool.id, description: tool.description, parameters: tool.parameters as JsonSchema },
    }));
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
    if (depth > 6 || found.length >= maxResults) return;

    const entries = await listWorkspaceDirectory(directory);
    for (const entry of entries) {
      if (found.length >= maxResults) break;

      if (entry.is_directory) {
        if (!entry.name.startsWith(".") && entry.name !== "node_modules") {
          await visit(entry.path, depth + 1);
        }
      } else if (/\.(txt|md|json|ts|tsx|js|jsx|css|html|yaml|yml|toml|py|rs|go|java|c|h|cpp|hpp|sql|xml|csv)$/i.test(entry.name)) {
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



function safeScientificCalculate(source: string): number {
  if (source.length > 300) throw new Error("Expression exceeds the 300 character limit.");
  const tokens = source.match(/\s*(?:\d+(?:\.\d*)?|\.\d+|[A-Za-z][A-Za-z0-9]*|[()+\-*/%^])\s*/g);
  if (!tokens || tokens.join("").replace(/\s/g, "") !== source.replace(/\s/g, "")) {
    throw new Error("Expression contains unsupported characters.");
  }
  const values = tokens.map((token) => token.trim()).filter(Boolean);
  const functions: Record<string, (value: number) => number> = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sqrt: Math.sqrt, abs: Math.abs, log: Math.log, ln: Math.log, log10: Math.log10, exp: Math.exp,
    floor: Math.floor, ceil: Math.ceil, round: Math.round, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  };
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
    if (token && /^\d+(?:\.\d*)?$|^\.\d+$/.test(token)) return Number(token);
    if (token === "pi") return Math.PI;
    if (token === "e") return Math.E;
    if (token && functions[token]) {
      if (values[index++] !== "(") throw new Error(`Function ${token} requires parentheses.`);
      const argument = expression();
      if (values[index++] !== ")") throw new Error("Missing closing parenthesis after function argument.");
      return functions[token](argument);
    }
    throw new Error("Invalid scientific expression.");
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
      if ((operator === "/" || operator === "%") && right === 0) throw new Error("Division by zero.");
      value = operator === "*" ? value * right : operator === "/" ? value / right : value % right;
    }
    return value;
  };
  const result = expression();
  if (index !== values.length || !Number.isFinite(result)) throw new Error("Invalid or non-finite result.");
  return Number(result.toPrecision(12));
}


function convertUnit(value: number, from: string, to: string): number {
  const f = from.trim().toLowerCase(), t = to.trim().toLowerCase();
  const temperature: Record<string, (v: number) => number> = {
    c: (v) => v, celsius: (v) => v,
    f: (v) => (v - 32) * 5 / 9, fahrenheit: (v) => (v - 32) * 5 / 9,
    k: (v) => v - 273.15, kelvin: (v) => v - 273.15,
  };
  if (temperature[f] || temperature[t]) {
    if (!temperature[f] || !temperature[t]) throw new Error("Temperature units must be converted to temperature units.");
    const c = temperature[f](value);
    return Number((["f", "fahrenheit"].includes(t) ? c * 9 / 5 + 32 : ["k", "kelvin"].includes(t) ? c + 273.15 : c).toPrecision(12));
  }
  const units: Record<string, { group: string; factor: number }> = {
    m:{group:"length",factor:1}, meter:{group:"length",factor:1}, km:{group:"length",factor:1000}, cm:{group:"length",factor:.01}, mm:{group:"length",factor:.001}, mi:{group:"length",factor:1609.344}, ft:{group:"length",factor:.3048}, inch:{group:"length",factor:.0254},
    kg:{group:"mass",factor:1}, g:{group:"mass",factor:.001}, mg:{group:"mass",factor:.000001}, lb:{group:"mass",factor:.45359237}, oz:{group:"mass",factor:.028349523125},
    l:{group:"volume",factor:1}, ml:{group:"volume",factor:.001}, gal:{group:"volume",factor:3.785411784},
    "m/s":{group:"speed",factor:1}, "km/h":{group:"speed",factor:1/3.6}, mph:{group:"speed",factor:.44704},
  };
  const a = units[f], b = units[t];
  if (!a || !b) throw new Error("Unsupported unit.");
  if (a.group !== b.group) throw new Error("Units must belong to the same measurement group.");
  return Number((value * a.factor / b.factor).toPrecision(12));
}

function parseCsvText(csv: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < csv.length; i += 1) {
    const char = csv[i];
    if (quoted) {
      if (char === '"' && csv[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === delimiter) { row.push(field); field = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && csv[i + 1] === "\n") i += 1;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += char;
  }
  if (quoted) throw new Error("CSV contains an unterminated quoted field.");
  if (field.length || row.length || (csv.length && !/[\r\n]$/.test(csv))) { row.push(field); rows.push(row); }
  return rows;
}

async function findDuplicateWorkspaceFiles(maxFiles: number) {
  const files: string[] = [];
  const visit = async (directory: string, depth: number): Promise<void> => {
    if (depth > 6 || files.length >= maxFiles) return;
    for (const entry of await listWorkspaceDirectory(directory)) {
      if (files.length >= maxFiles) break;
      if (entry.is_directory) {
        if (!entry.name.startsWith(".") && entry.name !== "node_modules") await visit(entry.path, depth + 1);
      } else files.push(entry.path);
    }
  };
  await visit("", 0);
  const hashes = new Map<string, string[]>();
  for (const path of files) {
    try {
      const content = await readWorkspaceFile(path);
      if (content.length > 2_000_000) continue;
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
      const hash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
      hashes.set(hash, [...(hashes.get(hash) ?? []), path]);
    } catch { /* Ignore binary or unreadable files. */ }
  }
  return [...hashes.entries()].filter(([, paths]) => paths.length > 1).map(([sha256, paths]) => ({ sha256, paths }));
}

async function searchWorkspaceFilesByName(query: string, startPath: string, maxResults: number) {
  const found: Array<{ path: string; name: string; isDirectory: boolean }> = [];
  const visit = async (directory: string, depth: number): Promise<void> => {
    if (depth > 6 || found.length >= maxResults) return;
    for (const entry of await listWorkspaceDirectory(directory)) {
      if (found.length >= maxResults) break;
      if (entry.name.toLowerCase().includes(query.toLowerCase())) {
        found.push({ path: entry.path, name: entry.name, isDirectory: entry.is_directory });
      }
      if (entry.is_directory && !entry.name.startsWith(".") && entry.name !== "node_modules") {
        await visit(entry.path, depth + 1);
      }
    }
  };
  await visit(startPath, 0);
  return found;
}

function validatePublicHttpsUrl(raw: string): URL {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("A valid absolute HTTPS URL is required."); }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const octets = host.split(".").map(Number);
  const privateIpv4 = octets.length === 4 && octets.every((part) => Number.isInteger(part) && part >= 0 && part <= 255) && (
    octets[0] === 0 || octets[0] === 10 || octets[0] === 127 ||
    (octets[0] === 169 && octets[1] === 254) ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
    (octets[0] === 192 && octets[1] === 168) ||
    (octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127)
  );
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password ||
      host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:") ||
      host.includes(":") || privateIpv4) {
    throw new Error("Only public HTTPS URLs without embedded credentials are allowed.");
  }
  return url;
}

async function makeHttpsRequest(urlValue: string, method: string, body?: string) {
  const url = validatePublicHttpsUrl(urlValue);
  const response = await fetch(url.toString(), {
    method,
    redirect: "error",
    headers: body === undefined ? { Accept: "application/json, text/plain, */*" } : { Accept: "application/json, text/plain, */*", "Content-Type": "application/json" },
    ...(body === undefined || method === "GET" || method === "DELETE" ? {} : { body }),
    signal: AbortSignal.timeout(15_000),
  });
  const responseText = (await response.text()).slice(0, 20_000);
  return { status: response.status, ok: response.ok, contentType: response.headers.get("content-type"), body: responseText };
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


    case "unit_converter": {
      const args = rawArguments as { value?: unknown; from?: unknown; to?: unknown };
      if (typeof args.value !== "number" || !Number.isFinite(args.value) || typeof args.from !== "string" || typeof args.to !== "string") throw new Error("A finite value and from/to units are required.");
      return { value: convertUnit(args.value, args.from, args.to), from: args.from, to: args.to };
    }
    case "timezone_converter": {
      const args = rawArguments as { dateTime?: unknown; timeZone?: unknown };
      if (typeof args.dateTime !== "string" || typeof args.timeZone !== "string") throw new Error("dateTime and timeZone are required.");
      const date = new Date(args.dateTime);
      if (!Number.isFinite(date.getTime())) throw new Error("dateTime must be a valid date or ISO timestamp.");
      try {
        const formatted = new Intl.DateTimeFormat("en-US", { timeZone: args.timeZone, dateStyle: "full", timeStyle: "long" }).format(date);
        return { iso: date.toISOString(), timeZone: args.timeZone, formatted };
      } catch { throw new Error("timeZone must be a supported IANA time zone."); }
    }
    case "parse_csv": {
      const args = rawArguments as { csv?: unknown; delimiter?: unknown; hasHeader?: unknown };
      if (typeof args.csv !== "string" || args.csv.length > 1_000_000) throw new Error("csv is required and must be at most 1,000,000 characters.");
      const delimiter = args.delimiter === undefined ? "," : args.delimiter;
      if (typeof delimiter !== "string" || delimiter.length !== 1 || delimiter === '"' || delimiter === "\r" || delimiter === "\n") throw new Error("delimiter must be one non-quote character.");
      const rows = parseCsvText(args.csv, delimiter);
      const hasHeader = args.hasHeader !== false;
      const header = hasHeader ? (rows.shift() ?? []) : undefined;
      return { header, rows, rowCount: rows.length };
    }
    case "get_workspace_info": {
      emptyInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Workspace information requires the installed desktop application.");
      const info = await initializeWorkspace();
      if (!info) throw new Error("Workspace could not be initialized.");
      return info;
    }
    case "file_preview": {
      const args = rawArguments as { path?: unknown; maxChars?: unknown };
      if (typeof args.path !== "string" || !args.path) throw new Error("path is required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      const content = await readWorkspaceFile(args.path);
      const maxChars = typeof args.maxChars === "number" ? Math.min(20_000, Math.max(1, Math.floor(args.maxChars))) : 4_000;
      return { path: args.path, preview: content.slice(0, maxChars), truncated: content.length > maxChars, totalCharacters: content.length };
    }
    case "file_checksum": {
      const args = rawArguments as { path?: unknown };
      if (typeof args.path !== "string" || !args.path) throw new Error("path is required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      const content = await readWorkspaceFile(args.path);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
      return { path: args.path, algorithm: "SHA-256", checksum: [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("") };
    }
    case "find_duplicate_files": {
      const args = rawArguments as { maxFiles?: unknown };
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      const maxFiles = typeof args.maxFiles === "number" ? Math.min(1000, Math.max(1, Math.floor(args.maxFiles))) : 250;
      return { duplicates: await findDuplicateWorkspaceFiles(maxFiles), maxFilesScanned: maxFiles };
    }

    case "delegate_task": {
      if (context.allowAgentDelegation === false) throw new Error("Nested agent delegation is disabled.");
      const args = runAgentInputSchema.parse(rawArguments);
      const { delegateAgentTask } = await import("@/features/agents/services/agentJobService");
      return await delegateAgentTask({ agentId: args.agentId, prompt: args.prompt });
    }
    case "agent_status": {
      const args = rawArguments as { jobId?: unknown };
      if (typeof args.jobId !== "string" || !args.jobId) throw new Error("jobId is required.");
      const { getAgentJobStatus } = await import("@/features/agents/services/agentJobService");
      return await getAgentJobStatus(args.jobId);
    }
    case "cancel_agent": {
      const args = rawArguments as { jobId?: unknown };
      if (typeof args.jobId !== "string" || !args.jobId) throw new Error("jobId is required.");
      const { cancelAgentJob } = await import("@/features/agents/services/agentJobService");
      return await cancelAgentJob(args.jobId);
    }
    case "agent_history": {
      const args = rawArguments as { agentId?: unknown; limit?: unknown };
      if (args.agentId !== undefined && typeof args.agentId !== "string") throw new Error("agentId must be a string.");
      if (args.limit !== undefined && (typeof args.limit !== "number" || !Number.isInteger(args.limit))) throw new Error("limit must be an integer.");
      const { listAgentJobHistory } = await import("@/features/agents/services/agentJobService");
      return { jobs: await listAgentJobHistory({ agentId: args.agentId as string | undefined, limit: args.limit as number | undefined }) };
    }
    case "advanced_calculator": {
      const args = calculatorInputSchema.parse(rawArguments);
      return { result: safeScientificCalculate(args.expression), angleUnit: "radians", constants: { pi: Math.PI, e: Math.E } };
    }
    case "get_agent_details": {
      const args = rawArguments as { agentId?: unknown };
      if (typeof args?.agentId !== "string" || !args.agentId) throw new Error("agentId is required.");
      const { getAgent } = await import("@/features/agents/services/agentService");
      const agent = await getAgent(args.agentId);
      if (!agent) throw new Error("Agent not found.");
      return { id: agent.id, name: agent.name, description: agent.description, enabled: agent.enabled, modelProfileId: agent.modelProfileId, maxToolRounds: agent.maxToolRounds, maxToolCalls: agent.maxToolCalls, maxDelegationDepth: agent.maxDelegationDepth };
    }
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

    case "date_difference": {
      const args = rawArguments as { startDate?: unknown; endDate?: unknown };
      if (typeof args?.startDate !== "string" || typeof args?.endDate !== "string") throw new Error("startDate and endDate are required.");
      const start = Date.parse(args.startDate), end = Date.parse(args.endDate);
      if (!Number.isFinite(start) || !Number.isFinite(end)) throw new Error("Dates must be valid ISO date strings.");
      return { days: Math.round((end - start) / 86_400_000), startDate: args.startDate, endDate: args.endDate };
    }
    case "text_diff": {
      const args = rawArguments as { before?: unknown; after?: unknown };
      if (typeof args?.before !== "string" || typeof args?.after !== "string") throw new Error("before and after text are required.");
      if (args.before.length > 100_000 || args.after.length > 100_000) throw new Error("Text diff input exceeds 100,000 characters.");
      const before = args.before.split(/\r?\n/), after = args.after.split(/\r?\n/);
      if (before.length > 2_000 || after.length > 2_000) throw new Error("Text diff is limited to 2,000 lines per input.");
      const rows = before.length + 1, columns = after.length + 1;
      const table = Array.from({ length: rows }, () => new Uint16Array(columns));
      for (let i = before.length - 1; i >= 0; i -= 1) {
        for (let j = after.length - 1; j >= 0; j -= 1) {
          table[i][j] = before[i] === after[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
        }
      }
      const added: string[] = [], removed: string[] = [];
      let i = 0, j = 0;
      while (i < before.length && j < after.length) {
        if (before[i] === after[j]) { i += 1; j += 1; }
        else if (table[i + 1][j] >= table[i][j + 1]) { removed.push(before[i]); i += 1; }
        else { added.push(after[j]); j += 1; }
      }
      removed.push(...before.slice(i));
      added.push(...after.slice(j));
      return { added, removed, beforeLines: before.length, afterLines: after.length };
    }
    case "regex_test": {
      const args = rawArguments as { pattern?: unknown; text?: unknown; flags?: unknown };
      if (typeof args?.pattern !== "string" || typeof args?.text !== "string") throw new Error("pattern and text are required.");
      if (args.pattern.length > 256 || args.text.length > 10_000) throw new Error("Regex pattern or input exceeds the safe size limit.");
      if (/\)[+*{]/.test(args.pattern) || /(?:[+*]|\{\d+(?:,\d*)?\})(?:[+*]|\{)/.test(args.pattern)) throw new Error("Nested or quantified groups are not permitted for safety.");
      const flags = typeof args.flags === "string" ? args.flags : "g";
      if (!/^[dgimsuvy]*$/.test(flags) || new Set(flags).size !== flags.length) throw new Error("Invalid regex flags.");
      const expression = new RegExp(args.pattern, flags);
      const matches = [...args.text.matchAll(new RegExp(expression.source, expression.flags.includes("g") ? expression.flags : expression.flags + "g"))].slice(0, 100).map((item) => ({ match: item[0], index: item.index }));
      return { matched: matches.length > 0, count: matches.length, matches };
    }
    case "generate_uuid": {
      emptyInputSchema.parse(rawArguments);
      return { uuid: crypto.randomUUID() };
    }
    case "hash_text": {
      const args = rawArguments as { text?: unknown };
      if (typeof args?.text !== "string" || args.text.length > 1_000_000) throw new Error("text is required and must be at most 1,000,000 characters.");
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(args.text));
      return { algorithm: "SHA-256", hash: [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("") };
    }
    case "base64_encode": {
      const args = rawArguments as { text?: unknown };
      if (typeof args?.text !== "string") throw new Error("text is required.");
      const bytes = new TextEncoder().encode(args.text);
      let binary = ""; bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
      return { value: btoa(binary) };
    }
    case "base64_decode": {
      const args = rawArguments as { value?: unknown };
      if (typeof args?.value !== "string" || args.value.length > 1_000_000) throw new Error("A Base64 value of at most 1,000,000 characters is required.");
      const binary = atob(args.value);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
    }
    case "url_encode": {
      const args = rawArguments as { value?: unknown };
      if (typeof args?.value !== "string") throw new Error("value is required.");
      return { value: encodeURIComponent(args.value) };
    }
    case "url_decode": {
      const args = rawArguments as { value?: unknown };
      if (typeof args?.value !== "string") throw new Error("value is required.");
      return { value: decodeURIComponent(args.value) };
    }
    case "edit_file": {
      const args = rawArguments as { path?: unknown; find?: unknown; replace?: unknown; replaceAll?: unknown };
      if (typeof args?.path !== "string" || typeof args.find !== "string" || !args.find || typeof args.replace !== "string") throw new Error("path, non-empty find, and replace are required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      const original = await readWorkspaceFile(args.path);
      if (!original.includes(args.find)) throw new Error("The requested text was not found; file was not changed.");
      const content = args.replaceAll === true ? original.split(args.find).join(args.replace) : original.replace(args.find, args.replace);
      await writeWorkspaceFile(args.path, content);
      return { path: args.path, saved: true, replacements: args.replaceAll === true ? original.split(args.find).length - 1 : 1 };
    }
    case "delete_file": {
      const args = rawArguments as { path?: unknown };
      if (typeof args?.path !== "string" || !args.path) throw new Error("path is required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      await deleteWorkspaceFile(args.path);
      return { deleted: true, path: args.path };
    }
    case "create_directory": {
      const args = rawArguments as { path?: unknown };
      if (typeof args?.path !== "string" || !args.path) throw new Error("path is required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      await createWorkspaceDirectory(args.path);
      return { created: true, path: args.path };
    }
    case "delete_directory": {
      const args = rawArguments as { path?: unknown };
      if (typeof args?.path !== "string" || !args.path) throw new Error("path is required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      await deleteWorkspaceDirectory(args.path);
      return { deleted: true, path: args.path };
    }
    case "copy_file": {
      const args = rawArguments as { sourcePath?: unknown; destinationPath?: unknown };
      if (typeof args?.sourcePath !== "string" || typeof args?.destinationPath !== "string") throw new Error("sourcePath and destinationPath are required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      return { bytesCopied: await copyWorkspaceFile(args.sourcePath, args.destinationPath), destinationPath: args.destinationPath };
    }
    case "move_file":
    case "rename_file": {
      const source = id === "rename_file"
        ? (rawArguments as { path?: unknown }).path
        : (rawArguments as { sourcePath?: unknown }).sourcePath;
      const destination = id === "rename_file"
        ? (rawArguments as { newPath?: unknown }).newPath
        : (rawArguments as { destinationPath?: unknown }).destinationPath;
      if (typeof source !== "string" || typeof destination !== "string") throw new Error("Source and destination paths are required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      await moveWorkspaceFile(source, destination);
      return { moved: true, sourcePath: source, destinationPath: destination };
    }
    case "file_metadata": {
      const args = rawArguments as { path?: unknown };
      if (typeof args?.path !== "string" || !args.path) throw new Error("path is required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      return await getWorkspaceFileMetadata(args.path);
    }
    case "search_files": {
      const args = rawArguments as { query?: unknown; path?: unknown; maxResults?: unknown };
      if (typeof args?.query !== "string" || !args.query) throw new Error("query is required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      const maxResults = typeof args.maxResults === "number" ? Math.min(100, Math.max(1, Math.floor(args.maxResults))) : 50;
      return { matches: await searchWorkspaceFilesByName(args.query, typeof args.path === "string" ? args.path : "", maxResults) };
    }
    case "code_search":
    case "search_knowledge": {
      const args = rawArguments as { query?: unknown; path?: unknown; maxResults?: unknown };
      if (typeof args?.query !== "string" || !args.query) throw new Error("query is required.");
      if (!isTauri()) throw new Error("Workspace search requires the installed desktop application.");
      const maxResults = typeof args.maxResults === "number" ? Math.min(50, Math.max(1, Math.floor(args.maxResults))) : 20;
      return { matches: await searchWorkspace(args.query, typeof args.path === "string" ? args.path : "", maxResults) };
    }
    case "code_read_file": {
      const args = rawArguments as { path?: unknown };
      if (typeof args?.path !== "string" || !args.path) throw new Error("path is required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      return { path: args.path, content: await readWorkspaceFile(args.path) };
    }
    case "code_write_file": {
      const args = rawArguments as { path?: unknown; content?: unknown };
      if (typeof args?.path !== "string" || typeof args.content !== "string") throw new Error("path and content are required.");
      if (!isTauri()) throw new Error("Workspace tools require the installed desktop application.");
      await writeWorkspaceFile(args.path, args.content);
      return { path: args.path, saved: true };
    }
    case "get_system_info": {
      emptyInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("System information requires the installed desktop application.");
      return { platform: navigator.platform, userAgent: navigator.userAgent, language: navigator.language, hardwareConcurrency: navigator.hardwareConcurrency ?? null, deviceMemoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null, screen: { width: screen.width, height: screen.height, colorDepth: screen.colorDepth }, online: navigator.onLine };
    }
    case "get_network_status": {
      emptyInputSchema.parse(rawArguments);
      if (!isTauri()) throw new Error("Network status requires the installed desktop application.");
      const connection = (navigator as Navigator & { connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean } }).connection;
      return { online: navigator.onLine, effectiveType: connection?.effectiveType ?? null, downlinkMbps: connection?.downlink ?? null, rttMs: connection?.rtt ?? null, saveData: connection?.saveData ?? null };
    }
    case "show_notification": {
      const args = rawArguments as { title?: unknown; body?: unknown };
      if (typeof args?.title !== "string" || !args.title) throw new Error("title is required.");
      if (!isTauri() || typeof Notification === "undefined") throw new Error("Desktop notifications are unavailable in this runtime.");
      if (Notification.permission !== "granted") throw new Error("Notification permission has not been granted. Enable notifications for ImRabo in operating-system settings.");
      new Notification(args.title, { body: typeof args.body === "string" ? args.body : "" });
      return { shown: true };
    }
    case "clipboard_read": {
      emptyInputSchema.parse(rawArguments);
      if (!isTauri() || !navigator.clipboard?.readText) throw new Error("Clipboard read is unavailable in this runtime.");
      return { text: await navigator.clipboard.readText() };
    }
    case "clipboard_write": {
      const args = rawArguments as { text?: unknown };
      if (typeof args?.text !== "string") throw new Error("text is required.");
      if (!isTauri() || !navigator.clipboard?.writeText) throw new Error("Clipboard write is unavailable in this runtime.");
      await navigator.clipboard.writeText(args.text);
      return { copied: true };
    }
    case "open_url": {
      const args = rawArguments as { url?: unknown };
      if (typeof args?.url !== "string") throw new Error("url is required.");
      const url = validatePublicHttpsUrl(args.url);
      window.open(url.toString(), "_blank", "noopener,noreferrer");
      return { openRequested: true, url: url.toString() };
    }
    case "http_request": {
      const args = rawArguments as { url?: unknown; method?: unknown; body?: unknown };
      if (typeof args?.url !== "string") throw new Error("url is required.");
      const method = typeof args.method === "string" ? args.method.toUpperCase() : "GET";
      if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) throw new Error("HTTP method is not permitted.");
      if (args.body !== undefined && typeof args.body !== "string") throw new Error("body must be a JSON string.");
      return await makeHttpsRequest(args.url, method, args.body as string | undefined);
    }
    case "webhook_trigger": {
      const args = rawArguments as { url?: unknown; payload?: unknown };
      if (typeof args?.url !== "string" || !args.payload || typeof args.payload !== "object" || Array.isArray(args.payload)) throw new Error("url and an object payload are required.");
      return await makeHttpsRequest(args.url, "POST", JSON.stringify(args.payload));
    }
    default:
      throw new Error(`Tool "${id}" has no desktop executor.`);
  }
}

type RegisteredToolExecutor = (tool: ToolConnectorDefinition, args: Record<string, unknown>, context: ToolExecutionContext) => Promise<unknown> | unknown;
const toolExecutors = new Map<string, RegisteredToolExecutor>();

export function registerToolExecutor(executorId: string, executor: RegisteredToolExecutor): () => void {
  if (!/^[a-zA-Z0-9._:-]{1,128}$/.test(executorId)) throw new Error("Tool executor ID is invalid.");
  toolExecutors.set(executorId, executor);
  return () => { if (toolExecutors.get(executorId) === executor) toolExecutors.delete(executorId); };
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

  const registered = (await listAllTools()).find((tool) => tool.id === id);
  if (!registered || !registered.available || !registered.enabled) {
    throw new Error(`Tool "${id}" is not installed, available, and enabled.`);
  }
  const executor = toolExecutors.get(registered.executorId);
  if (!executor) throw new Error(`No executor is registered for connector "${registered.connectorId}".`);
  const args = JSON.parse(rawArguments || "{}") as Record<string, unknown>;
  const result = await executor(registered, args, { allowAgentDelegation: options.allowAgentDelegation });
  return typeof result === "string" ? result : JSON.stringify(result) ?? "null";
}


registerToolConnectorController("native-tools", async (tool, enabled) => {
  await setCoreConnectorToolEnabled(tool.connectorToolName ?? tool.id, enabled);
});
registerToolConnectorController("installed-connector", async (tool, enabled) => {
  const { setConnectorToolEnabled } = await import("@/features/catalog/services/connectorRuntime");
  await setConnectorToolEnabled(tool.connectorId, tool.connectorToolName ?? tool.id, enabled);
});
registerToolExecutor("native-tools", (tool, args, context) =>
  executeBuiltinTool(tool.connectorToolName ?? tool.id, args, context),
);
registerToolExecutor("installed-connector", async (tool, args) => {
  const { executeConnectorTool } = await import("@/features/catalog/services/connectorRuntime");
  return executeConnectorTool(tool.id, JSON.stringify(args));
});
