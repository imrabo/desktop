import axios from "axios";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { readJson, writeJson } from "@/core/storage/json-store";
import { connectorManifestSchema } from "../schemas/catalog.schema";
import type { ConnectorManifest, InstalledConnector } from "../types/catalog.types";

const KEY = "catalog-connectors";

export interface ConnectorExecutor {
  discover(manifest: ConnectorManifest): Promise<Array<{ name: string; description: string; inputSchema: Record<string, unknown> }>>;
  execute(manifest: ConnectorManifest, toolName: string, args: Record<string, unknown>): Promise<unknown>;
}

const connectorExecutors = new Map<string, ConnectorExecutor>();

/** Register an executor independently of connector transport and deployment location. */
export function registerConnectorExecutor(executorId: string, executor: ConnectorExecutor): () => void {
  if (!/^[a-zA-Z0-9._:-]{1,128}$/.test(executorId)) throw new Error("Connector executor ID is invalid.");
  connectorExecutors.set(executorId, executor);
  return () => {
    if (connectorExecutors.get(executorId) === executor) connectorExecutors.delete(executorId);
  };
}

export function getConnectorSecretRef(manifest: ConnectorManifest): string {
  const auth = (manifest.auth ?? manifest.authentication ?? {}) as Record<string, unknown>;
  const ref = typeof auth.secretRef === "string" ? auth.secretRef : `imrabo.connector.${manifest.id}`;
  if (!/^[a-zA-Z0-9._-]{1,120}$/.test(ref)) {
    throw new Error("Connector secret reference is invalid.");
  }
  return ref;
}

async function getSecret(key: string): Promise<string | null> {
  if (!isTauri()) return null;
  return invoke<string | null>("get_secret", { key });
}
export async function saveConnectorSecret(key: string, value: string): Promise<void> {
  if (!isTauri()) throw new Error("Connector credentials can only be saved in the installed desktop application.");
  if (!value.trim()) throw new Error("Credential cannot be empty.");
  await invoke("set_secret", { key, value });
}
export async function listInstalledConnectors(): Promise<InstalledConnector[]> {
  const stored = await readJson<unknown[]>(KEY, []);
  return stored.map((raw) => {
    const value = raw as Record<string, unknown>;
    // Migrate manifests installed by the previous catalog implementation.
    const manifest = connectorManifestSchema.parse((value.manifest ?? value));
    const runtimeTools = Array.isArray(value.runtimeTools)
      ? value.runtimeTools as InstalledConnector["runtimeTools"]
      : [];
    const enabled = typeof value.enabled === "boolean" ? value.enabled : false;
    const connected = typeof value.connected === "boolean" ? value.connected : false;
    const enabledToolNames = Array.isArray(value.enabledToolNames)
      ? value.enabledToolNames.filter((name): name is string => typeof name === "string")
      : connected && enabled ? runtimeTools.map((tool) => tool.name) : [];
    return {
      id: manifest.id,
      name: manifest.name,
      description: manifest.description ?? "",
      category: typeof value.category === "string" ? value.category : "Other",
      version: manifest.version ?? "1.0.0",
      enabled,
      connected,
      installedAt: typeof value.installedAt === "string" ? value.installedAt : new Date().toISOString(),
      manifest,
      runtimeTools,
      enabledToolNames,
    };
  });
}
async function persistConnectors(items: InstalledConnector[]) { await writeJson(KEY, items); }

export async function installConnector(manifestInput: ConnectorManifest, category = "Other"): Promise<InstalledConnector> {
  const manifest = connectorManifestSchema.parse(manifestInput);
  const items = await listInstalledConnectors();
  const item: InstalledConnector = {
    id: manifest.id, name: manifest.name, description: manifest.description ?? "",
    category, version: manifest.version ?? "1.0.0", enabled: false, connected: false,
    installedAt: new Date().toISOString(), manifest, runtimeTools: [], enabledToolNames: [],
  };
  await persistConnectors([...items.filter((entry) => entry.id !== item.id), item]);
  return item;
}

export async function uninstallConnector(id: string): Promise<void> {
  const items = await listInstalledConnectors();
  const item = items.find((entry) => entry.id === id);
  if (item) {
    const secretRef = getConnectorSecretRef(item.manifest);
    if (isTauri()) await invoke("delete_secret", { key: secretRef }).catch(() => undefined);
  }
  await persistConnectors(items.filter((entry) => entry.id !== id));
}

function resolveTemplate(value: unknown, input: Record<string, unknown>): unknown {
  if (typeof value === "string") return value.replace(/\{\{input\.([\w.-]+)\}\}/g, (_match, key: string) => {
    const result = key.split(".").reduce<unknown>((current, part) => current && typeof current === "object" ? (current as Record<string, unknown>)[part] : undefined, input);
    return result === undefined || result === null ? "" : String(result);
  });
  if (Array.isArray(value)) return value.map((entry) => resolveTemplate(entry, input));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, child]) => [key, resolveTemplate(child, input)]));
  return value;
}

function validateSchemaValue(schema: Record<string, unknown>, value: unknown, path: string): void {
  const enumValues = Array.isArray(schema.enum) ? schema.enum : undefined;
  if (enumValues && !enumValues.some((entry) => Object.is(entry, value))) {
    throw new Error(`Argument ${path} is not an allowed value.`);
  }

  const type = schema.type;
  if (type === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`Argument ${path} must be an object.`);
    }
    const objectValue = value as Record<string, unknown>;
    const properties = (schema.properties ?? {}) as Record<string, Record<string, unknown>>;
    const required = Array.isArray(schema.required) ? schema.required as string[] : [];
    for (const key of required) {
      if (objectValue[key] === undefined || objectValue[key] === null) {
        throw new Error(`Missing required argument: ${path}.${key}`);
      }
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(objectValue)) {
        if (!(key in properties)) throw new Error(`Unexpected argument: ${path}.${key}`);
      }
    }
    for (const [key, child] of Object.entries(objectValue)) {
      const childSchema = properties[key];
      if (childSchema) validateSchemaValue(childSchema, child, `${path}.${key}`);
    }
    return;
  }

  if (type === "array") {
    if (!Array.isArray(value)) throw new Error(`Argument ${path} must be an array.`);
    if (typeof schema.minItems === "number" && value.length < schema.minItems) throw new Error(`Argument ${path} has too few items.`);
    if (typeof schema.maxItems === "number" && value.length > schema.maxItems) throw new Error(`Argument ${path} has too many items.`);
    if (schema.items && typeof schema.items === "object") {
      value.forEach((item, index) => validateSchemaValue(schema.items as Record<string, unknown>, item, `${path}[${index}]`));
    }
    return;
  }

  if (type === "string") {
    if (typeof value !== "string") throw new Error(`Argument ${path} must be a string.`);
    if (typeof schema.minLength === "number" && value.length < schema.minLength) throw new Error(`Argument ${path} is too short.`);
    if (typeof schema.maxLength === "number" && value.length > schema.maxLength) throw new Error(`Argument ${path} exceeds its maximum length.`);
    return;
  }

  if (type === "integer") {
    if (typeof value !== "number" || !Number.isInteger(value)) throw new Error(`Argument ${path} must be an integer.`);
  } else if (type === "number") {
    if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`Argument ${path} must be a finite number.`);
  } else if (type === "boolean") {
    if (typeof value !== "boolean") throw new Error(`Argument ${path} must be a boolean.`);
  } else if (type && type !== "null") {
    throw new Error(`Argument ${path} uses an unsupported schema type.`);
  }

  if (typeof value === "number") {
    if (typeof schema.minimum === "number" && value < schema.minimum) throw new Error(`Argument ${path} is below its minimum.`);
    if (typeof schema.maximum === "number" && value > schema.maximum) throw new Error(`Argument ${path} exceeds its maximum.`);
  }
}

function validateInput(schema: Record<string, unknown>, args: Record<string, unknown>): void {
  validateSchemaValue(schema, args, "arguments");
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "::" ||
    host === "::1" ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("fe80:")
  ) return true;

  const octets = host.split(".").map(Number);
  if (octets.length === 4 && octets.every((part) => Number.isInteger(part) && part >= 0 && part <= 255)) {
    const [first, second] = octets;
    return first === 0 || first === 10 || first === 127 ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168) ||
      (first === 100 && second >= 64 && second <= 127);
  }
  // Reject IPv6 literals conservatively: their address scope cannot be checked
  // reliably from the renderer without a native DNS/IP validation boundary.
  return host.includes(":");
}

function connectorEndpoint(manifest: ConnectorManifest): string {
  const connection = manifest.connection as Record<string, unknown> | undefined;
  const endpoint = manifest.endpoint ?? connection?.endpoint;
  const baseUrl = connection?.baseUrl;
  const raw = typeof endpoint === "string" ? endpoint : typeof baseUrl === "string" ? baseUrl : "";
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Connector requires an absolute HTTPS endpoint.");
  }
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password) {
    throw new Error("Connectors must use an absolute HTTPS endpoint without embedded credentials.");
  }
  if (isPrivateOrLocalHost(url.hostname)) {
    throw new Error("Local, private-network, and link-local connector endpoints are not allowed.");
  }
  return url.toString();
}

async function authHeaders(item: InstalledConnector): Promise<Record<string, string>> {
  const auth = (item.manifest.auth ?? item.manifest.authentication ?? {}) as Record<string, unknown>;
  const type = String(auth.type ?? "none");
  if (type === "none") return {};
  if (!["bearer", "apiKey"].includes(type)) throw new Error(`Connector authentication type "${type}" is not supported by desktop yet.`);
  const secretRef = getConnectorSecretRef(item.manifest);
  const secret = await getSecret(secretRef);
  if (!secret) throw new Error(`Configure credentials for ${item.name} before connecting.`);
  if (type === "bearer") return { Authorization: `Bearer ${secret}` };
  const headerName = typeof auth.name === "string" ? auth.name : "X-API-Key";
  if (!/^[A-Za-z0-9-]{1,80}$/.test(headerName)) throw new Error("Connector API-key header name is invalid.");
  return { [headerName]: secret };
}

function parseSseOrJson(text: string): Record<string, unknown> {
  const dataLine = text.split(/\r?\n/).find((line) => line.startsWith("data:"));
  const jsonText = dataLine ? dataLine.slice(5).trim() : text.trim();
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;
  if (parsed.error) throw new Error(String((parsed.error as Record<string, unknown>).message ?? "MCP request failed."));
  return parsed;
}

async function mcpRequest(endpoint: string, headers: Record<string, string>, id: number, method: string, params: Record<string, unknown> = {}, sessionId?: string) {
  const response = await axios.post<string>(
    endpoint,
    { jsonrpc: "2.0", id, method, params },
    {
      headers: { Accept: "application/json, text/event-stream", "Content-Type": "application/json", ...headers, ...(sessionId ? { "mcp-session-id": sessionId } : {}) },
      timeout: 20_000,
      maxRedirects: 0,
      responseType: "text",
      transformResponse: [(value) => value],
      validateStatus: () => true,
    },
  );
  if (response.status < 200 || response.status >= 300) throw new Error(`MCP ${method} failed (${response.status}).`);
  const session = String(response.headers["mcp-session-id"] ?? sessionId ?? "") || undefined;
  return { data: parseSseOrJson(response.data), session };
}

async function discoverConnectorTools(item: InstalledConnector): Promise<InstalledConnector["runtimeTools"]> {
  const manifest = item.manifest;
  const executor = manifest.executorId ? connectorExecutors.get(manifest.executorId) : undefined;
  if (executor) {
    const discovered = await executor.discover(manifest);
    if (!Array.isArray(discovered) || discovered.length === 0) throw new Error("Connector executor did not discover any tools.");
    const tools = discovered.map((tool) => {
      if (!/^[A-Za-z0-9_-]{1,48}$/.test(tool.name) || `${manifest.id}__${tool.name}`.length > 64) {
        throw new Error(`Connector tool name "${tool.name}" is not compatible with the model function-call format.`);
      }
      return { name: tool.name, description: tool.description ?? "", inputSchema: tool.inputSchema ?? { type: "object", properties: {} } };
    });
    if (new Set(tools.map((tool) => tool.name)).size !== tools.length) throw new Error("Connector executor returned duplicate tool names.");
    return tools;
  }
  if (manifest.executorId) throw new Error(`Connector executor "${manifest.executorId}" is not registered in this runtime.`);

  const protocol = manifest.type ?? (manifest.endpoint || manifest.transport ? "mcp" : "api");
  const endpoint = connectorEndpoint(manifest);
  const headers = await authHeaders(item);

  if (protocol === "mcp") {
    const initialized = await mcpRequest(endpoint, headers, 1, "initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "ImRabo Desktop", version: "0.1.6" },
    });
    await axios.post(
      endpoint,
      { jsonrpc: "2.0", method: "notifications/initialized", params: {} },
      {
        headers: { Accept: "application/json, text/event-stream", "Content-Type": "application/json", ...headers, ...(initialized.session ? { "mcp-session-id": initialized.session } : {}) },
        timeout: 10_000,
        maxRedirects: 0,
        validateStatus: (status) => status >= 200 && status < 300,
      },
    );
    const listed = await mcpRequest(endpoint, headers, 2, "tools/list", {}, initialized.session);
    const result = listed.data.result as Record<string, unknown> | undefined;
    const remoteTools = Array.isArray(result?.tools) ? result!.tools as Array<Record<string, unknown>> : [];
    const tools = remoteTools.map((tool) => {
      const name = String(tool.name ?? "");
      if (!/^[A-Za-z0-9_-]{1,48}$/.test(name) || `${manifest.id}__${name}`.length > 64) {
        throw new Error(`MCP tool name "${name}" is not compatible with the model function-call format.`);
      }
      return {
        name,
        description: String(tool.description ?? ""),
        inputSchema: (tool.inputSchema && typeof tool.inputSchema === "object" ? tool.inputSchema : { type: "object", properties: {} }) as Record<string, unknown>,
      };
    });
    if (new Set(tools.map((tool) => tool.name)).size !== tools.length) throw new Error("MCP server returned duplicate tool names.");
    item.manifest = { ...manifest, _mcpSessionId: initialized.session ?? null } as ConnectorManifest;
    return tools;
  }

  if (protocol === "api") {
    const declarations = manifest.tools ?? [];
    if (!declarations.length) throw new Error("API connector manifest does not declare tools.");
    const tools = declarations.map((tool) => {
      const name = String(tool.name ?? "");
      if (!/^[A-Za-z0-9_-]{1,48}$/.test(name) || `${manifest.id}__${name}`.length > 64) {
        throw new Error(`API tool name "${name}" is not compatible with the model function-call format.`);
      }
      return {
        name,
        description: String(tool.description ?? manifest.description ?? ""),
        inputSchema: (tool.inputSchema && typeof tool.inputSchema === "object" ? tool.inputSchema : { type: "object", properties: {} }) as Record<string, unknown>,
      };
    });
    if (new Set(tools.map((tool) => tool.name)).size !== tools.length) throw new Error("API manifest contains duplicate tool names.");
    return tools;
  }
  throw new Error(`Connector protocol "${protocol}" is not supported.`);
}

export async function connectConnector(id: string): Promise<InstalledConnector> {
  const items = await listInstalledConnectors();
  const item = items.find((entry) => entry.id === id);
  if (!item) throw new Error("Installed connector not found.");
  const runtimeTools = await discoverConnectorTools(item);
  const updated = {
    ...item,
    connected: true,
    enabled: true,
    runtimeTools,
    enabledToolNames: runtimeTools.map((tool) => tool.name),
  };
  await persistConnectors(items.map((entry) => entry.id === id ? updated : entry));
  return updated;
}

export async function setConnectorEnabled(id: string, enabled: boolean): Promise<InstalledConnector> {
  const items = await listInstalledConnectors();
  const item = items.find((entry) => entry.id === id);
  if (!item) throw new Error("Installed connector not found.");
  if (enabled && !item.connected) throw new Error("Connect the connector before enabling its tools.");
  const updated = { ...item, enabled };
  await persistConnectors(items.map((entry) => entry.id === id ? updated : entry));
  return updated;
}

export async function setConnectorToolEnabled(connectorId: string, toolName: string, enabled: boolean): Promise<InstalledConnector> {
  const items = await listInstalledConnectors();
  const item = items.find((entry) => entry.id === connectorId);
  if (!item || !item.connected) throw new Error("Connect the connector before changing its tools.");
  if (!item.runtimeTools.some((tool) => tool.name === toolName)) throw new Error("Connector tool was not discovered.");
  const enabledToolNames = enabled
    ? [...new Set([...item.enabledToolNames, toolName])]
    : item.enabledToolNames.filter((name) => name !== toolName);
  const updated = { ...item, enabled: enabled ? true : item.enabled, enabledToolNames };
  await persistConnectors(items.map((entry) => entry.id === connectorId ? updated : entry));
  return updated;
}

export async function getConnectorToolDefinitions() {
  const items = await listInstalledConnectors();
  return items.filter((item) => item.enabled && item.connected).flatMap((item) =>
    item.runtimeTools.filter((tool) => item.enabledToolNames.includes(tool.name)).map((tool) => ({
      type: "function" as const,
      function: {
        name: `${item.id}__${tool.name}`,
        description: tool.description || `Use ${tool.name} from ${item.name}.`,
        parameters: tool.inputSchema,
      },
    })),
  );
}

export async function executeConnectorTool(name: string, rawArguments: string): Promise<string> {
  const separator = name.indexOf("__");
  if (separator < 1) throw new Error("Invalid connector tool name.");
  const id = name.slice(0, separator);
  const toolName = name.slice(separator + 2);
  const item = (await listInstalledConnectors()).find((entry) => entry.id === id);
  if (!item || !item.enabled || !item.connected) throw new Error("Connector is disabled or disconnected.");
  if (!item.enabledToolNames.includes(toolName)) throw new Error("This connector tool is disabled.");
  const parsed: unknown = JSON.parse(rawArguments || "{}");
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Connector arguments must be a JSON object.");
  const args = parsed as Record<string, unknown>;
  const declared = item.runtimeTools.find((tool) => tool.name === toolName);
  if (!declared) throw new Error("Connector tool is not declared by the installed manifest.");
  validateInput(declared.inputSchema, args);
  const executor = item.manifest.executorId ? connectorExecutors.get(item.manifest.executorId) : undefined;
  if (executor) {
    const result = await executor.execute(item.manifest, toolName, args);
    return (typeof result === "string" ? result : JSON.stringify(result) ?? "null").slice(0, 20_000);
  }
  if (item.manifest.executorId) throw new Error(`Connector executor "${item.manifest.executorId}" is not registered in this runtime.`);
  const endpoint = connectorEndpoint(item.manifest);
  const headers = await authHeaders(item);
  const type = item.manifest.type ?? (item.manifest.endpoint || item.manifest.transport ? "mcp" : "api");

  if (type === "mcp") {
    const sessionId = (item.manifest as Record<string, unknown>)._mcpSessionId;
    const result = await mcpRequest(endpoint, headers, Date.now(), "tools/call", { name: toolName, arguments: args }, typeof sessionId === "string" ? sessionId : undefined);
    return JSON.stringify(result.data.result ?? result.data).slice(0, 20_000);
  }

  const rawTool = (item.manifest.tools ?? []).find((tool) => tool.name === toolName);
  if (!rawTool) throw new Error("API tool configuration is missing.");
  const method = String(rawTool.method ?? "GET").toUpperCase();
  if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) throw new Error("HTTP method is not permitted.");
  const base = new URL(endpoint);
  const path = String(rawTool.path ?? "/");
  const url = new URL(path, base);
  if (url.origin !== base.origin || url.protocol !== "https:") throw new Error("Connector tool path escapes its configured HTTPS origin.");
  const query = resolveTemplate(rawTool.queryParams ?? {}, args) as Record<string, unknown>;
  Object.entries(query).forEach(([key, value]) => url.searchParams.set(key, String(value)));
  const staticHeaders = resolveTemplate(rawTool.headers ?? {}, args) as Record<string, unknown>;
  const requestHeaders: Record<string, string> = { Accept: "application/json", ...headers };
  Object.entries(staticHeaders).forEach(([key, value]) => {
    const forbidden = /^(authorization|proxy-authorization|cookie|set-cookie|host|origin|referer|user-agent|connection|content-length|sec-|access-control-)/i;
    if (
      /^[A-Za-z0-9-]{1,80}$/.test(key) &&
      !forbidden.test(key) &&
      typeof value === "string" &&
      value.length <= 2_048 &&
      !/[\r\n]/.test(value)
    ) {
      requestHeaders[key] = value;
    }
  });
  const body = resolveTemplate(rawTool.bodyTemplate, args);
  const response = await axios.request<string>({
    url: url.toString(),
    method,
    headers: {
      ...requestHeaders,
      ...(method === "GET" || method === "DELETE" ? {} : { "Content-Type": "application/json" }),
    },
    data: method === "GET" || method === "DELETE" ? undefined : body ?? args,
    timeout: 20_000,
    maxRedirects: 0,
    responseType: "text",
    transformResponse: [(value) => value],
    validateStatus: () => true,
  });
  const text = typeof response.data === "string" ? response.data : JSON.stringify(response.data ?? "");
  if (response.status < 200 || response.status >= 300) throw new Error(`${item.name} tool ${toolName} failed (${response.status}): ${text.slice(0, 500)}`);
  return text.slice(0, 20_000);
}
