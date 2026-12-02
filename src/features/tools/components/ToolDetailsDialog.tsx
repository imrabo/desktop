import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import type { ToolConnectorDefinition } from "../types/tool.types";

interface Props {
  tool: ToolConnectorDefinition | null;
  open: boolean;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onToggle: (enabled: boolean) => void;
}
export function ToolDetailsDialog({ tool, open, pending = false, onOpenChange, onToggle }: Props) {
  if (!tool) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{tool.name}</DialogTitle>
          <DialogDescription>{tool.description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-1">
              <p className="text-sm font-medium">Available to AI</p>
              <p className="text-xs text-muted-foreground">{tool.available ? "The model may request this tool when enabled." : tool.availabilityReason}</p>
            </div>
            <Switch checked={tool.enabled} disabled={pending || !tool.available} onCheckedChange={onToggle} aria-label={`Enable ${tool.name}`} />
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-muted-foreground">Tool ID</dt><dd className="mt-1 font-mono text-xs">{tool.id}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Category</dt><dd className="mt-1">{tool.category}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Permission</dt><dd className="mt-1">{tool.permission}</dd></div>
            <div><dt className="text-xs text-muted-foreground">State</dt><dd className="mt-1">{tool.available ? (tool.enabled ? "Enabled" : "Disabled") : "Unavailable"}</dd></div>
          </dl>
          <div className="space-y-2">
            <p className="text-sm font-medium">Function parameters</p>
            <pre className="max-h-64 overflow-auto rounded-lg border bg-muted/40 p-3 text-xs">{JSON.stringify(tool.parameters, null, 2)}</pre>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
