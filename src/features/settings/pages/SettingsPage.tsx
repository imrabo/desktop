import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { GeneralSettings } from "../components/GeneralSettings";
import { ProviderSettings } from "../components/ProviderSettings";
import { AppearanceSettings } from "../components/AppearanceSettings";
import { PromptRuntimeSettings } from "../components/PromptRuntimeSettings";
import { useSettings } from "../hooks/useSettings";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TABS = ["general", "provider", "appearance", "prompts"];

export default function SettingsPage() {
  const { settings, update, isLoading, isSaving } = useSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") ?? "general";

  useEffect(() => {
    if (!TABS.includes(activeTab)) setSearchParams({ tab: "general" }, { replace: true });
  }, [activeTab, setSearchParams]);

  if (isLoading || !settings) {
    return (
      <main className="flex h-full items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading settings...</p>
      </main>
    );
  }

  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">Configure your ImRabo application, prompts, and execution behavior.</p>
        </header>

        <Tabs value={activeTab} onValueChange={(value) => setSearchParams({ tab: value })} className="w-full">
          <TabsList className="mb-6 flex h-auto flex-wrap">
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="provider">Providers</TabsTrigger>
            <TabsTrigger value="appearance">Appearance</TabsTrigger>
            <TabsTrigger value="prompts">Prompts & Runtime</TabsTrigger>
          </TabsList>
          <TabsContent value="general" className="mt-0"><GeneralSettings settings={settings} onChange={update} /></TabsContent>
          <TabsContent value="provider" className="mt-0"><ProviderSettings /></TabsContent>
          <TabsContent value="appearance" className="mt-0"><AppearanceSettings /></TabsContent>
          <TabsContent value="prompts" className="mt-0">
            <PromptRuntimeSettings settings={settings} onSave={update} saving={isSaving} />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
