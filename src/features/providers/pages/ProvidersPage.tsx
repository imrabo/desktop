import { useState } from "react"
import { Plus, Settings2 } from "lucide-react"

import { ProviderForm } from "../components/ProviderForm"
import { ProviderList } from "../components/ProviderList"
import { useProviders } from "../hooks/useProviders"
import type { Provider } from "../types/provider.types"

import { Button } from "@/components/ui/button"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export default function ProvidersPage() {
  const { providers, activeProviderId, activate, isLoading, refresh } =
    useProviders()

  const [editing, setEditing] = useState<Provider | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const openCreateDialog = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  const openEditDialog = (provider: Provider) => {
    setEditing(provider)
    setDialogOpen(true)
  }

  const handleSaved = () => {
    setDialogOpen(false)
    setEditing(null)
    void refresh()
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      {/* Page Header */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold">Providers</h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Connect ImRabo to LM Studio, OpenAI, or any OpenAI-compatible API.
          </p>
        </div>

        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 size-4" />
          Add Provider
        </Button>
      </header>

      {/* Provider List */}
      {isLoading ? (
        <div className="rounded-xl border p-6 text-sm text-muted-foreground">
          Loading providers...
        </div>
      ) : (
        <ProviderList
          providers={providers}
          activeProviderId={activeProviderId}
          onActivate={activate}
        />
      )}

      {/* Existing Configurations */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Settings2 className="size-4 text-muted-foreground" />
          <h2 className="font-medium">Existing Configurations</h2>
        </div>

        {providers.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <p className="text-sm text-muted-foreground">
              No providers configured yet.
            </p>

            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={openCreateDialog}
            >
              <Plus className="mr-2 size-4" />
              Add your first provider
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {providers.map((provider) => (
              <button
                key={provider.id}
                type="button"
                className="flex w-full items-center justify-between rounded-xl border p-4 text-left transition-colors hover:bg-muted/50"
                onClick={() => openEditDialog(provider)}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {provider.name}
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {provider.id === activeProviderId
                      ? "Active provider"
                      : "Configured provider"}
                  </p>
                </div>

                <span className="shrink-0 text-xs font-medium text-primary">
                  Edit
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Provider Create / Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)

          if (!open) {
            setEditing(null)
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Provider" : "Add Provider"}
            </DialogTitle>

            <DialogDescription>
              {editing
                ? "Update your provider configuration and connection settings."
                : "Configure a new AI provider to connect with ImRabo."}
            </DialogDescription>
          </DialogHeader>

          <ProviderForm provider={editing} onSaved={handleSaved} />
        </DialogContent>
      </Dialog>
    </div>
  )
}
