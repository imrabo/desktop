import { Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ToolConnectorDefinition } from "../types/tool.types";

export function ToolCard({ tool, onSelect }: { tool: ToolConnectorDefinition; onSelect: () => void }) {
  return (
    <button type="button" onClick={onSelect} className="text-left">
      <Card className="h-full min-h-40 transition-colors hover:border-primary/40 hover:bg-muted/20">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="flex min-w-0 items-center gap-2 text-base"><Wrench className="size-4 shrink-0" /><span className="truncate">{tool.name}</span></CardTitle>
            <div className="flex flex-wrap justify-end gap-1">
              {tool.enabled && <Badge>Active</Badge>}
              {!tool.available && <Badge variant="secondary">Unavailable</Badge>}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="line-clamp-3 text-sm text-muted-foreground">{tool.description}</p>
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{tool.category} · {tool.permission}</span>
            <span>Details →</span>
          </div>
        </CardContent>
      </Card>
    </button>
  );
}
