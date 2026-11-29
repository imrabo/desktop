import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { deleteAgent, listAgents, saveAgent } from "../services/agentService";
import type { Agent } from "../types/agent.types";
import { runAgent } from "../services/agentRuntime";

export default function AgentsPage() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["agents"], queryFn: listAgents });
  const [editing, setEditing] = useState<Agent | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [runPrompt, setRunPrompt] = useState("");
  const [runOutput, setRunOutput] = useState("");
  const [selectedRunAgent, setSelectedRunAgent] = useState("default");
  const execute = useMutation({ mutationFn: () => runAgent({ agentId: selectedRunAgent, prompt: runPrompt }), onSuccess: (result) => setRunOutput(result.message.content) });
  const save = useMutation({
    mutationFn: () => saveAgent({ id: editing?.id, name: name.trim(), description: description.trim(), model: editing?.model ?? "default", enabledTools: editing?.enabledTools ?? [] }),
    onSuccess: async () => { setEditing(null); setName(""); setDescription(""); await client.invalidateQueries({ queryKey: ["agents"] }); },
  });
  const remove = useMutation({ mutationFn: deleteAgent, onSuccess: () => client.invalidateQueries({ queryKey: ["agents"] }) });

  return <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
    <header><h1 className="text-2xl font-semibold">Agents</h1><p className="text-sm text-muted-foreground">Create and manage your desktop agent profiles.</p></header>
    <Card><CardHeader><CardTitle>{editing ? "Edit agent" : "Create agent"}</CardTitle></CardHeader><CardContent className="space-y-3">
      <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Agent name" aria-label="Agent name" />
      <Textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Instructions and purpose" aria-label="Agent description" />
      <div className="flex gap-2"><Button disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Saving…" : "Save agent"}</Button>{editing && <Button variant="outline" onClick={() => { setEditing(null); setName(""); setDescription(""); }}>Cancel</Button>}</div>
      {save.error && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
    </CardContent></Card>
    {query.isLoading ? <p>Loading agents…</p> : query.error ? <p role="alert">{query.error.message}</p> :
      <div className="grid gap-3 md:grid-cols-2">{(query.data ?? []).map((agent) => <Card key={agent.id}><CardHeader><CardTitle>{agent.name}</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">{agent.description}</p><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => { setEditing(agent); setName(agent.name); setDescription(agent.description); }}>Edit</Button>{agent.id !== "default" && <Button size="sm" variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(agent.id)}>Delete</Button>}</div></CardContent></Card>)}</div>}
    <Card><CardHeader><CardTitle>Run an agent</CardTitle></CardHeader><CardContent className="space-y-3"><select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={selectedRunAgent} onChange={(event) => setSelectedRunAgent(event.target.value)}>{(query.data ?? []).map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select><Textarea value={runPrompt} onChange={(event) => setRunPrompt(event.target.value)} placeholder="Give this agent a task…" aria-label="Agent task"/><Button disabled={!runPrompt.trim() || execute.isPending} onClick={() => { setRunOutput(""); execute.mutate(); }}>{execute.isPending ? "Running…" : "Run agent"}</Button>{execute.error && <p role="alert" className="text-sm text-destructive">{execute.error.message}</p>}{runOutput && <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md border p-3 text-sm">{runOutput}</pre>}</CardContent></Card>
    {remove.error && <p role="alert" className="text-sm text-destructive">{remove.error.message}</p>}
  </main>;
}
