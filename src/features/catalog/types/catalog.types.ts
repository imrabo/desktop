import type { CatalogEntry, ConnectorManifest, SubAgentManifest } from "../schemas/catalog.schema";

export type CatalogKind = "connectors" | "agents";
export type CatalogManifest = ConnectorManifest | SubAgentManifest;
export type { CatalogEntry, ConnectorManifest, SubAgentManifest };

export interface InstalledConnector {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  enabled: boolean;
  connected: boolean;
  installedAt: string;
  manifest: ConnectorManifest;
  runtimeTools: Array<{ name: string; description: string; inputSchema: Record<string, unknown> }>;
  enabledToolNames: string[];
}
