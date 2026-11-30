import {
  MoreHorizontal,
  Eye,
  Crown,
  Pencil,
  Trash2,
  Download,
  Plug,
} from "lucide-react"
import { useNavigate } from "react-router-dom"

import type { Connector } from "../types/connector.types"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface ConnectorCardProps {
  connector: Connector
  onDelete: (connector: Connector) => void
}

export function ConnectorCard({ connector, onDelete }: ConnectorCardProps) {
  const navigate = useNavigate()

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/40 hover:shadow-sm">
      {/* Thumbnail */}
      <div className="relative flex h-44 items-center justify-center overflow-hidden bg-muted/40">
        {connector.thumbnail ? (
          <img
            src={connector.thumbnail}
            alt={connector.title}
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <Plug className="size-12 text-muted-foreground/40" />
        )}

        {/* Premium Badge */}
        {connector.isPremium && (
          <Badge className="absolute top-3 left-3 gap-1 bg-amber-500 text-white hover:bg-amber-500">
            <Crown className="size-3" />
            Premium
          </Badge>
        )}

        {/* Actions */}
        <div className="absolute top-3 right-3">
          <DropdownMenu>
            <DropdownMenuTrigger>
              <Button
                variant="secondary"
                size="icon"
                className="size-8 rounded-lg bg-background/90 shadow-sm backdrop-blur"
                aria-label={`Actions for ${connector.title}`}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                onClick={() => navigate(`/connectors/${connector.id}`)}
              >
                <Eye className="mr-2 size-4" />
                View details
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => navigate(`/connectors/${connector.id}/edit`)}
              >
                <Pencil className="mr-2 size-4" />
                Edit connector
              </DropdownMenuItem>

              <DropdownMenuItem
                className="text-destructive"
                onClick={() => onDelete(connector)}
              >
                <Trash2 className="mr-2 size-4" />
                Delete connector
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{connector.title}</h3>

          <p className="mt-1 line-clamp-2 min-h-10 text-sm text-muted-foreground">
            {connector.description || "No description available."}
          </p>
        </div>

        {/* Metadata */}
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{connector.category}</Badge>

          <Badge variant="secondary">{connector.fileType}</Badge>

          {!connector.isPremium && (
            <Badge variant="outline" className="text-muted-foreground">
              Free
            </Badge>
          )}
        </div>

        {/* Footer */}
        <div className="mt-auto flex items-center justify-between border-t pt-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Download className="size-3.5" />
            {connector.downloads ?? 0} downloads
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="h-8"
            onClick={() => navigate(`/connectors/${connector.id}`)}
          >
            View details
            <Eye className="ml-2 size-3.5" />
          </Button>
        </div>
      </div>
    </article>
  )
}
