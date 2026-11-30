export interface ModelProfile {
  id: string;
  providerId: string;
  modelId: string;
  displayName: string;
  enabled: boolean;
  contextWindow: number;
  maxOutputTokens: number;
  temperature: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
  seed?: number | null;
  stopSequences: string[];
  streaming: boolean;
  toolCalling: boolean;
  systemPromptOverride: string;
  createdAt: string;
  updatedAt: string;
}
