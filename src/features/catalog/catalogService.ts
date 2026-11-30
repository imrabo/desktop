import { readJson, writeJson } from "@/core/storage/json-store";
import { saveAgent } from "@/features/agents/services/agentService";
export type CatalogKind = "connectors" | "agents";
export interface CatalogEntry { id: string; name: string; description: string; category?: string; version: string; manifest: string; }
export interface CatalogManifest { [key: string]: unknown; id: string; name: string; description?: string; version?: string; type?: string; instructions?: string; tools?: Array<{ name: string; description?: string; inputSchema?: unknown }> }
const ROOTS: Record<CatalogKind, string> = { connectors: "https://raw.githubusercontent.com/imrabo/connectors/main", agents: "https://raw.githubusercontent.com/imrabo/sub-agents/main" };
const INDEX: Record<CatalogKind, string> = { connectors: "registry.json", agents: "registry.json" };
const INSTALLED_KEYS: Record<CatalogKind, string> = { connectors: "catalog-connectors", agents: "catalog-subagents" };
export async function fetchCatalog(kind: CatalogKind): Promise<CatalogEntry[]> {
  const response = await fetch(`${ROOTS[kind]}/${INDEX[kind]}`, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Unable to load ImRabo ${kind} catalog (${response.status}).`);
  const registry = await response.json() as Record<string, unknown>;
  const entries = registry[kind] as CatalogEntry[] | undefined;
  if (!Array.isArray(entries)) throw new Error(`Invalid ${kind} registry format.`);
  return entries;
}
export async function fetchCatalogManifest(kind: CatalogKind, entry: CatalogEntry): Promise<CatalogManifest> {
  if (!entry.manifest || entry.manifest.startsWith("/") || entry.manifest.split("/").includes("..")) throw new Error("Invalid catalog manifest path.");
  const response = await fetch(`${ROOTS[kind]}/${entry.manifest.split("/").map(encodeURIComponent).join("/")}`, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Unable to load ${entry.name} manifest (${response.status}).`);
  const manifest = await response.json() as CatalogManifest;
  if (manifest.id !== entry.id || manifest.name !== entry.name) throw new Error("Catalog entry and manifest identity do not match.");
  return manifest;
}
export async function listInstalledCatalogItems(kind: CatalogKind): Promise<CatalogManifest[]> { return readJson<CatalogManifest[]>(INSTALLED_KEYS[kind], []); }
export async function installCatalogItem(kind: CatalogKind, manifest: CatalogManifest): Promise<void> {
  const installed = await listInstalledCatalogItems(kind);
  const next = [...installed.filter((item) => item.id !== manifest.id), manifest];
  await writeJson(INSTALLED_KEYS[kind], next);
  if (kind === "agents") {
    await saveAgent({
      id: `catalog-${manifest.id}`,
      name: manifest.name,
      description: typeof manifest.instructions === "string" ? manifest.instructions : manifest.description ?? "",
      model: "default",
      enabledTools: [],
    });
  }
}
export async function uninstallCatalogItem(kind: CatalogKind, id: string): Promise<void> {
  await writeJson(INSTALLED_KEYS[kind], (await listInstalledCatalogItems(kind)).filter((item) => item.id !== id));
  if (kind === "agents" && id !== "default") {
    const { deleteAgent } = await import("@/features/agents/services/agentService");
    await deleteAgent(`catalog-${id}`).catch(() => undefined);
  }
}
