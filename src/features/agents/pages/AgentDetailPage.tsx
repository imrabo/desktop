import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useAgents, useDeleteAgentMutation, useSaveAgentMutation } from "../hooks/useAgents";
import { getAgent } from "../services/agentService";
import { useModels } from "@/features/models/hooks/useModels";
import { useTools } from "@/features/tools/hooks/useTools";
import { listInstalledConnectors } from "@/features/catalog/services/connectorRuntime";
import { useSettings } from "@/features/settings/hooks/useSettings";
import type { Agent } from "../types/agent.types";

const DEFAULT_AGENT: Agent = {
  id: "new",
  name: "",
  description: "",
  model: "default",
  enabledTools: [],
  enabledConnectorToolIds: [],
  enabled: true,
  instructions: "",
  systemPrompt: "",
  useGlobalSystemPrompt: true,
  memoryMode: "hybrid",
  maxIterations: 4,
  maxDelegationDepth: 0,
  maxToolRounds: 4,
  maxToolCalls: 8,
  timeoutSeconds: 120,
};

export default function AgentDetailPage() {
  const { agentId } = useParams();
  const isNew = agentId === "new";
  const id = isNew ? undefined : decodeURIComponent(agentId ?? "");
  const navigate = useNavigate();
  const agentQuery = useQuery({ queryKey: ["agents", id], queryFn: () => getAgent(id!), enabled: !!id });
  const agentsQuery = useAgents();
  const modelsQuery = useModels();
  const toolsQuery = useTools();
  const connectorsQuery = useQuery({ queryKey: ["installed-connectors"], queryFn: listInstalledConnectors });
  const { settings, update: updateSettings } = useSettings();
  const saveMutation = useSaveAgentMutation();
  const deleteMutation = useDeleteAgentMutation();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [modelProfileId, setModelProfileId] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [instructions, setInstructions] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [useGlobalSystemPrompt, setUseGlobalSystemPrompt] = useState(true);
  const [capabilities, setCapabilities] = useState("");
  const [memoryMode, setMemoryMode] = useState<"shared" | "isolated" | "hybrid">("hybrid");
  const [enabledToolIds, setEnabledToolIds] = useState<string[]>([]);
  const [enabledConnectorToolIds, setEnabledConnectorToolIds] = useState<string[]>([]);
  const [requiredConnectorIds, setRequiredConnectorIds] = useState<string[]>([]);
  const [optionalConnectorIds, setOptionalConnectorIds] = useState<string[]>([]);
  const [maxToolRounds, setMaxToolRounds] = useState(4);
  const [maxToolCalls, setMaxToolCalls] = useState(8);
  const [maxDelegationDepth, setMaxDelegationDepth] = useState(0);
  const [timeoutSeconds, setTimeoutSeconds] = useState(120);
  const [status, setStatus] = useState("");

  const current = agentQuery.data ?? (isNew ? DEFAULT_AGENT : undefined);
  const toolItems = toolsQuery.data ?? [];
  const builtinTools = useMemo(() => toolItems.filter((tool) => tool.source !== "connector"), [toolItems]);
  const connectorTools = useMemo(() => toolItems.filter((tool) => tool.source === "connector"), [toolItems]);
  const availableConnectors = connectorsQuery.data ?? [];
  const active = !!current && (settings?.selectedAgentId ?? "default") === current.id;

  useEffect(() => {
    if (!current) return;
    setName(current.name);
    setDescription(current.description);
    setModelProfileId(current.modelProfileId ?? "");
    setEnabled(current.enabled !== false);
    setInstructions(current.instructions ?? "");
    setSystemPrompt(current.systemPrompt ?? "");
    setUseGlobalSystemPrompt(current.useGlobalSystemPrompt ?? true);
    setCapabilities((current.capabilities ?? []).join(", "));
    setMemoryMode(current.memoryMode ?? "hybrid");
    setEnabledToolIds(current.enabledTools ?? []);
    setEnabledConnectorToolIds(current.enabledConnectorToolIds ?? []);
    setRequiredConnectorIds(current.requiredConnectorIds ?? []);
    setOptionalConnectorIds(current.optionalConnectorIds ?? []);
    setMaxToolRounds(current.maxToolRounds ?? current.maxIterations ?? 4);
    setMaxToolCalls(current.maxToolCalls ?? 8);
    setMaxDelegationDepth(current.maxDelegationDepth ?? 0);
    setTimeoutSeconds(current.timeoutSeconds ?? 120);
  }, [current]);

  function toggleId(list: string[], id: string, enabledState: boolean): string[] {
    return enabledState ? [...new Set([...list, id])] : list.filter((item) => item !== id);
  }

  async function save(makeActive = false) {
    setStatus("");
    try {
      const saved = await saveMutation.mutateAsync({
        id,
        name: name.trim(),
        description: description.trim(),
        model: modelProfileId || "default",
        modelProfileId: modelProfileId || undefined,
        enabled,
        enabledTools: enabledToolIds,
        enabledConnectorToolIds,
        instructions,
        systemPrompt,
        useGlobalSystemPrompt,
        capabilities: capabilities.split(",").map((item) => item.trim()).filter(Boolean),
        memoryMode,
        requiredConnectorIds,
        optionalConnectorIds,
        maxIterations: maxToolRounds,
        maxToolRounds,
        maxToolCalls,
        maxDelegationDepth,
        timeoutSeconds,
        builtinDependencies: enabledToolIds,
        version: current?.version ?? "1.0.0",
        marketplaceManaged: current?.marketplaceManaged ?? false,
        catalogId: current?.catalogId,
      });
      if (makeActive) await updateSettings({ selectedAgentId: saved.id });
      await agentsQuery.refetch();
      setStatus(makeActive ? "Agent saved and selected for new chat requests." : "Agent settings saved.");
      if (isNew) navigate(`/agents/${encodeURIComponent(saved.id)}`, { replace: true });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to save agent.");
    }
  }

  async function remove() {
    if (!id || id === "default" || !window.confirm("Delete this agent?")) return;
    try {
      await deleteMutation.mutateAsync(id);
      if (settings?.selectedAgentId === id) await updateSettings({ selectedAgentId: "default" });
      navigate("/agents");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to delete agent.");
    }
  }

  if (agentQuery.isLoading || modelsQuery.isLoading || toolsQuery.isLoading || connectorsQuery.isLoading || !settings) {
    return <main className="flex h-full items-center justify-center"><p className="text-sm text-muted-foreground">Loading agent settings...</p></main>;
  }
  if (!current) return <main className="p-8"><p role="alert" className="text-sm text-destructive">Agent not found.</p><Button className="mt-4" variant="outline" onClick={() => navigate("/agents")}>Back to agents</Button></main>;

  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-6 p-6 md:p-8">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/agents")} aria-label="Back to agents"><ArrowLeft className="size-4" /></Button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-semibold">{isNew ? "Create agent" : current.name}</h1>{active && <Badge>Active</Badge>}{current.marketplaceManaged && <Badge variant="secondary">Marketplace</Badge>}</div>
            <p className="text-sm text-muted-foreground">Full agent configuration: model, prompts, permissions, tools, memory, and execution.</p>
          </div>
          <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{enabled ? "Enabled" : "Disabled"}</span><Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Enable agent" /></div>
        </div>

        <Card>
          <CardHeader><CardTitle>Identity and model</CardTitle><CardDescription>Choose the agent name, purpose, and model profile.</CardDescription></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><label htmlFor="agent-name" className="text-sm font-medium">Name</label><Input id="agent-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} /></div>
            <div className="space-y-2"><label htmlFor="agent-model" className="text-sm font-medium">Model profile</label><select id="agent-model" value={modelProfileId} onChange={(event) => setModelProfileId(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Use active model</option>{(modelsQuery.data ?? []).filter((model) => model.enabled).map((model) => <option key={model.id} value={model.id}>{model.displayName} ({model.modelId})</option>)}</select></div>
            <div className="space-y-2 sm:col-span-2"><label htmlFor="agent-description" className="text-sm font-medium">Description</label><Textarea id="agent-description" value={description} onChange={(event) => setDescription(event.target.value)} className="min-h-20" /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>System instructions and prompts</CardTitle><CardDescription>Global prompt can be inherited, with additional agent-specific instructions and a system prompt.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border p-3"><div><p className="text-sm font-medium">Use global system prompt</p><p className="text-xs text-muted-foreground">Controlled in Settings → Prompts & Runtime.</p></div><Switch checked={useGlobalSystemPrompt} onCheckedChange={setUseGlobalSystemPrompt} /></div>
            <div className="space-y-2"><label htmlFor="agent-instructions" className="text-sm font-medium">Instructions</label><Textarea id="agent-instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} className="min-h-36 font-mono text-sm" placeholder="Describe the agent's role, process, and constraints." /></div>
            <div className="space-y-2"><label htmlFor="agent-system-prompt" className="text-sm font-medium">Agent system prompt</label><Textarea id="agent-system-prompt" value={systemPrompt} onChange={(event) => setSystemPrompt(event.target.value)} className="min-h-36 font-mono text-sm" placeholder="Optional role-specific system prompt." /></div>
            <div className="space-y-2"><label htmlFor="agent-capabilities" className="text-sm font-medium">Capabilities (comma-separated)</label><Input id="agent-capabilities" value={capabilities} onChange={(event) => setCapabilities(event.target.value)} placeholder="research, coding, analysis" /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Built-in tool permissions</CardTitle><CardDescription>Global tool enablement is managed on each tool's detail page. This list controls which enabled tools this agent may use.</CardDescription></CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {builtinTools.map((tool) => <label key={tool.id} className="flex items-start gap-2 rounded-lg border p-3"><input type="checkbox" checked={enabledToolIds.includes(tool.id)} disabled={!tool.available || !tool.enabled} onChange={(event) => setEnabledToolIds((currentIds) => toggleId(currentIds, tool.id, event.target.checked))} className="mt-1" /><span className="min-w-0"><span className="block text-sm font-medium">{tool.name}</span><span className="block text-xs text-muted-foreground">{tool.enabled ? tool.description : tool.available ? "Enable this tool from its detail page first." : tool.availabilityReason}</span></span></label>)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Connector dependencies and tools</CardTitle><CardDescription>Select installed connectors and specific connector functions available to this agent.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {availableConnectors.map((connector) => (
                <div key={connector.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{connector.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {connector.connected && connector.enabled ? "Connected and enabled" : "Connect and enable from connector detail first"} · {connector.enabledToolNames.length} functions enabled
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={requiredConnectorIds.includes(connector.id)}
                        disabled={!connector.connected || !connector.enabled}
                        onChange={(event) => {
                          setRequiredConnectorIds((ids) => toggleId(ids, connector.id, event.target.checked));
                          if (event.target.checked) setOptionalConnectorIds((ids) => ids.filter((item) => item !== connector.id));
                        }}
                      />
                      Required
                    </label>
                    <label className="flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={optionalConnectorIds.includes(connector.id)}
                        disabled={!connector.connected || !connector.enabled}
                        onChange={(event) => {
                          setOptionalConnectorIds((ids) => toggleId(ids, connector.id, event.target.checked));
                          if (event.target.checked) setRequiredConnectorIds((ids) => ids.filter((item) => item !== connector.id));
                        }}
                      />
                      Optional
                    </label>
                  </div>
                </div>
              ))}
              {availableConnectors.length === 0 && <p className="text-sm text-muted-foreground">Install and connect connectors from the Connectors page first.</p>}
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-medium">Allowed connector functions</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {connectorTools.map((tool) => <label key={tool.id} className="flex items-start gap-2 rounded-lg border p-3"><input type="checkbox" checked={enabledConnectorToolIds.includes(tool.id)} disabled={!tool.available || !tool.enabled || !(requiredConnectorIds.includes(tool.connectorId ?? "") || optionalConnectorIds.includes(tool.connectorId ?? ""))} onChange={(event) => setEnabledConnectorToolIds((ids) => toggleId(ids, tool.id, event.target.checked))} className="mt-1" /><span className="min-w-0"><span className="block text-sm font-medium">{tool.name}</span><span className="block text-xs text-muted-foreground">{tool.description}</span></span></label>)}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Memory and execution limits</CardTitle><CardDescription>Control this agent's memory behavior and request budget.</CardDescription></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2"><label htmlFor="agent-memory" className="text-sm font-medium">Memory mode</label><select id="agent-memory" value={memoryMode} onChange={(event) => setMemoryMode(event.target.value as typeof memoryMode)} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="shared">Shared</option><option value="isolated">Isolated</option><option value="hybrid">Hybrid</option></select></div>
            <div className="space-y-2"><label htmlFor="agent-tool-rounds" className="text-sm font-medium">Maximum tool rounds</label><Input id="agent-tool-rounds" type="number" min={1} max={8} value={maxToolRounds} onChange={(event) => setMaxToolRounds(Number(event.target.value))} /></div>
            <div className="space-y-2"><label htmlFor="agent-tool-calls" className="text-sm font-medium">Maximum tool calls</label><Input id="agent-tool-calls" type="number" min={1} max={16} value={maxToolCalls} onChange={(event) => setMaxToolCalls(Number(event.target.value))} /></div>
            <div className="space-y-2"><label htmlFor="agent-timeout" className="text-sm font-medium">Timeout (seconds)</label><Input id="agent-timeout" type="number" min={5} max={600} value={timeoutSeconds} onChange={(event) => setTimeoutSeconds(Number(event.target.value))} /></div>
            <div className="space-y-2"><label htmlFor="agent-delegation" className="text-sm font-medium">Delegation depth</label><Input id="agent-delegation" type="number" min={0} max={5} value={maxDelegationDepth} onChange={(event) => setMaxDelegationDepth(Number(event.target.value))} /><p className="text-xs text-muted-foreground">Nested sub-agent calls remain bounded by the runtime.</p></div>
          </CardContent>
        </Card>

        {status && <p role="status" className="text-sm text-muted-foreground">{status}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>{!isNew && id !== "default" && <Button variant="destructive" onClick={() => void remove()} disabled={deleteMutation.isPending}><Trash2 className="mr-2 size-4" />Delete agent</Button>}</div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void save(false)} disabled={saveMutation.isPending || !name.trim()}>Save changes</Button>
            <Button onClick={() => void save(true)} disabled={saveMutation.isPending || !name.trim()}><Check className="mr-2 size-4" />Save and set active</Button>
          </div>
        </div>
      </div>
    </main>
  );
}
