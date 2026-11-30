export type ThemeMode = "system" | "light" | "dark";

export interface Settings {
  theme: ThemeMode;
  selectedProviderId: string | null;
  selectedAgentId: string | null;
  selectedModelConfigId: string | null;
  systemPrompt: string;
  systemPromptEnabled: boolean;
  toolCallingEnabled: boolean;
  toolCallingMaxRounds: number;
  toolCallingMaxCalls: number;
}
