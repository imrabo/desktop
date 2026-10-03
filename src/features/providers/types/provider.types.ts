export type ProviderKind = "openai" | "lm-studio" | "openai-compatible";

export interface Provider {
  id: string;
  name: string;
  kind: ProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
  configured: boolean;
}
