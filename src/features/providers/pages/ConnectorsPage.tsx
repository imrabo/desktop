import React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  useConnectorsQuery,
  useDeleteConnectorMutation,
} from "../hooks/useConnector";
import type { Connector } from "../types/connector.types";
import { DataTable } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link, useNavigate } from "react-router-dom";
import { MoreHorizontal, PlusCircle, Eye, Crown } from "lucide-react";

export const ConnectorsPage: React.FC = () => {
  const { isLoading, data: connectorResponse, error } = useConnectorsQuery();
  const connectors = connectorResponse?.data ?? [];
  const { mutate: deleteConnector } = useDeleteConnectorMutation();
  const navigate = useNavigate();

  const columns: ColumnDef<Connector>[] = [
    {
      id: "serialNo",
      header: "Sr. No.",
      cell: ({ row }) => row.index + 1,
    },
    {
      accessorKey: "title",
      header: "Title",
      cell: ({ row }) => {
        const connector = row.original;
        return (
          <div className="flex items-center gap-3">
            {connector.thumbnail && (
              <img
                src={connector.thumbnail}
                alt={connector.title}
                className="size-10 rounded-xl object-cover"
              />
            )}
            <div>
              <p className="font-semibold text-foreground">{connector.title}</p>
              <p className="max-w-[260px] truncate text-xs text-muted-foreground">
                {connector.description}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "category",
      header: "Category",
      cell: ({ row }) => (
        <Badge variant="outline" className="rounded-full text-xs font-medium">
          {row.getValue("category")}
        </Badge>
      ),
    },
    {
      accessorKey: "fileType",
      header: "Type",
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{row.getValue("fileType")}</span>
      ),
    },
    {
      accessorKey: "downloads",
      header: "Downloads",
      cell: ({ row }) => (
        <span className="text-sm font-medium text-primary">{row.getValue("downloads")}</span>
      ),
    },
    {
      accessorKey: "isPremium",
      header: "Premium",
      cell: ({ row }) =>
        row.getValue("isPremium") ? (
          <Crown className="size-4 text-amber-500" />
        ) : (
          <span className="text-sm text-muted-foreground">Free</span>
        ),
    },
    {
      accessorKey: "createdAt",
      header: "Created At",
      cell: ({ row }) => {
        const createdAt = row.getValue("createdAt") as string | Date;
        return (
          <span className="text-sm text-muted-foreground">
            {new Date(createdAt).toLocaleDateString()}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const connector = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-lg border border-border/70"
                aria-label={`Actions for ${connector.title}`}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 rounded-xl border border-border bg-card">
              <DropdownMenuItem onClick={() => navigate(`/connectors/${connector.id}`)}>
                <Eye className="mr-2 size-3.5" />
                View details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate(`/connectors/${connector.id}/edit`)}>
                Edit connector
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => {
                  if (confirm(`Are you sure you want to delete "${connector.title}"?`)) {
                    deleteConnector(connector.id);
                  }
                }}
              >
                Delete connector
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-6xl space-y-6 p-6 md:p-8">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Connectors</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your connected tools, integrations, and resources.
            </p>
          </div>
          <Link to="/connectors/create">
            <Button className="h-10 rounded-xl px-4">
              <PlusCircle className="mr-2 size-4" />
              Add connector
            </Button>
          </Link>
        </header>

        <DataTable
          columns={columns}
          data={connectors}
          searchKey="title"
          searchPlaceholder="Search connectors..."
          loading={isLoading}
          onRowClick={(connector) => navigate(`/connectors/${connector.id}`)}
        />
        {error instanceof Error && (
          <p role="alert" className="text-sm text-destructive">{error.message}</p>
        )}
      </div>
    </main>
  );
};

export default ConnectorsPage;
