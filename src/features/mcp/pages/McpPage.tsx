import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useMcp } from "../hooks/useMcp";
import type { McpTransport } from "../types/mcp.types";

export default function McpPage() {
  const mcp = useMcp();
  const [name, setName] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [transport, setTransport] = useState<McpTransport>("http");

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <header>
        <h1 className="text-2xl font-semibold">MCP servers</h1>
        <p className="text-sm text-muted-foreground">Configure Model Context Protocol server endpoints.</p>
      </header>
      <Card>
        <CardHeader><CardTitle>Add server</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Server name" aria-label="Server name" />
          <Input value={endpoint} onChange={(event) => setEndpoint(event.target.value)} placeholder="https://server.example/mcp" aria-label="Server endpoint" />
          <select className="h-9 rounded-md border bg-background px-3 text-sm" value={transport} onChange={(event) => setTransport(event.target.value as McpTransport)}>
            <option value="http">HTTP</option>
            <option value="stdio">STDIO (native runtime required)</option>
          </select>
          <Button
            disabled={!name.trim() || (transport === "http" && !endpoint.trim()) || mcp.save.isPending}
            onClick={() => mcp.save.mutate({ name: name.trim(), endpoint: endpoint.trim(), transport, connected: false, toolCount: 0 }, {
              onSuccess: () => { setName(""); setEndpoint(""); },
            })}
          >Add server</Button>
          {mcp.save.error && <p role="alert" className="text-sm text-destructive md:col-span-2">{mcp.save.error.message}</p>}
        </CardContent>
      </Card>
      {mcp.isLoading ? <p>Loading servers…</p> : mcp.error ? <p role="alert">{mcp.error.message}</p> : (
        <div className="space-y-3">
          {mcp.servers.map((server) => (
            <Card key={server.id}>
              <CardHeader><CardTitle>{server.name}</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-3">
                <span className="break-all text-sm text-muted-foreground">{server.endpoint ?? "STDIO process"}</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={mcp.connect.isPending} onClick={() => mcp.connect.mutate(server.id)}>Connect</Button>
                  <Button size="sm" variant="destructive" disabled={mcp.remove.isPending} onClick={() => mcp.remove.mutate(server.id)}>Delete</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {mcp.connect.error && <p role="alert" className="text-sm text-destructive">{mcp.connect.error.message}</p>}
      {mcp.remove.error && <p role="alert" className="text-sm text-destructive">{mcp.remove.error.message}</p>}
    </main>
  );
}
