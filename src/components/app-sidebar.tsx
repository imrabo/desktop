import { useMemo, useState } from "react"
import {
  CircleHelp,
  Command,
  Folder,
  FolderKanban,
  Layers3,
  MessageSquare,
  Plus,
  Plug,
  Settings2,
  Wrench,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
} from "lucide-react"

import { Link, useLocation, useNavigate } from "react-router-dom"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

import { SidebarConversations } from "@/components/sidebar-conversations"
import { useConversationState } from "@/features/chat/hooks/useConversationState"

import { Button } from "@/components/ui/button"

const navigation = [
  { title: "New Chat", url: "/chat", icon: MessageSquare },
  { title: "Connectors", url: "/connectors", icon: Plug },
  { title: "Sub-agents", url: "/agents", icon: Layers3 },
  { title: "Projects", url: "/projects", icon: Folder },
  { title: "Tools", url: "/tools", icon: Wrench },
]

const INITIAL_VISIBLE_COUNT = 5

export function AppSidebar({ ...props }) {
  const location = useLocation()
  const navigate = useNavigate()

  const { state } = useSidebar()

  const { projects, conversations, createChat, ready } = useConversationState()

  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(
    new Set()
  )

  const [collapsedProjects, setCollapsedProjects] = useState<Set<string>>(
    new Set()
  )

  const isCollapsed = state === "collapsed"

  const isRouteActive = (url: string) => {
    if (url === "/chat") {
      return (
        location.pathname === "/chat" || location.pathname.startsWith("/chat/")
      )
    }

    return location.pathname === url || location.pathname.startsWith(`${url}/`)
  }

  const activeConversationId = location.pathname.startsWith("/chat/")
    ? location.pathname.split("/")[2]
    : null

  const projectGroups = useMemo(() => {
    return projects.map((project) => ({
      project,
      conversations: conversations
        .filter((chat) => chat.projectId === project.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    }))
  }, [projects, conversations])

  const unassignedConversations = useMemo(() => {
    return conversations
      .filter(
        (chat) =>
          !chat.projectId ||
          !projects.some((project) => project.id === chat.projectId)
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [conversations, projects])

  const openNavigation = async (url: string) => {
    if (url === "/chat") {
      const chat = await createChat()
      navigate(`/chat/${chat.id}`)
      return
    }

    navigate(url)
  }

  const toggleProject = (projectId: string) => {
    setCollapsedProjects((current) => {
      const next = new Set(current)

      if (next.has(projectId)) {
        next.delete(projectId)
      } else {
        next.add(projectId)
      }

      return next
    })
  }

  const toggleProjectConversations = (projectId: string) => {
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

  const createProjectChat = async (projectId: string) => {
    const chat = await createChat(projectId)
    navigate(`/chat/${chat.id}`)
  }

  return (
    <Sidebar variant="inset" {...props}>
      {/* Header */}
      <SidebarHeader className="p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="flex! h-14 w-full flex-row! items-center! justify-start! gap-3"
            >
              <Link
                to="/chat"
                className="flex w-full flex-row items-center gap-3"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
                  <Command className="size-5" />
                </div>

                {!isCollapsed && (
                  <div className="flex min-w-0 flex-1 flex-col justify-center text-left leading-tight">
                    <span className="truncate text-sm font-semibold">
                      Imrabo
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      AI Workspace
                    </span>
                  </div>
                )}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      {/* Navigation and conversations */}
      <SidebarContent className="min-h-0 gap-3 px-2">
        <SidebarMenu className="gap-1">
          {navigation.map((item) => {
            const Icon = item.icon
            const active = isRouteActive(item.url)

            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  isActive={active}
                  tooltip={item.title}
                  className="h-10 w-full gap-3 rounded-lg px-3"
                  onClick={() => {
                    void openNavigation(item.url)
                  }}
                >
                  <Icon className="size-4.5 shrink-0" />
                  <span className="truncate text-sm font-medium">
                    {item.title}
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>

        {/* Conversation and project groups */}
        {!isCollapsed && (
          <div className="min-h-0 space-y-4">
            {/* Projects */}
            <section className="space-y-1">
              <div className="flex items-center justify-between px-3 py-1">
                <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Projects
                </span>

                <button
                  type="button"
                  onClick={() => navigate("/projects")}
                  className="rounded p-1 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
                  aria-label="Manage projects"
                >
                  <Plus className="size-3.5" />
                </button>
              </div>

              {!ready ? (
                <p className="px-3 py-2 text-xs text-muted-foreground">
                  Loading projects...
                </p>
              ) : projectGroups.length === 0 ? (
                <button
                  type="button"
                  onClick={() => navigate("/projects")}
                  className="w-full rounded-lg px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-sidebar-accent"
                >
                  Create your first project
                </button>
              ) : (
                <div className="space-y-1">
                  {projectGroups.map(({ project, conversations: items }) => {
                    const isProjectCollapsed = collapsedProjects.has(project.id)

                    const isExpanded = expandedProjects.has(project.id)

                    const visibleItems = isExpanded
                      ? items
                      : items.slice(0, INITIAL_VISIBLE_COUNT)

                    const hasMore = items.length > INITIAL_VISIBLE_COUNT

                    return (
                      <div key={project.id} className="space-y-1">
                        {/* Project heading */}
                        <div className="group flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleProject(project.id)}
                            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-sidebar-accent"
                          >
                            {isProjectCollapsed ? (
                              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                            )}

                            <FolderKanban className="size-4 shrink-0 text-muted-foreground" />

                            <span className="min-w-0 flex-1 truncate font-medium">
                              {project.name}
                            </span>

                            <span className="text-[10px] text-muted-foreground">
                              {items.length}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              void createProjectChat(project.id)
                            }}
                            className="rounded-md p-1.5 text-muted-foreground opacity-0 transition-all group-hover:opacity-100 hover:bg-sidebar-accent hover:text-foreground focus:opacity-100"
                            aria-label={`New conversation in ${project.name}`}
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>

                        {/* Project conversations */}
                        {!isProjectCollapsed && (
                          <div className="ml-4 space-y-0.5 border-l border-sidebar-border pl-2">
                            {visibleItems.map((chat) => {
                              const active = activeConversationId === chat.id

                              return (
                                <button
                                  key={chat.id}
                                  type="button"
                                  onClick={() => navigate(`/chat/${chat.id}`)}
                                  className={`flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-2 text-left text-xs transition-colors ${
                                    active
                                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                                      : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                                  }`}
                                >
                                  <MessageSquare className="size-3.5 shrink-0" />

                                  <span className="min-w-0 flex-1 truncate">
                                    {chat.title || "New conversation"}
                                  </span>
                                </button>
                              )
                            })}

                            {items.length === 0 && (
                              <p className="px-2 py-2 text-[11px] text-muted-foreground">
                                No conversations yet
                              </p>
                            )}

                            {hasMore && (
                              <button
                                type="button"
                                onClick={() =>
                                  toggleProjectConversations(project.id)
                                }
                                className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-[11px] font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                              >
                                <MoreHorizontal className="size-3.5" />
                                {isExpanded
                                  ? "Show less"
                                  : `View all ${items.length}`}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Unassigned conversations */}
            <section className="space-y-1">
              <div className="px-3 py-1">
                <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Chats
                </span>
              </div>

              <SidebarConversations />
            </section>
          </div>
        )}

        {/* Collapsed sidebar fallback */}
        {isCollapsed && <SidebarConversations />}
      </SidebarContent>

      {/* Footer */}
      <SidebarFooter className="p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={isRouteActive("/settings")}
              tooltip="Settings"
              className="h-10 w-full gap-3 rounded-lg px-3"
              onClick={() => navigate("/settings")}
            >
              <Settings2 className="size-[18px] shrink-0" />
              <span className="text-sm font-medium">Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={isRouteActive("/help")}
              tooltip="Help"
              className="h-10 w-full gap-3 rounded-lg px-3"
              onClick={() => navigate("/help")}
            >
              <CircleHelp className="size-[18px] shrink-0" />
              <span className="text-sm font-medium">Help</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
