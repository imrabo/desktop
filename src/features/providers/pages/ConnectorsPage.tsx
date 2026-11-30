import { CatalogPanel } from "@/features/catalog/CatalogPanel";
import React, { useMemo, useState } from "react"
import { Plug, Plus } from "lucide-react"

import {
  useConnectorsQuery,
  useDeleteConnectorMutation,
  useCreateConnectorMutation,
} from "../hooks/useConnector"

import type { Connector } from "../types/connector.types"
import type { CreateConnectorFormValues } from "../schemas"

import { ConnectorForm } from "../components/ConnectorForm"

import { CommonGrid } from "@/components/common/CommonGrid"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ConnectorCard } from "../components/ConnectorCard"

export const ConnectorsPage: React.FC = () => {
  const {
    isLoading,
    data: connectorResponse,
    error,
    refetch,
  } = useConnectorsQuery()

  const connectors: Connector[] = connectorResponse?.data ?? []

  const { mutate: deleteConnector } = useDeleteConnectorMutation()

  const { mutate: createConnector, isPending: isCreating } =
    useCreateConnectorMutation()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [search, setSearch] = useState("")

  // Search connectors
  const filteredConnectors = useMemo(() => {
    const query = search.trim().toLowerCase()

    if (!query) return connectors

    return connectors.filter((connector) =>
      [
        connector.title,
        connector.description,
        connector.category,
        connector.fileType,
      ].some((value) => value?.toLowerCase().includes(query))
    )
  }, [connectors, search])

  // Create connector
  const handleCreate = (values: CreateConnectorFormValues) => {
    createConnector(values, {
      onSuccess: () => {
        setDialogOpen(false)
        void refetch()
      },
    })
  }

  // Delete connector
  const handleDelete = (connector: Connector) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${connector.title}"?`
    )

    if (!confirmed) return

    deleteConnector(connector.id, {
      onSuccess: () => {
        void refetch()
      },
    })
  }

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-7xl space-y-6 p-6 md:p-8">
        <CatalogPanel kind="connectors" />
        {/* Page Header */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Connectors
            </h1>

            <p className="mt-1 text-sm text-muted-foreground">
              Manage your connected tools, integrations, and resources.
            </p>
          </div>

          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="mr-2 size-4" />
            Add Connector
          </Button>
        </header>

        {/* Search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search connectors..."
            className="w-full sm:max-w-sm"
          />

          <p className="text-sm text-muted-foreground">
            {filteredConnectors.length}{" "}
            {filteredConnectors.length === 1 ? "connector" : "connectors"}
          </p>
        </div>

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm text-destructive">
              {error instanceof Error
                ? error.message
                : "Unable to load connectors. Please try again."}
            </p>

            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        )}

        {/* Connector Grid */}
        <CommonGrid
          items={filteredConnectors}
          getKey={(connector) => connector.id}
          renderItem={(connector) => (
            <ConnectorCard connector={connector} onDelete={handleDelete} />
          )}
          loading={isLoading}
          loadingCount={8}
          columns={{
            default: 1,
            sm: 2,
            lg: 3,
            xl: 4,
          }}
          gap={4}
          emptyIcon={<Plug className="size-6" />}
          emptyTitle={search ? "No connectors found" : "No connectors yet"}
          emptyDescription={
            search
              ? "Try searching with a different name, category, or file type."
              : "Create your first connector to get started."
          }
          emptyAction={
            !search && (
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="mr-2 size-4" />
                Add Connector
              </Button>
            )
          }
        />
      </div>

      {/* Create Connector Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[650px]">
          <DialogHeader>
            <DialogTitle>Add Connector</DialogTitle>

            <DialogDescription>
              Create and configure a new connector for the Imrabo marketplace.
              Enter the connector details below.
            </DialogDescription>
          </DialogHeader>

          <ConnectorForm
            onSubmit={handleCreate}
            onCancel={() => setDialogOpen(false)}
            isSubmitting={isCreating}
          />
        </DialogContent>
      </Dialog>
    </main>
  )
}

export default ConnectorsPage
