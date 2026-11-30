import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, ExternalLink, PackageCheck, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { fetchCatalog, fetchCatalogManifest, installCatalogItem, listInstalledCatalogItems, uninstallCatalogItem, type CatalogKind } from "./catalogService";

export function CatalogPanel({ kind }: { kind: CatalogKind }) {
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const catalog = useQuery({ queryKey: ["public-catalog", kind], queryFn: () => fetchCatalog(kind), staleTime: 5 * 60 * 1000 });
  const installed = useQuery({ queryKey: ["installed-catalog", kind], queryFn: () => listInstalledCatalogItems(kind) });
  const install = useMutation({ mutationFn: async (entry: NonNullable<typeof catalog.data>[number]) => installCatalogItem(kind, await fetchCatalogManifest(kind, entry)), onSuccess: async () => { await client.invalidateQueries({ queryKey: ["installed-catalog", kind] }); } });
  const remove = useMutation({ mutationFn: (id: string) => uninstallCatalogItem(kind, id), onSuccess: async () => { await client.invalidateQueries({ queryKey: ["installed-catalog", kind] }); } });
  const entries = useMemo(() => (catalog.data ?? []).filter((item) => [item.name, item.description, item.category].some((value) => value?.toLowerCase().includes(search.toLowerCase()))), [catalog.data, search]);
  const installedIds = new Set((installed.data ?? []).map((item) => item.id));
  const label = kind === "connectors" ? "Connector marketplace" : "Sub-agent marketplace";
  return <section className="space-y-4">
    <div><h2 className="text-lg font-semibold">{label}</h2><p className="text-sm text-muted-foreground">Live catalog from the official ImRabo GitHub repository. Manifests are reviewed as data and never executed as code.</p></div>
    <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${kind}...`} />
    {catalog.isLoading && <p className="text-sm text-muted-foreground">Loading GitHub catalog…</p>}
    {catalog.error instanceof Error && <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 p-3 text-sm text-destructive"><span>{catalog.error.message}</span><Button size="sm" variant="outline" onClick={() => void catalog.refetch()}><RefreshCw className="mr-2 size-4"/>Retry</Button></div>}
    <div className="grid gap-3 md:grid-cols-2">{entries.map((entry) => <Card key={entry.id}><CardHeader className="pb-2"><CardTitle className="text-base">{entry.name}</CardTitle><CardDescription>{entry.category ?? "ImRabo catalog"} · v{entry.version}</CardDescription></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">{entry.description}</p><div className="flex items-center justify-between gap-2"><a className="inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-4" href={`https://github.com/imrabo/${kind === "connectors" ? "connectors" : "sub-agents"}/blob/main/${entry.manifest}`} target="_blank" rel="noreferrer">View manifest <ExternalLink className="size-3"/></a>{installedIds.has(entry.id) ? <Button size="sm" variant="outline" onClick={() => remove.mutate(entry.id)} disabled={remove.isPending}><Trash2 className="mr-2 size-4"/>Uninstall</Button> : <Button size="sm" onClick={() => install.mutate(entry)} disabled={install.isPending}><Download className="mr-2 size-4"/>Install</Button>}</div></CardContent></Card>)}</div>
    {entries.length === 0 && !catalog.isLoading && <p className="py-6 text-center text-sm text-muted-foreground">No matching catalog entries.</p>}
    {install.error instanceof Error && <p role="alert" className="text-sm text-destructive">{install.error.message}</p>}
    {remove.error instanceof Error && <p role="alert" className="text-sm text-destructive">{remove.error.message}</p>}
    <p className="text-xs text-muted-foreground"><PackageCheck className="mr-1 inline size-3"/>Installed manifests are saved locally. Connector execution requires a compatible MCP/API runtime; sub-agent execution uses the desktop agent runtime and only the declared supported capabilities.</p>
  </section>;
}
