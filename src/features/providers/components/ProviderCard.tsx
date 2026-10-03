import { Check, Circle, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Provider } from "../types/provider.types";

interface ProviderCardProps {
  provider: Provider;
  active: boolean;
  onActivate: () => void;
}

export function ProviderCard({ provider, active, onActivate }: ProviderCardProps) {
  return (
    <article className={`rounded-xl border p-4 ${active ? "border-primary/50 bg-primary/5" : "bg-card"}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3">
          <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted">
            <Radio className="size-4" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate font-medium">{provider.name}</h3>
            <p className="mt-1 truncate text-xs text-muted-foreground">{provider.baseUrl}</p>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {provider.model || "No model selected"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          {provider.configured ? <Check className="size-3.5" /> : <Circle className="size-3.5" />}
          {provider.configured ? "Ready" : "Setup needed"}
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button size="sm" variant={active ? "secondary" : "outline"} onClick={onActivate} disabled={!provider.configured}>
          {active ? "Active" : "Use provider"}
        </Button>
      </div>
    </article>
  );
}
