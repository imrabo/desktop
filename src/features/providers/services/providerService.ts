import { invoke, isTauri } from "@tauri-apps/api/core";
import { readJson, writeJson } from "@/core/storage/json-store";
import type { Provider, ProviderKind } from "../types/provider.types";

const STORAGE_KEY = "providers";
const ACTIVE_PROVIDER_KEY = "active-provider";

const DEFAULT_PROVIDERS: Provider[] = [
  { id: "lm-studio", name: "LM Studio", kind: "lm-studio", baseUrl: "http://localhost:1234/v1", apiKey: "", model: "", configured: false },
  { id: "openai", name: "OpenAI", kind: "openai", baseUrl: "https://api.openai.com/v1", apiKey: "", model: "", configured: false },
  { id: "custom-openai-compatible", name: "Custom OpenAI-compatible", kind: "openai-compatible", baseUrl: "http://localhost:11434/v1", apiKey: "", model: "", configured: false },
];

async function readProviders(): Promise<Provider[]> {
  return readJson(STORAGE_KEY, DEFAULT_PROVIDERS);
}
async function readSecrets(): Promise<Record<string, string>> {
  return readJson("provider-secret-index", {});
}
async function writeSecret(id: string, secret: string): Promise<void> {
  if (isTauri()) {
    await invoke("set_secret", { key: `provider:${id}`, value: secret });
    return;
  }
  const secrets = await readSecrets();
  secrets[id] = secret;
  await writeJson("provider-secret-index", secrets);
}
async function getSecret(id: string): Promise<string> {
  if (isTauri()) {
    return (await invoke<string | null>("get_secret", { key: `provider:${id}` })) ?? "";
  }
  return (await readSecrets())[id] ?? "";
}

export async function listProviders(): Promise<Provider[]> {
  const providers = await readProviders();
  return Promise.all(providers.map(async (provider) => ({ ...provider, apiKey: await getSecret(provider.id) })));
}
export async function getActiveProviderId(): Promise<string | null> {
  return readJson<string | null>(ACTIVE_PROVIDER_KEY, null);
}
export async function setActiveProviderId(id: string): Promise<void> {
  await writeJson(ACTIVE_PROVIDER_KEY, id);
  window.dispatchEvent(new Event("imrabo:provider-changed"));
}
export async function saveProvider(input: {
  id?: string; name: string; kind: ProviderKind; baseUrl: string; apiKey: string; model: string;
}): Promise<Provider> {
  const providers = await readProviders();
  const id = input.id ?? crypto.randomUUID();
  const provider: Provider = {
    id, name: input.name.trim(), kind: input.kind,
    baseUrl: input.baseUrl.trim().replace(/\/$/, ""),
    apiKey: "", model: input.model.trim(),
    configured: Boolean(input.baseUrl.trim() && input.model.trim()),
  };
  if (!provider.name || !provider.baseUrl || !provider.model) {
    throw new Error("Provider name, base URL, and model are required.");
  }
  try { new URL(provider.baseUrl); } catch { throw new Error("Enter a valid provider URL."); }
  const index = providers.findIndex((item) => item.id === id);
  if (index >= 0) providers[index] = provider; else providers.push(provider);
  await writeProviders(providers);
  await writeSecret(id, input.apiKey.trim());
  if (!(await getActiveProviderId())) await setActiveProviderId(id);
  window.dispatchEvent(new Event("imrabo:providers-changed"));
  return { ...provider, apiKey: input.apiKey.trim() };
}
async function writeProviders(providers: Provider[]) {
  await writeJson(STORAGE_KEY, providers.map(({ apiKey: _secret, ...provider }) => provider));
}
export async function deleteProvider(id: string): Promise<void> {
  await writeProviders((await readProviders()).filter((provider) => provider.id !== id));
  if ((await getActiveProviderId()) === id) {
    const remaining = await readProviders();
    if (remaining[0]) await setActiveProviderId(remaining[0].id);
    else await writeJson(ACTIVE_PROVIDER_KEY, null);
  }
  if (isTauri()) await invoke("delete_secret", { key: `provider:${id}` });
  else {
    const secrets = await readSecrets(); delete secrets[id]; await writeJson("provider-secret-index", secrets);
  }
  window.dispatchEvent(new Event("imrabo:providers-changed"));
}
export async function fetchProviderModels(provider: Provider): Promise<string[]> {
  const apiKey = await getSecret(provider.id);
  const response = await fetch(`${provider.baseUrl.replace(/\/$/, "")}/models`, {
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
  });
  if (!response.ok) throw new Error(`Model discovery failed (${response.status}).`);
  const data = (await response.json()) as { data?: Array<{ id?: string }> };
  return (data.data ?? []).map((model) => model.id).filter((id): id is string => Boolean(id));
}
export async function testProviderConnection(provider: Provider) {
  return { models: await fetchProviderModels(provider) };
}
