import { useMemo, useState } from "react"
import {
  FolderKanban,
  Plus,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Clock3,
} from "lucide-react"
import { useNavigate } from "react-router-dom"

import { useConversationState } from "@/features/chat/hooks/useConversationState"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const INITIAL_VISIBLE_COUNT = 5

export default function ProjectsPage() {
  const { projects, conversations, createProject, createChat, ready } =
    useConversationState()

  const [name, setName] = useState("")
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(
    new Set()
  )
  const [creating, setCreating] = useState(false)

  const navigate = useNavigate()

  // Only show conversations assigned to each project.
  // Most recently updated conversations appear first.
  const projectConversations = useMemo(() => {
    return projects.map((project) => {
      const items = conversations
        .filter((chat) => chat.projectId === project.id)
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        )

      return {
        project,
        conversations: items,
      }
    })
  }, [projects, conversations])

  async function handleCreateProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const projectName = name.trim()

    if (!projectName || !ready || creating) return

    setCreating(true)

    try {
      await createProject(projectName)
      setName("")
    } finally {
      setCreating(false)
    }
  }

  function toggleProject(projectId: string) {
    setExpandedProjects((current) => {
      const next = new Set(current)

      if (next.has(projectId)) {
        next.delete(projectId)
      } else {
        next.add(projectId)
      }

      return next
    })
  }

  async function handleCreateChat(projectId: string) {
    const chat = await createChat(projectId)
    navigate(`/chat/${chat.id}`)
  }

  return (
    <main className="h-full min-h-0 overflow-y-auto px-6 py-8">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        {/* Page heading */}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Organize conversations into separate workspaces.
          </p>
        </div>

        {/* Create project */}
        <form className="flex gap-2" onSubmit={handleCreateProject}>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Project name"
            aria-label="Project name"
            maxLength={100}
          />

          <Button type="submit" disabled={!ready || !name.trim() || creating}>
            <Plus className="size-4" />
            {creating ? "Creating..." : "Create project"}
          </Button>
        </form>

        {/* Loading */}
        {!ready ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Loading projects...
          </p>
        ) : projects.length === 0 ? (
          /* Empty state */
          <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed text-center">
            <FolderKanban className="mb-3 size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No projects yet. Create one to group related conversations.
            </p>
          </div>
        ) : (
          /* Project cards */
          <div className="grid gap-4 sm:grid-cols-2">
            {projectConversations.map(({ project, conversations: items }) => {
              const isExpanded = expandedProjects.has(project.id)

              const visibleConversations = isExpanded
                ? items
                : items.slice(0, INITIAL_VISIBLE_COUNT)

              const hasMore = items.length > INITIAL_VISIBLE_COUNT

              return (
                <Card
                  key={project.id}
                  className="flex min-w-0 flex-col transition-colors hover:border-primary/30"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <CardTitle className="flex min-w-0 items-center gap-2 text-base">
                        <FolderKanban className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{project.name}</span>
                      </CardTitle>

                      <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                        {items.length} {items.length === 1 ? "chat" : "chats"}
                      </span>
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col gap-3">
                    {/* Conversation list */}
                    {items.length === 0 ? (
                      <div className="flex min-h-24 flex-col items-center justify-center rounded-lg border border-dashed">
                        <MessageSquare className="mb-2 size-5 text-muted-foreground" />
                        <p className="text-xs text-muted-foreground">
                          No conversations in this project yet.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {visibleConversations.map((chat) => (
                          <button
                            key={chat.id}
                            type="button"
                            onClick={() => navigate(`/chat/${chat.id}`)}
                            className="flex w-full min-w-0 items-center gap-2 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-muted"
                          >
                            <MessageSquare className="size-4 shrink-0 text-muted-foreground" />

                            <span className="min-w-0 flex-1 truncate text-sm">
                              {chat.title || "New conversation"}
                            </span>

                            <Clock3 className="size-3.5 shrink-0 text-muted-foreground/60" />
                          </button>
                        ))}
                      </div>
                    )}

                    {/* View more / less */}
                    {hasMore && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleProject(project.id)}
                        className="w-full justify-center gap-2 text-xs text-muted-foreground"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="size-4" />
                            Show less
                          </>
                        ) : (
                          <>
                            <ChevronDown className="size-4" />
                            View all {items.length} conversations
                          </>
                        )}
                      </Button>
                    )}

                    <div className="mt-auto border-t border-border pt-3">
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => {
                          void handleCreateChat(project.id)
                        }}
                      >
                        <Plus className="mr-1 size-4" />
                        New conversation
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
