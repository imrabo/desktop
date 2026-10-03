import type { Provider, ProviderKind } from "../types/provider.types";

const STORAGE_KEY = "imrabo.providers.v1";
const ACTIVE_PROVIDER_KEY = "imrabo.active-provider.v1";

const DEFAULT_PROVIDERS: Provider[] = [
  {
    id: "lm-studio",
    name: "LM Studio",
    kind: "lm-studio",
    baseUrl: "http://localhost:1234/v1",
    apiKey: "",
    model: "",
    configured: false,
  },
  {
    id: "openai",
    name: "OpenAI",
    kind: "openai",
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    model: "",
    configured: false,
  },
  {
    id: "custom-openai-compatible",
    name: "Custom OpenAI-compatible",
    kind: "openai-compatible",
    baseUrl: "http://localhost:11434/v1",
    apiKey: "",
    model: "",
    configured: false,
  },
];

function readProviders(): Provider[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROVIDERS;
    const parsed = JSON.parse(raw) as Provider[];
    return Array.isArray(parsed) ? parsed : DEFAULT_PROVIDERS;
  } catch {
    return DEFAULT_PROVIDERS;
  }
}

function writeProviders(providers: Provider[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(providers));
}

export async function listProviders(): Promise<Provider[]> {
  return readProviders();
}

export function getActiveProviderId(): string | null {
  return localStorage.getItem(ACTIVE_PROVIDER_KEY);
}

export function setActiveProviderId(id: string) {
  localStorage.setItem(ACTIVE_PROVIDER_KEY, id);
  window.dispatchEvent(new Event("imrabo:provider-changed"));
}

export async function saveProvider(input: {
  id?: string;
  name: string;
  kind: ProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
}): Promise<Provider> {
  const providers = readProviders();
  const id = input.id ?? crypto.randomUUID();
  const provider: Provider = {
    id,
    name: input.name.trim(),
    kind: input.kind,
    baseUrl: input.baseUrl.trim().replace(/\/$/, ""),
    apiKey: input.apiKey.trim(),
    model: input.model.trim(),
    configured: Boolean(input.baseUrl.trim() && input.model.trim()),
  };

  const index = providers.findIndex((item) => item.id === id);
  if (index >= 0) providers[index] = provider;
  else providers.push(provider);

  writeProviders(providers);
  if (!getActiveProviderId() || id === getActiveProviderId()) {
    setActiveProviderId(id);
  }
  window.dispatchEvent(new Event("imrabo:providers-changed"));
  return provider;
}

export async function deleteProvider(id: string) {
  const providers = readProviders().filter((provider) => provider.id !== id);
  writeProviders(providers);
  if (getActiveProviderId() === id) {
    localStorage.removeItem(ACTIVE_PROVIDER_KEY);
    if (providers[0]) setActiveProviderId(providers[0].id);
  }
  window.dispatchEvent(new Event("imrabo:providers-changed"));
}

export async function fetchProviderModels(provider: Provider): Promise<string[]> {
  const response = await fetch(`${provider.baseUrl.replace(/\/$/, "")}/models`, {
    headers: provider.apiKey
      ? { Authorization: `Bearer ${provider.apiKey}` }
      : undefined,
  });

  if (!response.ok) {
    throw new Error(`Model discovery failed (${response.status})`);
  }

  const data = (await response.json()) as {
    data?: Array<{ id?: string }>;
  };

  return (data.data ?? [])
    .map((model) => model.id)
    .filter((id): id is string => Boolean(id));
}

export async function testProviderConnection(provider: Provider) {
  const models = await fetchProviderModels(provider);
  return { models };
}
