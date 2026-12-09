import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchProviderModels, testProviderConnection } from "../services/providerService";
import { useProviders } from "../hooks/useProviders";
import type { Provider, ProviderKind } from "../types/provider.types";

const presets: Record<ProviderKind, { name: string; baseUrl: string }> = {
  "lm-studio": { name: "LM Studio", baseUrl: "http://localhost:1234/v1" },
  openai: { name: "OpenAI", baseUrl: "https://api.openai.com/v1" },
  "openai-compatible": { name: "Custom OpenAI-compatible", baseUrl: "http://localhost:11434/v1" },
};

export function ProviderForm({ provider, onSaved }: { provider?: Provider | null; onSaved?: () => void }) {
  const [kind, setKind] = useState<ProviderKind>(provider?.kind ?? "lm-studio");
  const [name, setName] = useState(provider?.name ?? presets["lm-studio"].name);
  const [baseUrl, setBaseUrl] = useState(provider?.baseUrl ?? presets["lm-studio"].baseUrl);
  const [apiKey, setApiKey] = useState(provider?.apiKey ?? "");
  const [model, setModel] = useState(provider?.model ?? "");
  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const providersQuery = useProviders();

  useEffect(() => {
    if (!provider) return;
    setKind(provider.kind);
    setName(provider.name);
    setBaseUrl(provider.baseUrl);
    setApiKey(provider.apiKey);
    setModel(provider.model);
    setModels([]);
    setStatus(null);
  }, [provider]);

  function changeKind(value: ProviderKind) {
    setKind(value);
    if (!provider) {
      setName(presets[value].name);
      setBaseUrl(presets[value].baseUrl);
      setApiKey("");
      setModel("");
      setModels([]);
    }
  }

  async function discoverModels() {
    setBusy(true);
    setStatus(null);
    try {
      const found = await fetchProviderModels({
        id: provider?.id ?? "temp",
        name,
        kind,
        baseUrl: baseUrl.trim().replace(/\/$/, ""),
        apiKey,
        model,
        configured: false,
      });
      setModels(found);
      if (!model && found[0]) setModel(found[0]);
      setStatus(`Found ${found.length} model${found.length === 1 ? "" : "s"}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Model discovery failed.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setStatus(null);
    try {
      await providersQuery.save.mutateAsync({ id: provider?.id, name, kind, baseUrl, apiKey, model });
      setStatus("Provider saved.");
      onSaved?.();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save provider.");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    setStatus(null);
    try {
      const result = await testProviderConnection({
        id: provider?.id ?? "temp",
        name,
        kind,
        baseUrl: baseUrl.trim().replace(/\/$/, ""),
        apiKey,
        model,
        configured: false,
      });
      setModels(result.models);
      setStatus(`Connection successful. Found ${result.models.length} model${result.models.length === 1 ? "" : "s"}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Connection failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border bg-card p-5">
      <div>
        <h2 className="font-medium">{provider ? "Edit provider" : "Configure provider"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">All requests use the OpenAI-compatible chat completions API.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label>Provider type</Label>
          <Select value={kind} onValueChange={(value) => changeKind(value as ProviderKind)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="lm-studio">LM Studio</SelectItem>
              <SelectItem value="openai">OpenAI</SelectItem>
              <SelectItem value="openai-compatible">Custom OpenAI-compatible</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Name</Label>
          <Input value={name} onChange={(event) => setName(event.target.value)} />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Base URL</Label>
        <Input value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder="http://localhost:1234/v1" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label>API key</Label>
          <Input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="Optional for local endpoints" />
        </div>
        <div className="space-y-2">
          <Label>Model</Label>
          {models.length > 0 ? (
            <Select value={model} onValueChange={(value) => { if (value) setModel(value); }}>
              <SelectTrigger><SelectValue placeholder="Select model" /></SelectTrigger>
              <SelectContent>
                {models.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <Input value={model} onChange={(event) => setModel(event.target.value)} placeholder="Model ID" />
          )}
        </div>
      </div>

      {status && <p className="text-sm text-muted-foreground">{status}</p>}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={discoverModels} disabled={busy || !baseUrl}>
          Discover models
        </Button>
        <Button type="button" variant="outline" onClick={test} disabled={busy || !baseUrl}>
          Test connection
        </Button>
        <Button type="button" onClick={save} disabled={busy || !name || !baseUrl || !model}>
          Save provider
        </Button>
      </div>
    </div>
  );
}
