import { readJson, writeJson } from "@/core/storage/json-store";
import { saveAgent, deleteAgent } from "@/features/agents/services/agentService";
import { agentSchema } from "@/features/agents/schemas/agent.schema";
import { catalogEntrySchema, connectorManifestSchema, subAgentManifestSchema } from "./schemas/catalog.schema";
import { installConnector, listInstalledConnectors, uninstallConnector } from "./services/connectorRuntime";
import type { CatalogEntry, CatalogKind, CatalogManifest } from "./types/catalog.types";

export type { CatalogEntry, CatalogKind, CatalogManifest } from "./types/catalog.types";
const ROOTS: Record<CatalogKind, string> = {
  connectors: "https://raw.githubusercontent.com/imrabo/connectors/main",
  agents: "https://raw.githubusercontent.com/imrabo/sub-agents/main",
};
const INSTALLED_KEYS: Record<CatalogKind, string> = {
  connectors: "catalog-connectors",
  agents: "catalog-subagents",
};

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { headers: { Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`);
  return response.json();
}

export async function fetchCatalog(kind: CatalogKind): Promise<CatalogEntry[]> {
  const registry = await fetchJson(`${ROOTS[kind]}/registry.json`) as Record<string, unknown>;
  if (registry.schemaVersion !== 1) throw new Error(`Unsupported ImRabo ${kind} registry version.`);
  const rawEntries = registry[kind] ?? (kind === "agents" ? registry.agents : registry.connectors);
  if (!Array.isArray(rawEntries)) throw new Error(`Invalid ImRabo ${kind} registry format.`);
  const entries = rawEntries.map((entry) => catalogEntrySchema.parse(entry));
  const ids = new Set(entries.map((entry) => entry.id));
  if (ids.size !== entries.length) throw new Error(`The ${kind} registry contains duplicate IDs.`);
  return entries;
}

export async function fetchCatalogManifest(kind: CatalogKind, entry: CatalogEntry): Promise<CatalogManifest> {
  const path = entry.manifest;
  if (path.startsWith("/") || path.split("/").includes("..") || path.includes("\\") || path.includes("://") || path.includes("?") || path.includes("#")) {
    throw new Error("Catalog manifest path is invalid.");
  }
  const url = `${ROOTS[kind]}/${path.split("/").map(encodeURIComponent).join("/")}`;
  const raw = await fetchJson(url);
  if (kind === "connectors") {
    const manifest = connectorManifestSchema.parse(raw);
    if (manifest.id !== entry.id || manifest.name !== entry.name) throw new Error("Connector manifest identity does not match the registry.");
    return manifest;
  }
  const manifest = subAgentManifestSchema.parse(raw);
  if (manifest.id !== entry.id || manifest.name !== entry.name || manifest.version !== entry.version) throw new Error("Sub-agent manifest identity/version does not match the registry.");
  return manifest;
}

export async function listInstalledCatalogItems(kind: CatalogKind): Promise<CatalogManifest[]> {
  if (kind === "connectors") return (await listInstalledConnectors()).map((item) => item.manifest);
  return readJson<CatalogManifest[]>(INSTALLED_KEYS[kind], []);
}

export async function installCatalogItem(kind: CatalogKind, manifest: CatalogManifest, category = "Other"): Promise<void> {
  if (kind === "connectors") {
    await installConnector(connectorManifestSchema.parse(manifest), category);
    return;
  }
  const agent = subAgentManifestSchema.parse(manifest);
  const builtinDependencies = agent.dependencies?.builtin ?? [];
  await saveAgent(agentSchema.parse({
    id: `catalog-${agent.id}`,
    catalogId: agent.id,
    marketplaceManaged: true,
    name: agent.name,
    description: agent.description,
    instructions: agent.instructions,
    model: "default",
    enabledTools: builtinDependencies,
    builtinDependencies,
    requiredConnectorIds: agent.dependencies?.connectors.filter((item) => item.required).map((item) => item.id) ?? [],
    optionalConnectorIds: agent.dependencies?.connectors.filter((item) => !item.required).map((item) => item.id) ?? [],
    capabilities: agent.capabilities,
    memoryMode: agent.memory?.mode ?? "hybrid",
    maxIterations: agent.execution?.max_iterations ?? 15,
    maxDelegationDepth: agent.execution?.max_delegation_depth ?? 0,
    timeoutSeconds: agent.execution?.timeout_seconds ?? 120,
    version: agent.version,
    enabled: true,
  }));
  const installed = await readJson<CatalogManifest[]>(INSTALLED_KEYS.agents, []);
  await writeJson(INSTALLED_KEYS.agents, [...installed.filter((item) => item.id !== agent.id), agent]);
}

export async function uninstallCatalogItem(kind: CatalogKind, id: string): Promise<void> {
  if (kind === "connectors") {
    await uninstallConnector(id);
    return;
  }
  await writeJson(INSTALLED_KEYS.agents, (await readJson<CatalogManifest[]>(INSTALLED_KEYS.agents, [])).filter((item) => item.id !== id));
  await deleteAgent(`catalog-${id}`).catch(() => undefined);
}
