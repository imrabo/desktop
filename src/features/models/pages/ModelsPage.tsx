import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Cpu, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useModels } from "../hooks/useModels";
import { getActiveModelProfileId } from "../services/modelService";
import { listProviders } from "@/features/providers/services/providerService";

export default function ModelsPage() {
  const navigate = useNavigate();
  const models = useModels();
  const active = useQuery({ queryKey: ["active-model-profile"], queryFn: getActiveModelProfileId });
  const providersQuery = useQuery({ queryKey: ["providers"], queryFn: listProviders });
  const providers = providersQuery.data ?? [];
  const providerNames = useMemo(() => new Map(providers.map((item) => [item.id, item.name])), [providers]);

  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto w-full max-w-6xl space-y-6 p-6 md:p-8">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Models</h1>
            <p className="mt-1 text-sm text-muted-foreground">Configure model profiles, inference parameters, prompts, and tool-calling behavior.</p>
          </div>
          <Button onClick={() => navigate("/models/new")}><Plus className="mr-2 size-4" />Add model</Button>
        </header>

        {models.isLoading || providersQuery.isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading model profiles...</p>
        ) : models.isError ? (
          <p role="alert" className="text-sm text-destructive">{models.error.message}</p>
        ) : models.data?.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {models.data.map((model) => {
              const isActive = active.data === model.id;
              return (
                <button key={model.id} type="button" onClick={() => navigate(`/models/${encodeURIComponent(model.id)}`)} className="text-left">
                  <Card className="h-full transition-colors hover:border-primary/40">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-3">
                        <CardTitle className="flex min-w-0 items-center gap-2 text-base">
                          <Cpu className="size-4 shrink-0" />
                          <span className="truncate">{model.displayName}</span>
                        </CardTitle>
                        <div className="flex flex-wrap justify-end gap-1">
                          {isActive && <Badge>Active</Badge>}
                          {!model.enabled && <Badge variant="secondary">Disabled</Badge>}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <p className="truncate font-mono text-xs text-muted-foreground">{model.modelId}</p>
                      <p className="text-sm text-muted-foreground">{providerNames.get(model.providerId) ?? "Provider missing"}</p>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="outline">{model.contextWindow.toLocaleString()} context</Badge>
                        <Badge variant="outline">{model.maxOutputTokens.toLocaleString()} output</Badge>
                        {model.toolCalling && <Badge variant="outline">Tools</Badge>}
                      </div>
                    </CardContent>
                  </Card>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed p-10 text-center">
            <Cpu className="mx-auto size-8 text-muted-foreground" />
            <h2 className="mt-3 font-medium">No model profiles yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">Add a provider first, then create a model profile with the parameters you want.</p>
            <Button className="mt-4" onClick={() => navigate("/models/new")}><Plus className="mr-2 size-4" />Configure your first model</Button>
          </div>
        )}
      </div>
    </main>
  );
}
