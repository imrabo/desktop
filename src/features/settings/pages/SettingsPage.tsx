import { useEffect } from "react"
import { useSearchParams } from "react-router-dom"
import { GeneralSettings } from "../components/GeneralSettings"
import { ProviderSettings } from "../components/ProviderSettings"
import { AppearanceSettings } from "../components/AppearanceSettings"

import { useSettings } from "../hooks/useSettings"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
export default function SettingsPage() {
  const { settings, update } = useSettings()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get("tab") ?? "general"
  useEffect(() => {
    if (!["general", "provider", "appearance"].includes(activeTab))
      setSearchParams({ tab: "general" }, { replace: true })
  }, [activeTab, setSearchParams])
  if (!settings)
    return (
      <main className="flex h-full items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading settings...</p>
      </main>
    )
  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-6 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure your ImRabo application.
          </p>
        </div>
        <Tabs
          value={activeTab}
          onValueChange={(value) => setSearchParams({ tab: value })}
          className="w-full"
        >
          <TabsList className="mb-6">
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="provider">Provider</TabsTrigger>
            <TabsTrigger value="appearance">Appearance</TabsTrigger>
          </TabsList>
          <TabsContent value="general" className="mt-0">
            <GeneralSettings settings={settings} onChange={update} />
          </TabsContent>
          <TabsContent value="provider" className="mt-0">
            <ProviderSettings />
          </TabsContent>
          <TabsContent value="appearance" className="mt-0">
            <AppearanceSettings />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  )
}
