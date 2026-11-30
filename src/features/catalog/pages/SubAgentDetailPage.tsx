import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useCatalog } from "../hooks/useCatalog";
import { fetchCatalogManifest } from "../catalogService";
import { useQuery } from "@tanstack/react-query";
import { useAgents } from "@/features/agents/hooks/useAgents";
import { saveAgent } from "@/features/agents/services/agentService";
import { updateSettings } from "@/features/settings/services/settingsService";
import { useSettings } from "@/features/settings/hooks/useSettings";
import { ArrowLeft, Bot, Check, Settings2, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SubAgentDetailPage() {
  const { catalogId = "" } = useParams();
  const id = decodeURIComponent(catalogId);
  const navigate = useNavigate();
  const { catalog, installed, install, uninstall } = useCatalog("agents");
  const { agents, refetch } = useAgents();
  const { settings } = useSettings();
  const [status, setStatus] = useState("");
  const entry = useMemo(() => catalog.data?.find((item) => item.id === id), [catalog.data, id]);
  const manifestQuery = useQuery({
    queryKey: ["catalog-manifest", "agents", id],
    queryFn: () => entry ? fetchCatalogManifest("agents", entry) : Promise.reject(new Error("Sub-agent is not in the catalog.")),
    enabled: !!entry,
    staleTime: 5 * 60_000,
  });
  const manifest = manifestQuery.data ?? installed.data?.find((item) => item.id === id);
  const agent = agents.find((item) => item.catalogId === id || item.id === `catalog-${id}`);
  const isActive = !!agent && agent.enabled !== false && settings?.selectedAgentId === agent.id;

  async function installAgent() {
    if (!entry) return;
    setStatus("");
    try {
      await install.mutateAsync({ entry, category: entry.category });
      setStatus("Sub-agent installed. Open full settings to configure its model, prompts, permissions, and execution.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not install sub-agent.");
    }
  }
  async function toggleEnabled(enabled: boolean) {
    if (!agent) return;
    setStatus("");
    try {
      await saveAgent({ ...agent, enabled });
      if (!enabled && settings?.selectedAgentId === agent.id) await updateSettings({ selectedAgentId: "default" });
      await refetch();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not update sub-agent.");
    }
  }
  async function activate() {
    if (!agent || agent.enabled === false) return;
    await updateSettings({ selectedAgentId: agent.id });
    setStatus("Sub-agent is now selected for new chat requests.");
  }

  if (catalog.isLoading || installed.isLoading) return <main className="flex h-full items-center justify-center"><p className="text-sm text-muted-foreground">Loading sub-agent...</p></main>;
  if (!entry) return <main className="p-8"><p role="alert" className="text-sm text-destructive">Sub-agent not found in the official registry.</p><Button className="mt-4" variant="outline" onClick={() => navigate("/sub-agents")}>Back to sub-agents</Button></main>;

  const spec = manifest as (typeof manifest & {
    instructions?: string;
    capabilities?: string[];
    dependencies?: { connectors?: Array<{ id: string; required: boolean; reason?: string }>; builtin?: string[] };
    execution?: { max_iterations?: number; timeout_seconds?: number; max_delegation_depth?: number };
    memory?: { mode?: string };
  }) | null;

  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-6 p-6 md:p-8">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/sub-agents")} aria-label="Back to sub-agents"><ArrowLeft className="size-4" /></Button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><Bot className="size-5" /><h1 className="text-2xl font-semibold">{entry.name}</h1>{isActive && <Badge>Active</Badge>}{agent && !isActive && <Badge variant="secondary">Installed</Badge>}</div>
            <p className="text-sm text-muted-foreground">Official ImRabo sub-agent · v{entry.version}</p>
          </div>
        </div>

        <Card>
          <CardHeader><CardTitle>About this sub-agent</CardTitle><CardDescription>{entry.description}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">{(spec?.capabilities ?? []).map((capability) => <Badge key={capability} variant="outline">{capability}</Badge>)}</div>
            {!agent ? (
              <Button onClick={() => void installAgent()} disabled={install.isPending}>{install.isPending ? "Installing..." : "Install sub-agent"}</Button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => void activate()} disabled={isActive || agent.enabled === false}><Check className="mr-2 size-4" />{isActive ? "Active sub-agent" : "Set active"}</Button>
                <Button variant="outline" onClick={() => navigate(`/agents/${encodeURIComponent(agent.id)}`)}><Settings2 className="mr-2 size-4" />Full agent settings</Button>
                <Button variant="destructive" onClick={() => uninstall.mutate(id, { onSuccess: () => navigate("/sub-agents") })} disabled={uninstall.isPending}><Trash2 className="mr-2 size-4" />Uninstall</Button>
              </div>
            )}
            {agent && <div className="flex items-center justify-between rounded-lg border p-3"><div><p className="text-sm font-medium">Sub-agent enabled</p><p className="text-xs text-muted-foreground">Disabled sub-agents cannot be selected or delegated to.</p></div><Button variant={agent.enabled === false ? "default" : "outline"} size="sm" onClick={() => void toggleEnabled(agent.enabled === false)}>{agent.enabled === false ? "Enable" : "Disable"}</Button></div>}
          </CardContent>
        </Card>

        <Card><CardHeader><CardTitle>Manifest configuration</CardTitle><CardDescription>Requirements and execution defaults declared in the public sub-agent registry.</CardDescription></CardHeader><CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><p className="text-xs text-muted-foreground">Memory mode</p><p className="mt-1 text-sm">{spec?.memory?.mode ?? "hybrid"}</p></div>
            <div><p className="text-xs text-muted-foreground">Default execution rounds</p><p className="mt-1 text-sm">{spec?.execution?.max_iterations ?? 4}</p></div>
            <div><p className="text-xs text-muted-foreground">Timeout</p><p className="mt-1 text-sm">{spec?.execution?.timeout_seconds ?? 120} seconds</p></div>
            <div><p className="text-xs text-muted-foreground">Delegation depth</p><p className="mt-1 text-sm">{spec?.execution?.max_delegation_depth ?? 0}</p></div>
          </div>
          <div><p className="text-sm font-medium">Connector dependencies</p><div className="mt-2 flex flex-wrap gap-2">{(spec?.dependencies?.connectors ?? []).map((dependency) => <Badge key={dependency.id} variant="outline">{dependency.id} · {dependency.required ? "Required" : "Optional"}</Badge>)}{!spec?.dependencies?.connectors?.length && <p className="text-xs text-muted-foreground">No connector dependencies.</p>}</div></div>
          <div><p className="text-sm font-medium">Built-in tool dependencies</p><div className="mt-2 flex flex-wrap gap-2">{(spec?.dependencies?.builtin ?? []).map((dependency) => <Badge key={dependency} variant="outline">{dependency}</Badge>)}{!spec?.dependencies?.builtin?.length && <p className="text-xs text-muted-foreground">No built-in tool dependencies.</p>}</div></div>
          {spec?.instructions && <div><p className="text-sm font-medium">Specialist instructions</p><pre className="mt-2 whitespace-pre-wrap rounded-lg border bg-muted/30 p-3 text-xs">{spec.instructions}</pre></div>}
        </CardContent></Card>

        {status && <p role="status" className="text-sm text-muted-foreground">{status}</p>}
        {install.error instanceof Error && <p role="alert" className="text-sm text-destructive">{install.error.message}</p>}
        {uninstall.error instanceof Error && <p role="alert" className="text-sm text-destructive">{uninstall.error.message}</p>}
      </div>
    </main>
  );
}
