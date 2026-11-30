import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Bot, Play, Plus, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { CatalogPanel } from "@/features/catalog/CatalogPanel";
import { listInstalledConnectors } from "@/features/catalog/services/connectorRuntime";
import type { InstalledConnector } from "@/features/catalog/types/catalog.types";
import { useBuiltinTools } from "@/features/tools/hooks/useBuiltinTools";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CommonGrid } from "@/components/common/CommonGrid";

import { AgentsCard } from "../components/AgentsCard";
import { useAgents, useDeleteAgentMutation, useSaveAgentMutation } from "../hooks/useAgents";
import { runAgent } from "../services/agentRuntime";
import type { Agent } from "../types/agent.types";

export default function AgentsPage() {
  const navigate = useNavigate();
  const { agents, isLoading, error, refetch } = useAgents();
  const save = useSaveAgentMutation();
  const remove = useDeleteAgentMutation();

  const { data: builtinTools = [] } = useBuiltinTools();
  const connectorsQuery = useQuery({
    queryKey: ["installed-connectors"],
    queryFn: listInstalledConnectors,
  });
  const installedConnectors: InstalledConnector[] = connectorsQuery.data ?? [];

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [enabledToolIds, setEnabledToolIds] = useState<string[]>([]);
  const [selectedConnectorIds, setSelectedConnectorIds] = useState<string[]>([]);
  const [runPrompt, setRunPrompt] = useState("");
  const [runOutput, setRunOutput] = useState("");
  const [selectedRunAgent, setSelectedRunAgent] = useState("default");

  const execute = useMutation({
    mutationFn: () => runAgent({
      agentId: selectedRunAgent,
      prompt: runPrompt.trim(),
    }),
    onSuccess: (result) => setRunOutput(result.message.content),
  });

  useEffect(() => {
    if (agents.length > 0 && !agents.some((agent) => agent.id === selectedRunAgent)) {
      setSelectedRunAgent(agents.find((agent) => agent.enabled !== false)?.id ?? agents[0].id);
    }
  }, [agents, selectedRunAgent]);

  const filteredAgents = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return agents;
    return agents.filter((agent) =>
      [agent.name, agent.description, agent.model].some((field) => field?.toLowerCase().includes(value)),
    );
  }, [agents, search]);

  function resetForm() {
    setEditing(null);
    setName("");
    setDescription("");
    setEnabledToolIds([]);
    setSelectedConnectorIds([]);
    save.reset();
  }

  function openCreateDialog() {
    setEditing(null);
    setName("");
    setDescription("");
    setEnabledToolIds(builtinTools.filter((tool) => tool.available && tool.enabled).map((tool) => tool.id));
    setSelectedConnectorIds([]);
    save.reset();
    setDialogOpen(true);
  }

  function openEditDialog(agent: Agent) {
    setEditing(agent);
    setName(agent.name);
    setDescription(agent.description);
    setEnabledToolIds(
      agent.id === "default" && !(agent.enabledTools?.length)
        ? builtinTools.filter((tool) => tool.available && tool.enabled).map((tool) => tool.id)
        : agent.enabledTools ?? [],
    );
    setSelectedConnectorIds([
      ...(agent.requiredConnectorIds ?? []),
      ...(agent.optionalConnectorIds ?? []),
    ]);
    save.reset();
    setDialogOpen(true);
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requiredConnectorIds = editing?.requiredConnectorIds ?? [];
    save.mutate({
      id: editing?.id,
      name: name.trim(),
      description: description.trim(),
      model: editing?.model ?? "default",
      enabledTools: enabledToolIds,
      requiredConnectorIds,
      optionalConnectorIds: selectedConnectorIds.filter((id) => !requiredConnectorIds.includes(id)),
      enabled: editing?.enabled ?? true,
      instructions: editing?.instructions ?? "",
      capabilities: editing?.capabilities ?? [],
      builtinDependencies: editing?.builtinDependencies ?? [],
      memoryMode: editing?.memoryMode ?? "hybrid",
      maxIterations: editing?.maxIterations ?? 4,
      maxDelegationDepth: editing?.maxDelegationDepth ?? 1,
      timeoutSeconds: editing?.timeoutSeconds ?? 120,
      version: editing?.version ?? "1.0.0",
      marketplaceManaged: editing?.marketplaceManaged ?? false,
      catalogId: editing?.catalogId,
    }, {
      onSuccess: () => {
        setDialogOpen(false);
        resetForm();
      },
    });
  }

  function handleDelete(agent: Agent) {
    if (agent.id === "default" || remove.isPending) return;
    if (window.confirm(`Are you sure you want to delete "${agent.name}"?`)) {
      remove.mutate(agent.id);
    }
  }

  const saveError = save.error instanceof Error ? save.error.message : null;
  const removeError = remove.error instanceof Error ? remove.error.message : null;

  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto w-full max-w-7xl space-y-6 p-6 md:p-8">
        <CatalogPanel kind="agents" />

        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Sub-agents</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Install specialist agents or configure your own tools and connector access.
            </p>
          </div>
          <Button onClick={openCreateDialog}>
            <Plus className="mr-2 size-4" />
            Add Agent
          </Button>
        </header>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search sub-agents..."
              className="pl-9"
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {filteredAgents.length} {filteredAgents.length === 1 ? "agent" : "agents"}
          </p>
        </div>

        {error instanceof Error && (
          <div role="alert" className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-destructive">{error.message}</p>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>Retry</Button>
          </div>
        )}
        {(saveError || removeError) && (
          <p role="alert" className="text-sm text-destructive">{saveError ?? removeError}</p>
        )}

        <CommonGrid
          items={filteredAgents}
          getKey={(agent) => agent.id}
          renderItem={(agent) => (
            <AgentsCard
              agent={agent}
              onEdit={openEditDialog}
              onDelete={handleDelete}
              onView={(selectedAgent) => navigate(`/agents/${selectedAgent.id}`)}
            />
          )}
          loading={isLoading}
          loadingCount={8}
          columns={{ default: 1, sm: 2, lg: 3, xl: 4 }}
          gap={4}
          emptyIcon={<Bot className="size-6" />}
          emptyTitle={search ? "No agents found" : "No agents yet"}
          emptyDescription={search ? "Try another search." : "Create or install a specialist agent to get started."}
          emptyAction={!search ? (
            <Button onClick={openCreateDialog}><Plus className="mr-2 size-4" />Create Agent</Button>
          ) : undefined}
        />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Play className="size-4" />
              Run an Agent
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Run a task with the selected agent and its configured tool permissions.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select value={selectedRunAgent} onValueChange={(value) => { if (value) setSelectedRunAgent(value); }}>
              <SelectTrigger><SelectValue placeholder="Select an agent" /></SelectTrigger>
              <SelectContent>
                {agents.filter((agent) => agent.enabled !== false).map((agent) => (
                  <SelectItem key={agent.id} value={agent.id}>{agent.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Textarea
              value={runPrompt}
              onChange={(event) => setRunPrompt(event.target.value)}
              placeholder="Give this agent a task..."
              aria-label="Agent task"
              className="min-h-28"
            />
            <Button
              disabled={!runPrompt.trim() || execute.isPending || !agents.some((agent) => agent.id === selectedRunAgent && agent.enabled !== false)}
              onClick={() => { setRunOutput(""); execute.mutate(); }}
            >
              <Play className="mr-2 size-4" />
              {execute.isPending ? "Running..." : "Run Agent"}
            </Button>
            {execute.error instanceof Error && <p role="alert" className="text-sm text-destructive">{execute.error.message}</p>}
            {runOutput && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Execution Output</h3>
                <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border bg-muted/30 p-4 text-sm">{runOutput}</pre>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[650px]">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Agent" : "Create Agent"}</DialogTitle>
            <DialogDescription>
              Configure the agent instructions, built-in tools, and connector dependencies.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="agent-name" className="text-sm font-medium">Agent Name</label>
              <Input id="agent-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter agent name" maxLength={100} />
            </div>

            <div className="space-y-2">
              <label htmlFor="agent-description" className="text-sm font-medium">Instructions and Purpose</label>
              <Textarea
                id="agent-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe what this agent should do..."
                className="min-h-32"
              />
            </div>

            <section className="space-y-3 rounded-lg border p-3">
              <div>
                <h3 className="text-sm font-medium">Allowed built-in tools</h3>
                <p className="text-xs text-muted-foreground">
                  An agent can use only the tools selected here and enabled globally on the Tools page.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {builtinTools.filter((tool) => tool.available).map((tool) => (
                  <label key={tool.id} className="flex items-start gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted/50">
                    <input
                      type="checkbox"
                      checked={enabledToolIds.includes(tool.id)}
                      disabled={!tool.enabled}
                      onChange={(event) => setEnabledToolIds((current) =>
                        event.target.checked
                          ? [...new Set([...current, tool.id])]
                          : current.filter((id) => id !== tool.id)
                      )}
                      className="mt-0.5"
                    />
                    <span className="min-w-0">
                      <span className="block font-medium">{tool.name}</span>
                      <span className="block text-xs text-muted-foreground">{tool.description}</span>
                      {!tool.enabled && <span className="block text-[11px] text-muted-foreground">Enable this tool in Tools first.</span>}
                    </span>
                  </label>
                ))}
              </div>
            </section>

            <section className="space-y-3 rounded-lg border p-3">
              <div>
                <h3 className="text-sm font-medium">Connector dependencies</h3>
                <p className="text-xs text-muted-foreground">
                  Only connected and enabled connectors selected here will be exposed to this agent.
                </p>
              </div>
              {connectorsQuery.isLoading ? (
                <p className="text-xs text-muted-foreground">Loading installed connectors...</p>
              ) : installedConnectors.length === 0 ? (
                <p className="text-xs text-muted-foreground">Install a connector from the Connectors page first.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {installedConnectors.map((connector) => (
                    <label key={connector.id} className="flex items-start gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={selectedConnectorIds.includes(connector.id)}
                        disabled={!connector.connected || !connector.enabled}
                        onChange={(event) => setSelectedConnectorIds((current) =>
                          event.target.checked
                            ? [...new Set([...current, connector.id])]
                            : current.filter((id) => id !== connector.id)
                        )}
                        className="mt-0.5"
                      />
                      <span className="min-w-0">
                        <span className="block font-medium">{connector.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {connector.runtimeTools.length} tools · {connector.connected && connector.enabled ? "Ready" : "Connect and enable first"}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </section>

            {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" disabled={save.isPending} onClick={() => { setDialogOpen(false); resetForm(); }}>Cancel</Button>
              <Button type="submit" disabled={!name.trim() || save.isPending}>
                {save.isPending ? "Saving..." : editing ? "Update Agent" : "Create Agent"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
