import {
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Clock3,
  Loader2,
  Terminal,
  Wrench,
} from "lucide-react";

import {
  ScrollArea,
} from "@/components/ui/scroll-area";

import {
  Badge,
} from "@/components/ui/badge";

import {
  Separator,
} from "@/components/ui/separator";

type ActivityStatus =
  | "running"
  | "completed"
  | "pending"
  | "error";

type ActivityItem = {
  id: string;
  title: string;
  description?: string;
  status: ActivityStatus;
  type: "agent" | "tool" | "mcp" | "system";
  time?: string;
};

const activities: ActivityItem[] = [
  {
    id: "1",
    title: "Ready",
    description: "Waiting for an agent action",
    status: "completed",
    type: "system",
  },
];

function StatusIcon({
  status,
}: {
  status: ActivityStatus;
}) {
  switch (status) {
    case "running":
      return (
        <Loader2 className="size-4 animate-spin text-primary" />
      );

    case "completed":
      return (
        <CheckCircle2 className="size-4 text-emerald-500" />
      );

    case "pending":
      return (
        <Clock3 className="size-4 text-muted-foreground" />
      );

    case "error":
      return (
        <CircleDot className="size-4 text-destructive" />
      );
  }
}

function TypeIcon({
  type,
}: {
  type: ActivityItem["type"];
}) {
  switch (type) {
    case "tool":
      return <Wrench className="size-3.5" />;

    case "mcp":
      return <Terminal className="size-3.5" />;

    case "agent":
      return <ChevronRight className="size-3.5" />;

    default:
      return <CircleDot className="size-3.5" />;
  }
}

export function ActivityPanel() {
  return (
    <div className="flex min-h-0 w-full flex-col bg-background">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <div>
          <h2 className="text-sm font-semibold">
            Activity
          </h2>

          <p className="text-xs text-muted-foreground">
            Current execution
          </p>
        </div>

        <Badge
          variant="secondary"
          className="text-[10px]"
        >
          Idle
        </Badge>
      </div>

      <Separator />

      {/* Activity */}
      <ScrollArea className="min-h-0 flex-1">
        <div className="p-4">
          <div className="mb-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Execution
          </div>

          <div className="space-y-1">
            {activities.map((activity) => (
              <div
                key={activity.id}
                className="rounded-lg border bg-muted/20 p-3"
              >
                <div className="flex items-start gap-3">
                  <StatusIcon
                    status={activity.status}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {activity.title}
                      </span>

                      <TypeIcon
                        type={activity.type}
                      />
                    </div>

                    {activity.description && (
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {activity.description}
                      </p>
                    )}

                    {activity.time && (
                      <p className="mt-2 text-[10px] text-muted-foreground">
                        {activity.time}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Future execution information */}
          <div className="mt-6">
            <div className="mb-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Runtime
            </div>

            <div className="space-y-2">
              <RuntimeRow
                label="Provider"
                value="Not selected"
              />

              <RuntimeRow
                label="Model"
                value="Not selected"
              />

              <RuntimeRow
                label="Tools"
                value="0 enabled"
              />

              <RuntimeRow
                label="MCP"
                value="0 servers"
              />
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}

function RuntimeRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between rounded-md border px-3 py-2">
      <span className="text-xs text-muted-foreground">
        {label}
      </span>

      <span className="max-w-32 truncate text-xs font-medium">
        {value}
      </span>
    </div>
  );
}
