import {
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  Bot,
  Crown,
  Wrench,
} from "lucide-react"

import type { Agent } from "../types/agent.types"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface AgentCardProps {
  agent: Agent
  onEdit: (agent: Agent) => void
  onDelete: (agent: Agent) => void
  onView: (agent: Agent) => void
}

export function AgentsCard({
  agent,
  onEdit,
  onDelete,
  onView,
}: AgentCardProps) {
  const isDefault = agent.id === "default"

  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/40 hover:shadow-sm">
      {/* Card Header */}
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Bot className="size-5" />
          </div>

          <div className="min-w-0">
            <h3 className="truncate font-semibold text-foreground">
              {agent.name}
            </h3>

            <p className="mt-0.5 text-xs text-muted-foreground">
              {isDefault ? "System Agent" : "Custom Agent"}
            </p>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 shrink-0 rounded-lg border border-border/70"
              aria-label={`Actions for ${agent.name}`}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={() => onView(agent)}>
              <Eye className="mr-2 size-4" />
              View details
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => onEdit(agent)}>
              <Pencil className="mr-2 size-4" />
              Edit agent
            </DropdownMenuItem>

            {!isDefault && (
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => onDelete(agent)}
              >
                <Trash2 className="mr-2 size-4" />
                Delete agent
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Description */}
      <div className="flex flex-1 flex-col gap-4 px-4 pb-4">
        <p className="line-clamp-3 min-h-[60px] text-sm leading-relaxed text-muted-foreground">
          {agent.description || "No description available."}
        </p>

        {/* Metadata */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="gap-1">
            <Bot className="size-3" />
            {agent.model || "Default"}
          </Badge>

          <Badge variant="secondary" className="gap-1">
            <Wrench className="size-3" />
            {agent.enabledTools?.length ?? 0} tools
          </Badge>

          {isDefault && (
            <Badge variant="outline" className="gap-1">
              <Crown className="size-3 text-amber-500" />
              System
            </Badge>
          )}
        </div>

        {/* Footer */}
        <div className="mt-auto flex items-center justify-between border-t pt-3">
          <span className="text-xs text-muted-foreground">
            {isDefault ? "Built-in agent" : "Custom configuration"}
          </span>

          <Button
            variant="ghost"
            size="sm"
            className="h-8"
            onClick={() => onView(agent)}
          >
            View details
            <Eye className="ml-2 size-3.5" />
          </Button>
        </div>
      </div>
    </article>
  )
}
