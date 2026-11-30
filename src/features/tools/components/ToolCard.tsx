import { Wrench } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import type { BuiltinToolDefinition } from "../types/tool.types";

interface Props {
  tool: BuiltinToolDefinition;
  pending?: boolean;
  onToggle: (enabled: boolean) => void;
  onSelect: () => void;
}
export function ToolCard({ tool, pending = false, onToggle, onSelect }: Props) {
  return (
    <Card className="flex min-w-0 flex-col transition-colors hover:border-primary/30">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <button type="button" onClick={onSelect} className="min-w-0 text-left">
            <CardTitle className="flex items-center gap-2 text-base">
              <Wrench className="size-4 shrink-0" />
              <span className="truncate">{tool.name}</span>
            </CardTitle>
            <CardDescription className="mt-1">{tool.category} · {tool.permission}</CardDescription>
          </button>
          <Switch checked={tool.enabled} disabled={pending || !tool.available} onCheckedChange={onToggle} aria-label={`Enable ${tool.name}`} />
        </div>
      </CardHeader>
      <CardContent className="mt-auto space-y-2">
        <p className="text-sm text-muted-foreground">{tool.description}</p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {!tool.available ? "Unavailable" : tool.enabled ? "Enabled for AI" : "Disabled"}
          </span>
          <button type="button" onClick={onSelect} className="text-xs font-medium text-primary hover:underline">Details</button>
        </div>
      </CardContent>
    </Card>
  );
}
