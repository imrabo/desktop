import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bot, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAgents } from "../hooks/useAgents";
import { useSettings } from "@/features/settings/hooks/useSettings";

export default function AgentsPage() {
  const navigate = useNavigate();
  const { agents, isLoading, error, refetch } = useAgents();
  const { settings } = useSettings();
  const [search, setSearch] = useState("");
  const activeId = settings?.selectedAgentId ?? "default";
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return agents.filter((agent) => !query || [agent.name, agent.description, agent.model].some((value) => value?.toLowerCase().includes(query)));
  }, [agents, search]);

  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-6 p-6 md:p-8">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Agents</h1>
            <p className="mt-1 text-sm text-muted-foreground">Configure the primary assistant and your custom agents.</p>
          </div>
          <Button onClick={() => navigate("/agents/new")}><Plus className="mr-2 size-4" />Create agent</Button>
        </header>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => event.stopPropagation()} placeholder="Search agents..." className="pl-9" />
          </div>
          <p className="text-sm text-muted-foreground">{filtered.length} {filtered.length === 1 ? "agent" : "agents"}</p>
        </div>

        {isLoading ? <p className="py-8 text-center text-sm text-muted-foreground">Loading agents...</p> : null}
        {error instanceof Error && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 p-3 text-sm">
            <span className="text-destructive">{error.message}</span>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>Retry</Button>
          </div>
        )}
        {!isLoading && filtered.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((agent) => {
              const active = activeId === agent.id && agent.enabled !== false;
              return (
                <button key={agent.id} type="button" onClick={() => navigate(`/agents/${encodeURIComponent(agent.id)}`)} className="text-left">
                  <article className="flex h-full min-h-44 flex-col rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/20">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <Bot className="size-5 shrink-0 text-muted-foreground" />
                        <h2 className="truncate font-semibold">{agent.name}</h2>
                      </div>
                      {active ? <Badge>Active</Badge> : agent.enabled === false ? <Badge variant="secondary">Disabled</Badge> : null}
                    </div>
                    <p className="mt-3 line-clamp-3 flex-1 text-sm text-muted-foreground">{agent.description || "No description provided."}</p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      <Badge variant="outline">{agent.modelProfileId ? "Custom model" : "Default model"}</Badge>
                      <Badge variant="outline">{agent.enabledTools.length + (agent.enabledConnectorToolIds?.length ?? 0)} tools</Badge>
                      <Badge variant="outline">{(agent.requiredConnectorIds?.length ?? 0) + (agent.optionalConnectorIds?.length ?? 0)} connectors</Badge>
                    </div>
                    <p className="mt-3 text-xs font-medium text-primary">Open agent settings →</p>
                  </article>
                </button>
              );
            })}
          </div>
        )}
        {!isLoading && filtered.length === 0 && (
          <div className="rounded-xl border border-dashed p-10 text-center">
            <Bot className="mx-auto size-8 text-muted-foreground" />
            <h2 className="mt-3 font-medium">No agents found</h2>
            <p className="mt-1 text-sm text-muted-foreground">{search ? "Try another search." : "Create an agent to get started."}</p>
          </div>
        )}
      </div>
    </main>
  );
}
