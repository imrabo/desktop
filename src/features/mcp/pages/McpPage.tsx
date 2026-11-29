import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { deleteMcpServer, listMcpServers, saveMcpServer, connectMcpServer } from "../services/mcpService";
import type { McpTransport } from "../types/mcp.types";
export default function McpPage() {
  const client = useQueryClient(); const query = useQuery({ queryKey: ["mcp-servers"], queryFn: listMcpServers });
  const [name, setName] = useState(""); const [endpoint, setEndpoint] = useState(""); const [transport, setTransport] = useState<McpTransport>("http");
  const save = useMutation({ mutationFn: () => saveMcpServer({ name: name.trim(), endpoint: endpoint.trim(), transport, connected: false, toolCount: 0 }), onSuccess: async () => { setName(""); setEndpoint(""); await client.invalidateQueries({ queryKey: ["mcp-servers"] }); } });
  const remove = useMutation({ mutationFn: deleteMcpServer, onSuccess: () => client.invalidateQueries({ queryKey: ["mcp-servers"] }) });
  const connect = useMutation({ mutationFn: connectMcpServer });
  return <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
    <header><h1 className="text-2xl font-semibold">MCP servers</h1><p className="text-sm text-muted-foreground">Configure Model Context Protocol server endpoints.</p></header>
    <Card><CardHeader><CardTitle>Add server</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-2">
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Server name" aria-label="Server name"/>
      <Input value={endpoint} onChange={(e) => setEndpoint(e.target.value)} placeholder="https://localhost:port/mcp" aria-label="Server endpoint"/>
      <select className="h-9 rounded-md border bg-background px-3 text-sm" value={transport} onChange={(e) => setTransport(e.target.value as McpTransport)}><option value="http">HTTP</option><option value="stdio">STDIO (native runtime required)</option></select>
      <Button disabled={!name.trim() || (transport === "http" && !endpoint.trim()) || save.isPending} onClick={() => save.mutate()}>Add server</Button>
      {save.error && <p role="alert" className="text-sm text-destructive md:col-span-2">{save.error.message}</p>}
    </CardContent></Card>
    {query.isLoading ? <p>Loading servers…</p> : query.error ? <p role="alert">{query.error.message}</p> : <div className="space-y-3">{(query.data ?? []).map((server) => <Card key={server.id}><CardHeader><CardTitle>{server.name}</CardTitle></CardHeader><CardContent className="flex flex-wrap items-center justify-between gap-3"><span className="break-all text-sm text-muted-foreground">{server.endpoint ?? "STDIO process"}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={connect.isPending} onClick={() => connect.mutate(server.id)}>Connect</Button><Button size="sm" variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(server.id)}>Delete</Button></div></CardContent></Card>)}</div>}
    {connect.error && <p role="alert" className="text-sm text-destructive">{connect.error.message}</p>}{remove.error && <p role="alert" className="text-sm text-destructive">{remove.error.message}</p>}
  </main>;
}
