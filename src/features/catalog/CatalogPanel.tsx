import { useMemo, useState } from "react";
import { Download, ExternalLink, PackageCheck, RefreshCw, Trash2, Plug, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useCatalog } from "./hooks/useCatalog";
import { getConnectorSecretRef } from "./services/connectorRuntime";
import type { CatalogKind } from "./types/catalog.types";

export function CatalogPanel({ kind }: { kind: CatalogKind }) {
  const [search, setSearch] = useState("");
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [credentialSaved, setCredentialSaved] = useState<Record<string, boolean>>({});
  const {
    catalog, installed, connectorConfig, install, uninstall, connect, toggle, toggleTool, saveCredential,
  } = useCatalog(kind);

  const entries = useMemo(
    () => (catalog.data ?? []).filter((item) =>
      [item.name, item.description, item.category].some((value) => value?.toLowerCase().includes(search.toLowerCase()))
    ),
    [catalog.data, search],
  );
  const installedIds = new Set((installed.data ?? []).map((item) => item.id));
  const installedConnectors = connectorConfig.data ?? [];
  const label = kind === "connectors" ? "Connector marketplace" : "Sub-agent marketplace";
  const repo = kind === "connectors" ? "connectors" : "sub-agents";

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{label}</h2>
        <p className="text-sm text-muted-foreground">
          Official ImRabo GitHub catalog. Manifests are validated as data; executable scripts are never loaded.
        </p>
      </div>

      <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${kind}...`} />

      {catalog.isLoading && <p className="text-sm text-muted-foreground">Loading GitHub catalog...</p>}
      {catalog.error instanceof Error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 p-3 text-sm text-destructive">
          <span>{catalog.error.message}</span>
          <Button size="sm" variant="outline" onClick={() => void catalog.refetch()}><RefreshCw className="mr-2 size-4" />Retry</Button>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {entries.map((entry) => {
          const installedConnector = installedConnectors.find((item) => item.id === entry.id);
          const isInstalled = installedIds.has(entry.id);
          const manifest = installedConnector?.manifest;
          const auth = (manifest?.auth ?? manifest?.authentication ?? {}) as Record<string, unknown>;
          const authType = String(auth.type ?? "none");
          const requiresCredential = ["bearer", "apiKey"].includes(authType);
          const secretRef = manifest ? getConnectorSecretRef(manifest) : "";
          const credentialValue = credentials[entry.id] ?? "";
          const isConnector = kind === "connectors";

          return (
            <Card key={entry.id} className="flex min-w-0 flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-base">{entry.name}</CardTitle>
                    <CardDescription>{entry.category ?? "ImRabo catalog"} · v{entry.version}</CardDescription>
                  </div>
                  {isInstalled && <Badge variant="secondary">Installed</Badge>}
                </div>
              </CardHeader>
              <CardContent className="mt-auto space-y-3">
                <p className="text-sm text-muted-foreground">{entry.description}</p>

                {isConnector && isInstalled && installedConnector && (
                  <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs">
                        <span className={installedConnector.connected ? "text-emerald-600" : "text-muted-foreground"}>
                          {installedConnector.connected ? "Connected" : "Not connected"}
                        </span>
                        {installedConnector.connected && <span className="text-muted-foreground">· {installedConnector.runtimeTools.length} tools</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Enabled</span>
                        <Switch
                          checked={installedConnector.enabled}
                          disabled={!installedConnector.connected || toggle.isPending}
                          onCheckedChange={(enabled) => toggle.mutate({ id: entry.id, enabled })}
                          aria-label={`Enable ${entry.name}`}
                        />
                      </div>
                    </div>

                    {requiresCredential && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          <ShieldCheck className="size-3.5" />
                          {authType === "apiKey" ? "API key" : "Bearer token"}
                        </div>
                        <div className="flex gap-2">
                          <Input
                            type="password"
                            autoComplete="new-password"
                            value={credentialValue}
                            onChange={(event) => setCredentials((current) => ({ ...current, [entry.id]: event.target.value }))}
                            placeholder="Enter credential"
                            aria-label={`${entry.name} credential`}
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!credentialValue.trim() || saveCredential.isPending}
                            onClick={() => saveCredential.mutate({ secretRef, value: credentialValue }, {
                              onSuccess: () => {
                                setCredentials((current) => ({ ...current, [entry.id]: "" }));
                                setCredentialSaved((current) => ({ ...current, [entry.id]: true }));
                              },
                            })}
                          >
                            Save
                          </Button>
                        </div>
                        {credentialSaved[entry.id] && <p className="text-xs text-emerald-600">Credential saved in the OS credential vault.</p>}
                      </div>
                    )}

                    <Button
                      size="sm"
                      variant={installedConnector.connected ? "outline" : "default"}
                      className="w-full"
                      disabled={connect.isPending}
                      onClick={() => connect.mutate(entry.id)}
                    >
                      <Plug className="mr-2 size-4" />
                      {connect.isPending ? "Connecting..." : installedConnector.connected ? "Reconnect and refresh tools" : "Connect"}
                    </Button>

                    {installedConnector.runtimeTools.length > 0 && (
                      <div className="space-y-2 border-t pt-3">
                        <div>
                          <p className="text-xs font-medium">Available connector tools</p>
                          <p className="text-xs text-muted-foreground">
                            Select the individual functions that ImRabo may call.
                          </p>
                        </div>
                        <div className="space-y-2">
                          {installedConnector.runtimeTools.map((tool) => (
                            <div key={tool.name} className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-muted/40">
                              <div className="min-w-0">
                                <p className="truncate text-xs font-medium">{tool.name}</p>
                                <p className="line-clamp-2 text-[11px] text-muted-foreground">{tool.description}</p>
                              </div>
                              <Switch
                                checked={installedConnector.enabledToolNames.includes(tool.name)}
                                disabled={!installedConnector.connected || toggleTool.isPending}
                                onCheckedChange={(enabled) => toggleTool.mutate({
                                  connectorId: entry.id,
                                  toolName: tool.name,
                                  enabled,
                                })}
                                aria-label={`Enable ${entry.name} ${tool.name}`}
                              />
                            </div>
                          ))}
                        </div>
                        {!installedConnector.enabled && (
                          <p className="text-xs text-muted-foreground">The connector is globally disabled. Turn on the connector above to expose selected tools to AI.</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <a
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-4"
                    href={`https://github.com/imrabo/${repo}/blob/main/${entry.manifest}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View manifest <ExternalLink className="size-3" />
                  </a>

                  {isInstalled ? (
                    <Button size="sm" variant="outline" onClick={() => uninstall.mutate(entry.id)} disabled={uninstall.isPending}>
                      <Trash2 className="mr-2 size-4" />Uninstall
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => install.mutate({ entry, category: entry.category })} disabled={install.isPending}>
                      <Download className="mr-2 size-4" />Install
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {entries.length === 0 && !catalog.isLoading && <p className="py-6 text-center text-sm text-muted-foreground">No matching catalog entries.</p>}
      {installed.isError && <p role="alert" className="text-sm text-destructive">{installed.error.message}</p>}
      {install.error instanceof Error && <p role="alert" className="text-sm text-destructive">{install.error.message}</p>}
      {uninstall.error instanceof Error && <p role="alert" className="text-sm text-destructive">{uninstall.error.message}</p>}
      {connect.error instanceof Error && <p role="alert" className="text-sm text-destructive">{connect.error.message}</p>}
      {toggle.error instanceof Error && <p role="alert" className="text-sm text-destructive">{toggle.error.message}</p>}
      {toggleTool.error instanceof Error && <p role="alert" className="text-sm text-destructive">{toggleTool.error.message}</p>}
      {saveCredential.error instanceof Error && <p role="alert" className="text-sm text-destructive">{saveCredential.error.message}</p>}

      <p className="text-xs text-muted-foreground">
        <PackageCheck className="mr-1 inline size-3" />
        Installed API and MCP connectors are exposed to model tool calling only after connection and enablement. Credentials are stored in the operating system credential vault. HTTP-only endpoints, unsupported auth types, and CORS restrictions can prevent a connection.
      </p>
    </section>
  );
}
