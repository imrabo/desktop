import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useCatalog } from "../hooks/useCatalog";
import { getConnectorSecretRef } from "../services/connectorRuntime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Plug, ShieldCheck, Trash2 } from "lucide-react";

export default function ConnectorDetailPage() {
  const { connectorId = "" } = useParams();
  const id = decodeURIComponent(connectorId);
  const navigate = useNavigate();
  const [credential, setCredential] = useState("");
  const [status, setStatus] = useState("");
  const { catalog, connectorConfig, install, uninstall, connect, toggle, toggleTool, saveCredential } = useCatalog("connectors");
  const entry = useMemo(() => catalog.data?.find((item) => item.id === id), [catalog.data, id]);
  const connector = connectorConfig.data?.find((item) => item.id === id);
  const manifest = connector?.manifest;
  const auth = (manifest?.auth ?? manifest?.authentication ?? {}) as Record<string, unknown>;
  const authType = String(auth.type ?? "none");
  const needsCredential = ["bearer", "apiKey"].includes(authType);
  const secretRef = manifest ? getConnectorSecretRef(manifest) : "";

  async function installConnector() {
    if (!entry) return;
    setStatus("");
    try {
      await install.mutateAsync({ entry, category: entry.category });
      setStatus("Connector installed. Configure credentials if required, then connect it.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not install connector.");
    }
  }
  async function saveSecret() {
    setStatus("");
    try {
      await saveCredential.mutateAsync({ secretRef, value: credential });
      setCredential("");
      setStatus("Credential saved in the OS credential vault.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save credential.");
    }
  }
  async function connectNow() {
    setStatus("");
    try {
      await connect.mutateAsync(id);
      setStatus("Connector connected and tools discovered.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not connect connector.");
    }
  }

  if (catalog.isLoading || connectorConfig.isLoading) return <main className="flex h-full items-center justify-center"><p className="text-sm text-muted-foreground">Loading connector...</p></main>;
  if (!entry) return <main className="p-8"><p role="alert" className="text-sm text-destructive">Connector not found in the official registry.</p><Button className="mt-4" variant="outline" onClick={() => navigate("/connectors")}>Back to connectors</Button></main>;

  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-6 p-6 md:p-8">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/connectors")} aria-label="Back to connectors"><ArrowLeft className="size-4" /></Button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><Plug className="size-5" /><h1 className="text-2xl font-semibold">{entry.name}</h1>{connector?.connected && connector.enabled && <Badge>Active</Badge>}{connector && !connector.connected && <Badge variant="secondary">Installed</Badge>}</div>
            <p className="text-sm text-muted-foreground">Connector detail and execution configuration · v{entry.version}</p>
          </div>
        </div>

        <Card>
          <CardHeader><CardTitle>Overview</CardTitle><CardDescription>{entry.description}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2"><Badge variant="outline">{entry.category ?? "Integration"}</Badge><Badge variant="outline">{connector?.manifest.type ?? (connector ? "MCP / API" : "Not installed")}</Badge>{connector?.connected && <Badge variant="outline">{connector.runtimeTools.length} discovered tools</Badge>}</div>
            {!connector ? (
              <Button onClick={() => void installConnector()} disabled={install.isPending}>{install.isPending ? "Installing..." : "Install connector"}</Button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                <div><p className="text-sm font-medium">Connector availability</p><p className="text-xs text-muted-foreground">{connector.connected ? "Connected. Its selected functions can be made available to AI." : "Installed but not connected."}</p></div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">{connector.enabled ? "Enabled" : "Disabled"}</span>
                  <Switch checked={connector.enabled} disabled={!connector.connected || toggle.isPending} onCheckedChange={(enabled) => toggle.mutate({ id, enabled })} aria-label="Enable connector" />
                </div>
              </div>
            )}
            {connector && <div className="flex flex-wrap gap-2"><Button onClick={() => void connectNow()} disabled={connect.isPending}><Plug className="mr-2 size-4" />{connect.isPending ? "Connecting..." : connector.connected ? "Reconnect and refresh tools" : "Connect"}</Button><Button variant="outline" onClick={() => uninstall.mutate(id, { onSuccess: () => navigate("/connectors") })} disabled={uninstall.isPending}><Trash2 className="mr-2 size-4" />Uninstall</Button></div>}
            <a className="text-xs text-primary underline underline-offset-4" href={`https://github.com/imrabo/connectors/blob/main/${entry.manifest}`} target="_blank" rel="noreferrer">View official connector manifest</a>
          </CardContent>
        </Card>

        {connector && needsCredential && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" />Credentials</CardTitle><CardDescription>{authType === "apiKey" ? "API key" : "Bearer token"} is stored in the operating system credential vault and is not written into connector JSON configuration.</CardDescription></CardHeader>
            <CardContent className="flex flex-col gap-2 sm:flex-row">
              <Input type="password" autoComplete="new-password" value={credential} onChange={(event) => setCredential(event.target.value)} placeholder="Enter connector credential" />
              <Button variant="outline" disabled={!credential.trim() || saveCredential.isPending} onClick={() => void saveSecret()}>Save credential</Button>
            </CardContent>
          </Card>
        )}

        {connector?.connected && (
          <Card>
            <CardHeader><CardTitle>Connector functions</CardTitle><CardDescription>Enable only the functions ImRabo should send to models. These switches are also reflected in the Tools overview.</CardDescription></CardHeader>
            <CardContent className="space-y-2">
              {connector.runtimeTools.map((tool) => (
                <div key={tool.name} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0"><p className="text-sm font-medium">{tool.name}</p><p className="text-xs text-muted-foreground">{tool.description || "No description provided."}</p></div>
                  <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{connector.enabledToolNames.includes(tool.name) ? "Active" : "Disabled"}</span><Switch checked={connector.enabledToolNames.includes(tool.name)} disabled={toggleTool.isPending} onCheckedChange={(enabled) => toggleTool.mutate({ connectorId: id, toolName: tool.name, enabled })} aria-label={`Enable ${tool.name}`} /></div>
                </div>
              ))}
              {!connector.enabled && <p className="text-xs text-muted-foreground">The connector is globally disabled. Enable the connector above to expose its selected functions to AI.</p>}
            </CardContent>
          </Card>
        )}

        {(status || install.error || connect.error || toggle.error || toggleTool.error || saveCredential.error) && <p role="status" className="text-sm text-muted-foreground">{status || [install.error, connect.error, toggle.error, toggleTool.error, saveCredential.error].find(Boolean)?.message}</p>}
      </div>
    </main>
  );
}
