export type ThemeMode = "system" | "light" | "dark";

export interface Settings {
  theme: ThemeMode;
  selectedProviderId: string | null;
  selectedAgentId: string | null;
}
