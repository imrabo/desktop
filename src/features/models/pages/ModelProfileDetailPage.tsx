import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, Cpu, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useModels, useModelMutations } from "../hooks/useModels";
import { getModelProfile } from "../services/modelService";
import { listProviders } from "@/features/providers/services/providerService";
import { useSettings } from "@/features/settings/hooks/useSettings";

export default function ModelProfileDetailPage() {
  const { modelId } = useParams();
  const isNew = modelId === "new";
  const navigate = useNavigate();
  const existingId = isNew ? undefined : decodeURIComponent(modelId ?? "");
  const profileQuery = useQuery({ queryKey: ["model-profile", existingId], queryFn: () => getModelProfile(existingId!), enabled: !!existingId });
  const profiles = useModels();
  const providersQuery = useQuery({ queryKey: ["providers"], queryFn: listProviders });
  const { settings, update: updateSettings } = useSettings();
  const mutations = useModelMutations();

  const [providerId, setProviderId] = useState("");
  const [modelName, setModelName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [contextWindow, setContextWindow] = useState(8192);
  const [maxOutputTokens, setMaxOutputTokens] = useState(2048);
  const [temperature, setTemperature] = useState(0.7);
  const [topP, setTopP] = useState(1);
  const [frequencyPenalty, setFrequencyPenalty] = useState(0);
  const [presencePenalty, setPresencePenalty] = useState(0);
  const [seed, setSeed] = useState("");
  const [stopSequences, setStopSequences] = useState("");
  const [streaming, setStreaming] = useState(true);
  const [toolCalling, setToolCalling] = useState(true);
  const [systemPromptOverride, setSystemPromptOverride] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const profile = profileQuery.data;
    if (profile) {
      setProviderId(profile.providerId);
      setModelName(profile.modelId);
      setDisplayName(profile.displayName);
      setEnabled(profile.enabled);
      setContextWindow(profile.contextWindow);
      setMaxOutputTokens(profile.maxOutputTokens);
      setTemperature(profile.temperature);
      setTopP(profile.topP);
      setFrequencyPenalty(profile.frequencyPenalty);
      setPresencePenalty(profile.presencePenalty);
      setSeed(profile.seed == null ? "" : String(profile.seed));
      setStopSequences(profile.stopSequences.join("\n"));
      setStreaming(profile.streaming);
      setToolCalling(profile.toolCalling);
      setSystemPromptOverride(profile.systemPromptOverride);
    } else if (isNew && !providerId && providersQuery.data?.length) {
      const provider = providersQuery.data[0];
      setProviderId(provider.id);
      setModelName(provider.model ?? "");
      setDisplayName(provider.model ?? "");
    }
  }, [profileQuery.data, isNew, providersQuery.data, providerId]);

  const provider = useMemo(() => providersQuery.data?.find((item) => item.id === providerId), [providersQuery.data, providerId]);
  const saving = mutations.save.isPending || mutations.activate.isPending;

  async function save(activateAfter = false) {
    setStatus("");
    try {
      const profile = await mutations.save.mutateAsync({
        id: existingId,
        providerId,
        modelId: modelName.trim(),
        displayName: displayName.trim() || modelName.trim(),
        enabled,
        contextWindow,
        maxOutputTokens,
        temperature,
        topP,
        frequencyPenalty,
        presencePenalty,
        seed: seed.trim() ? Number(seed) : null,
        stopSequences: stopSequences.split("\n").map((item) => item.trim()).filter(Boolean),
        streaming,
        toolCalling,
        systemPromptOverride,
      });
      if (activateAfter) await mutations.activate.mutateAsync(profile.id);
      setStatus(activateAfter ? "Model profile saved and activated." : "Model profile saved.");
      await profiles.refetch();
      if (isNew) navigate(`/models/${encodeURIComponent(profile.id)}`, { replace: true });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save model configuration.");
    }
  }

  async function remove() {
    if (!existingId || !window.confirm("Delete this model profile?")) return;
    try {
      await mutations.remove.mutateAsync(existingId);
      navigate("/models");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not delete model profile.");
    }
  }

  if (profileQuery.isLoading || providersQuery.isLoading || !settings) {
    return <main className="flex h-full items-center justify-center"><p className="text-sm text-muted-foreground">Loading model configuration...</p></main>;
  }
  if (!isNew && (!profileQuery.data || profileQuery.isError)) {
    return <main className="p-8"><p role="alert" className="text-sm text-destructive">Model profile not found.</p><Button className="mt-4" variant="outline" onClick={() => navigate("/models")}>Back to models</Button></main>;
  }

  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-6 p-6 md:p-8">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/models")} aria-label="Back to models"><ArrowLeft className="size-4" /></Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Cpu className="size-5" />
              <h1 className="text-2xl font-semibold">{isNew ? "Add model profile" : displayName || "Model settings"}</h1>
              {!isNew && settings.selectedModelConfigId === existingId && <Badge>Active</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">Configure provider, inference parameters, context, streaming, and tool support.</p>
          </div>
        </div>

        <Card>
          <CardHeader><CardTitle>Model identity</CardTitle><CardDescription>Choose the provider and model ID used for chat completions.</CardDescription></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="model-provider">Provider</label>
              <select id="model-provider" value={providerId} onChange={(event) => setProviderId(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                {(providersQuery.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
            <div className="space-y-2"><label className="text-sm font-medium" htmlFor="model-id">Model ID</label><Input id="model-id" value={modelName} onChange={(event) => setModelName(event.target.value)} placeholder="e.g. qwen2.5-coder-32b" /></div>
            <div className="space-y-2"><label className="text-sm font-medium" htmlFor="model-display-name">Display name</label><Input id="model-display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Friendly model name" /></div>
            <div className="flex items-center justify-between rounded-lg border p-3"><div><p className="text-sm font-medium">Model enabled</p><p className="text-xs text-muted-foreground">Available for selection in chat and agents.</p></div><Switch checked={enabled} onCheckedChange={setEnabled} /></div>
            {provider && <p className="sm:col-span-2 text-xs text-muted-foreground">Endpoint: {provider.baseUrl}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Context and output</CardTitle><CardDescription>These values are sent as request limits where the selected provider supports them.</CardDescription></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><label htmlFor="context-window" className="text-sm font-medium">Context window (tokens)</label><Input id="context-window" type="number" min={256} max={2000000} value={contextWindow} onChange={(event) => setContextWindow(Number(event.target.value))} /></div>
            <div className="space-y-2"><label htmlFor="max-output" className="text-sm font-medium">Maximum output tokens</label><Input id="max-output" type="number" min={1} max={500000} value={maxOutputTokens} onChange={(event) => setMaxOutputTokens(Number(event.target.value))} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Generation parameters</CardTitle><CardDescription>Sampling and repetition controls supported by OpenAI-compatible chat completions.</CardDescription></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><label htmlFor="temperature" className="text-sm font-medium">Temperature (0–2)</label><Input id="temperature" type="number" step="0.05" min={0} max={2} value={temperature} onChange={(event) => setTemperature(Number(event.target.value))} /></div>
            <div className="space-y-2"><label htmlFor="top-p" className="text-sm font-medium">Top P (0–1)</label><Input id="top-p" type="number" step="0.05" min={0} max={1} value={topP} onChange={(event) => setTopP(Number(event.target.value))} /></div>
            <div className="space-y-2"><label htmlFor="frequency-penalty" className="text-sm font-medium">Frequency penalty (-2–2)</label><Input id="frequency-penalty" type="number" step="0.1" min={-2} max={2} value={frequencyPenalty} onChange={(event) => setFrequencyPenalty(Number(event.target.value))} /></div>
            <div className="space-y-2"><label htmlFor="presence-penalty" className="text-sm font-medium">Presence penalty (-2–2)</label><Input id="presence-penalty" type="number" step="0.1" min={-2} max={2} value={presencePenalty} onChange={(event) => setPresencePenalty(Number(event.target.value))} /></div>
            <div className="space-y-2"><label htmlFor="seed" className="text-sm font-medium">Seed (optional)</label><Input id="seed" type="number" value={seed} onChange={(event) => setSeed(event.target.value)} placeholder="Provider-dependent" /></div>
            <div className="space-y-2"><label htmlFor="stop-sequences" className="text-sm font-medium">Stop sequences (one per line)</label><Textarea id="stop-sequences" value={stopSequences} onChange={(event) => setStopSequences(event.target.value)} className="min-h-24 font-mono text-xs" /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Capabilities and prompt</CardTitle><CardDescription>Control how this model profile is used in ImRabo.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg border p-3"><div><p className="text-sm font-medium">Streaming responses</p><p className="text-xs text-muted-foreground">Receive incremental tokens from the provider.</p></div><Switch checked={streaming} onCheckedChange={setStreaming} /></div>
            <div className="flex items-center justify-between rounded-lg border p-3"><div><p className="text-sm font-medium">Tool calling</p><p className="text-xs text-muted-foreground">Allow this model profile to receive enabled tool definitions.</p></div><Switch checked={toolCalling} onCheckedChange={setToolCalling} /></div>
            <div className="space-y-2"><label htmlFor="model-system-prompt" className="text-sm font-medium">Model system prompt override</label><Textarea id="model-system-prompt" value={systemPromptOverride} onChange={(event) => setSystemPromptOverride(event.target.value)} className="min-h-36 font-mono text-sm" placeholder="Optional instructions appended after the global system prompt." /></div>
          </CardContent>
        </Card>

        {status && <p role="status" className="text-sm text-muted-foreground">{status}</p>}
        <div className="flex flex-wrap justify-between gap-2">
          <div>{!isNew && <Button variant="destructive" onClick={() => void remove()} disabled={mutations.remove.isPending}><Trash2 className="mr-2 size-4" />Delete profile</Button>}</div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => void save(false)} disabled={saving || !providerId || !modelName.trim()}>Save</Button>
            <Button onClick={() => void save(true)} disabled={saving || !providerId || !modelName.trim()}><Check className="mr-2 size-4" />Save and use model</Button>
          </div>
        </div>
      </div>
    </main>
  );
}
