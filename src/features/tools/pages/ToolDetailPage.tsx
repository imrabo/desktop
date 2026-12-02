import { useNavigate, useParams } from "react-router-dom";
import { useTools, useSetToolEnabled } from "../hooks/useTools";
import { ArrowLeft, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

export default function ToolDetailPage() {
  const { toolId = "" } = useParams();
  const id = decodeURIComponent(toolId);
  const navigate = useNavigate();
  const tools = useTools();
  const toggle = useSetToolEnabled();
  const tool = tools.data?.find((item) => item.id === id);

  if (tools.isLoading) return <main className="flex h-full items-center justify-center"><p className="text-sm text-muted-foreground">Loading tool...</p></main>;
  if (!tool) return <main className="p-8"><p role="alert" className="text-sm text-destructive">Tool not found.</p><Button className="mt-4" variant="outline" onClick={() => navigate("/tools")}>Back to tools</Button></main>;

  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-6 p-6 md:p-8">
        <div className="flex items-center gap-3"><Button variant="ghost" size="icon" onClick={() => navigate("/tools")} aria-label="Back to tools"><ArrowLeft className="size-4" /></Button><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Wrench className="size-5" /><h1 className="text-2xl font-semibold">{tool.name}</h1>{tool.enabled && <Badge>Active</Badge>}{!tool.available && <Badge variant="secondary">Unavailable</Badge>}</div><p className="text-sm text-muted-foreground">Tool details and global availability controls.</p></div></div>
        <Card>
          <CardHeader><CardTitle>Overview</CardTitle><CardDescription>{tool.description}</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-muted-foreground">Tool ID</p><p className="mt-1 break-all font-mono text-xs">{tool.id}</p></div><div><p className="text-xs text-muted-foreground">Category</p><p className="mt-1 text-sm">{tool.category}</p></div><div><p className="text-xs text-muted-foreground">Permission</p><p className="mt-1 text-sm">{tool.permission}</p></div><div><p className="text-xs text-muted-foreground">Source</p><p className="mt-1 text-sm">{tool.connectorId === "imrabo-core" ? "ImRabo core connector" : `Connector: ${tool.connectorId}`}</p></div></div>
            <div className="flex items-center justify-between gap-4 rounded-lg border p-4"><div><p className="text-sm font-medium">Available to AI</p><p className="text-xs text-muted-foreground">{tool.available ? "The selected model may call this function when tool calling is enabled." : tool.availabilityReason ?? "This tool is not available in the current runtime."}</p></div><Switch checked={tool.enabled} disabled={!tool.available || toggle.isPending} onCheckedChange={(enabled) => toggle.mutate({ id, enabled })} aria-label="Enable tool" /></div>
            {toggle.error instanceof Error && <p role="alert" className="text-sm text-destructive">{toggle.error.message}</p>}
          </CardContent>
        </Card>
        <Card><CardHeader><CardTitle>Function schema</CardTitle><CardDescription>JSON Schema sent to compatible model APIs when this tool is enabled.</CardDescription></CardHeader><CardContent><pre className="max-h-[32rem] overflow-auto rounded-lg border bg-muted/30 p-4 text-xs">{JSON.stringify(tool.parameters, null, 2)}</pre></CardContent></Card>
      </div>
    </main>
  );
}
