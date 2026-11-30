import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bot, Plug, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCatalog } from "./hooks/useCatalog";
import { useAgents } from "@/features/agents/hooks/useAgents";
import { useSettings } from "@/features/settings/hooks/useSettings";
import type { CatalogKind } from "./types/catalog.types";

export function CatalogPanel({ kind }: { kind: CatalogKind }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const { catalog, installed, connectorConfig } = useCatalog(kind);
  const { agents } = useAgents();
  const { settings } = useSettings();
  const entries = useMemo(
    () => (catalog.data ?? []).filter((entry) =>
      [entry.name, entry.description, entry.category].some((value) =>
        value?.toLowerCase().includes(search.toLowerCase()),
      ),
    ),
    [catalog.data, search],
  );

  const installedIds = new Set((installed.data ?? []).map((item) => item.id));
  const connectors = connectorConfig.data ?? [];
  const installedAgents = new Map(
    agents
      .filter((agent) => agent.marketplaceManaged && agent.catalogId)
      .map((agent) => [agent.catalogId!, agent]),
  );
  const title = kind === "connectors" ? "Connectors" : "Sub-agents";
  const description = kind === "connectors"
    ? "Browse integrations. Open a connector to configure credentials, connect it, and manage available functions."
    : "Browse specialist agents. Open an agent to install it, set it active, and configure its full execution settings.";

  return (
    <section className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </header>

      <div className="relative w-full sm:max-w-sm">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${title.toLowerCase()}...`} className="pl-9" />
      </div>

      {catalog.isLoading && <p className="py-6 text-sm text-muted-foreground">Loading official ImRabo catalog...</p>}
      {catalog.error instanceof Error && <p role="alert" className="text-sm text-destructive">{catalog.error.message}</p>}

      {!catalog.isLoading && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((entry) => {
            const connector = connectors.find((item) => item.id === entry.id);
            const agent = installedAgents.get(entry.id);
            const isInstalled = kind === "connectors" ? !!connector : installedIds.has(entry.id) || !!agent;
            const isActive = kind === "connectors"
              ? !!connector?.connected && connector.enabled
              : !!agent && agent.enabled !== false && settings?.selectedAgentId === agent.id;
            const Icon = kind === "connectors" ? Plug : Bot;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => navigate(`/${kind === "connectors" ? "connectors" : "sub-agents"}/${encodeURIComponent(entry.id)}`)}
                className="text-left"
              >
                <Card className="h-full min-h-40 transition-colors hover:border-primary/40 hover:bg-muted/20">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="flex min-w-0 items-center gap-2 text-base">
                        <Icon className="size-4 shrink-0" />
                        <span className="truncate">{entry.name}</span>
                      </CardTitle>
                      <div className="flex flex-wrap justify-end gap-1">
                        {isActive && <Badge>Active</Badge>}
                        {!isActive && isInstalled && <Badge variant="secondary">Installed</Badge>}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="line-clamp-3 text-sm text-muted-foreground">{entry.description}</p>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>{entry.category ?? "ImRabo catalog"} · v{entry.version}</span>
                      <span>Details →</span>
                    </div>
                  </CardContent>
                </Card>
              </button>
            );
          })}
        </div>
      )}

      {!catalog.isLoading && entries.length === 0 && (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No matching {title.toLowerCase()} found.
        </p>
      )}
    </section>
  );
}
