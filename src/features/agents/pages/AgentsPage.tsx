import { CatalogPanel } from "@/features/catalog/CatalogPanel";
import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, Play, Bot, Search } from "lucide-react"
import { useNavigate } from "react-router-dom"

import { deleteAgent, listAgents, saveAgent } from "../services/agentService"

import { runAgent } from "../services/agentRuntime"
import type { Agent } from "../types/agent.types"

import { CommonGrid } from "@/components/common/CommonGrid"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { AgentsCard } from "../components/AgentsCard"

export default function AgentsPage() {
  const navigate = useNavigate()
  const client = useQueryClient()

  // Agents Query
  const query = useQuery({
    queryKey: ["agents"],
    queryFn: listAgents,
  })

  const agents: Agent[] = query.data ?? []

  // Dialog State
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Agent | null>(null)

  // Search State
  const [search, setSearch] = useState("")

  // Agent Form State
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")

  // Agent Runtime State
  const [runPrompt, setRunPrompt] = useState("")
  const [runOutput, setRunOutput] = useState("")
  const [selectedRunAgent] = useState("default")

  // Filter Agents
  const filteredAgents = useMemo(() => {
    const value = search.trim().toLowerCase()

    if (!value) return agents

    return agents.filter((agent) =>
      [agent.name, agent.description, agent.model].some((field) =>
        field?.toLowerCase().includes(value)
      )
    )
  }, [agents, search])

  // Reset Form
  const resetForm = () => {
    setEditing(null)
    setName("")
    setDescription("")
    save.reset()
  }

  // Open Create Dialog
  const openCreateDialog = () => {
    resetForm()
    setDialogOpen(true)
  }

  // Open Edit Dialog
  const openEditDialog = (agent: Agent) => {
    setEditing(agent)
    setName(agent.name)
    setDescription(agent.description)
    save.reset()
    setDialogOpen(true)
  }

  // Save Agent
  const save = useMutation({
    mutationFn: () =>
      saveAgent({
        id: editing?.id,
        name: name.trim(),
        description: description.trim(),
        model: editing?.model ?? "default",
        enabledTools: enabledToolIds,\n        requiredConnectorIds: editing?.requiredConnectorIds ?? [],\n        optionalConnectorIds: selectedConnectorIds.filter((id) => !(editing?.requiredConnectorIds ?? []).includes(id)),
      }),

    onSuccess: async () => {
      setDialogOpen(false)
      resetForm()

      await client.invalidateQueries({
        queryKey: ["agents"],
      })
    },
  })

  // Delete Agent
  const remove = useMutation({
    mutationFn: deleteAgent,

    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: ["agents"],
      })
    },
  })

  // Run Agent
  const execute = useMutation({
    mutationFn: () =>
      runAgent({
        agentId: selectedRunAgent,
        prompt: runPrompt.trim(),
      }),

    onSuccess: (result) => {
      setRunOutput(result.message.content)
    },
  })

  // Delete Handler
  const handleDelete = (agent: Agent) => {
    if (agent.id === "default" || remove.isPending) return

    const confirmed = window.confirm(
      `Are you sure you want to delete "${agent.name}"?`
    )

    if (confirmed) {
      remove.mutate(agent.id)
    }
  }

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-7xl space-y-6 p-6 md:p-8">
        <CatalogPanel kind="agents" />
        {/* Page Header */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Sub-agents
            </h1>

            <p className="mt-1 text-sm text-muted-foreground">
              Create, configure, and manage your AI agent profiles.
            </p>
          </div>

          <Button onClick={openCreateDialog}>
            <Plus className="mr-2 size-4" />
            Add Agent
          </Button>
        </header>

        {/* Search and Count */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />

            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search sub-agents..."
              className="pl-9"
            />
          </div>

          <p className="text-sm text-muted-foreground">
            {filteredAgents.length}{" "}
            {filteredAgents.length === 1 ? "agent" : "agents"}
          </p>
        </div>

        {/* Query Error */}
        {query.error instanceof Error && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm text-destructive">{query.error.message}</p>

            <Button
              size="sm"
              variant="outline"
              onClick={() => void query.refetch()}
            >
              Retry
            </Button>
          </div>
        )}

        {/* Mutation Errors */}
        {(save.error || remove.error) && (
          <p role="alert" className="text-sm text-destructive">
            {save.error instanceof Error
              ? save.error.message
              : remove.error instanceof Error
                ? remove.error.message
                : "Something went wrong."}
          </p>
        )}

        {/* Agents Grid */}
        <CommonGrid
          items={filteredAgents}
          getKey={(agent) => agent.id}
          renderItem={(agent) => (
            <AgentsCard
              agent={agent}
              onEdit={openEditDialog}
              onDelete={handleDelete}
              onView={(selectedAgent) =>
                navigate(`/agents/${selectedAgent.id}`)
              }
            />
          )}
          loading={query.isLoading}
          loadingCount={8}
          columns={{
            default: 1,
            sm: 2,
            lg: 3,
            xl: 4,
          }}
          gap={4}
          emptyIcon={<Bot className="size-6" />}
          emptyTitle={search ? "No agents found" : "No agents yet"}
          emptyDescription={
            search
              ? "Try searching with a different agent name or description."
              : "Create your first AI agent to get started."
          }
          emptyAction={
            !search && (
              <Button onClick={openCreateDialog}>
                <Plus className="mr-2 size-4" />
                Create Agent
              </Button>
            )
          }
        />

        {/* Delete Error */}
        {remove.error instanceof Error && (
          <p role="alert" className="text-sm text-destructive">
            {remove.error.message}
          </p>
        )}

        {/* Run Agent Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Play className="size-4" />
              Run an Agent
            </CardTitle>

            <p className="text-sm text-muted-foreground">
              Select an agent and provide a task to execute.
            </p>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Agent Selection */}
            <Select value={selectedRunAgent}>
              <SelectTrigger>
                <SelectValue placeholder="Select an agent" />
              </SelectTrigger>

              <SelectContent>
                {agents.map((agent) => (
                  <SelectItem key={agent.id} value={agent.id}>
                    {agent.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Run Prompt */}
            <Textarea
              value={runPrompt}
              onChange={(event) => setRunPrompt(event.target.value)}
              placeholder="Give this agent a task..."
              aria-label="Agent task"
              className="min-h-28"
            />

            <Button
              disabled={
                !runPrompt.trim() ||
                execute.isPending ||
                agents.length === 0 ||
                !agents.some((agent) => agent.id === selectedRunAgent)
              }
              onClick={() => {
                setRunOutput("")
                execute.mutate()
              }}
            >
              <Play className="mr-2 size-4" />

              {execute.isPending ? "Running..." : "Run Agent"}
            </Button>

            {/* Execution Error */}
            {execute.error instanceof Error && (
              <p role="alert" className="text-sm text-destructive">
                {execute.error.message}
              </p>
            )}

            {/* Execution Output */}
            {runOutput && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Execution Output</h3>

                <pre className="max-h-96 overflow-auto rounded-xl border bg-muted/30 p-4 text-sm whitespace-pre-wrap">
                  {runOutput}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create / Edit Agent Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)

          if (!open) {
            resetForm()
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Agent" : "Create Agent"}</DialogTitle>

            <DialogDescription>
              {editing
                ? "Update your agent name and instructions."
                : "Create a new AI agent profile with custom instructions."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Agent Name */}
            <div className="space-y-2">
              <label htmlFor="agent-name" className="text-sm font-medium">
                Agent Name
              </label>

              <Input
                id="agent-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Enter agent name"
              />
            </div>

            {/* Agent Description */}
            <div className="space-y-2">
              <label
                htmlFor="agent-description"
                className="text-sm font-medium"
              >
                Instructions and Purpose
              </label>

              <Textarea
                id="agent-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe what this agent should do..."
                className="min-h-32"
              />
            </div>

            <div className="space-y-3 rounded-lg border p-3">
              <div>
                <h3 className="text-sm font-medium">Allowed built-in tools</h3>
                <p className="text-xs text-muted-foreground">
                  This agent can call only tools enabled here and globally in Tools.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {builtinTools.filter((tool) => tool.available).map((tool) => (
                  <label key={tool.id} className="flex items-start gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted/50">
                    <input
                      type="checkbox"
                      checked={enabledToolIds.includes(tool.id)}
                      disabled={!tool.enabled}
                      onChange={(event) => setEnabledToolIds((current) =>
                        event.target.checked
                          ? [...new Set([...current, tool.id])]
                          : current.filter((id) => id !== tool.id)
                      )}
                      className="mt-0.5"
                    />
                    <span className="min-w-0">
                      <span className="block font-medium">{tool.name}</span>
                      <span className="block text-xs text-muted-foreground">{tool.description}</span>
                      {!tool.enabled && <span className="block text-[11px] text-muted-foreground">Enable this tool in Tools first.</span>}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-lg border p-3">
              <div>
                <h3 className="text-sm font-medium">Connector dependencies</h3>
                <p className="text-xs text-muted-foreground">
                  Only connected and enabled connectors selected here will be available to this agent.
                </p>
              </div>
              {connectorsQuery.isLoading ? (
                <p className="text-xs text-muted-foreground">Loading installed connectors...</p>
              ) : installedConnectors.filter((connector) => connector.connected && connector.enabled).length === 0 ? (
                <p className="text-xs text-muted-foreground">No connected and enabled connectors. Install and connect one from the Connectors marketplace.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {installedConnectors.map((connector) => (
                    <label key={connector.id} className="flex items-start gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={selectedConnectorIds.includes(connector.id)}
                        disabled={!connector.connected || !connector.enabled}
                        onChange={(event) => setSelectedConnectorIds((current) =>
                          event.target.checked
                            ? [...new Set([...current, connector.id])]
                            : current.filter((id) => id !== connector.id)
                        )}
                        className="mt-0.5"
                      />
                      <span className="min-w-0">
                        <span className="block font-medium">{connector.name}</span>
                        <span className="block text-xs text-muted-foreground">{connector.runtimeTools.length} tools · {connector.connected && connector.enabled ? "Ready" : "Not available"}</span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Form Error */}
            {save.error instanceof Error && (
              <p role="alert" className="text-sm text-destructive">
                {save.error.message}
              </p>
            )}

            {/* Form Actions */}
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={save.isPending}
                onClick={() => {
                  setDialogOpen(false)
                  resetForm()
                }}
              >
                Cancel
              </Button>

              <Button
                disabled={!name.trim() || save.isPending}
                onClick={() => save.mutate()}
              >
                {save.isPending
                  ? "Saving..."
                  : editing
                    ? "Update Agent"
                    : "Create Agent"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  )
}
