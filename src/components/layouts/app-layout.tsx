import * as React from "react"
import { LogOut, Moon, Search, Sun, User } from "lucide-react"
import { Outlet, useLocation, useNavigate } from "react-router-dom"

import { AppSidebar } from "@/components/app-sidebar"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"

import { useTheme } from "@/components/theme-provider"
import { useConversationState } from "@/features/chat/hooks/useConversationState"
import { useAuth } from "@/features/auth/hooks/AuthProvider"

const navigation = [
  { title: "New Chat", path: "/chat" },
  { title: "Models", path: "/models" },
  { title: "Agents", path: "/agents" },
  { title: "Sub-agents", path: "/sub-agents" },
  { title: "Connectors", path: "/connectors" },
  { title: "Projects", path: "/projects" },
  { title: "Tools", path: "/tools" },
  { title: "Settings", path: "/settings" },
]

function getPageTitle(pathname: string) {
  const normalized = pathname.replace(/\/+$/, "") || "/chat"

  const matched = [...navigation]
    .sort((a, b) => b.path.length - a.path.length)
    .find(
      (item) =>
        normalized === item.path || normalized.startsWith(`${item.path}/`)
    )

  if (!matched) return "Workspace"

  if (matched.path === "/chat" && normalized !== "/chat") {
    return "Chat"
  }

  const segments = normalized
    .slice(matched.path.length)
    .split("/")
    .filter(Boolean)

  return segments.length
    ? segments[segments.length - 1]
        .replace(/[-_]/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase())
    : matched.title
}

export default function AppLayout() {
  const [commandOpen, setCommandOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")

  const { theme, setTheme } = useTheme()
  const { user, logout } = useAuth()

  const { conversations, projects, createChat, ready } = useConversationState()

  const navigate = useNavigate()
  const location = useLocation()

  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)

  const pageTitle = getPageTitle(location.pathname)

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setCommandOpen((previous) => !previous)
      }
    }

    window.addEventListener("keydown", onKeyDown)

    return () => {
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [])

  const goTo = React.useCallback(
    (path: string) => {
      navigate(path)
      setCommandOpen(false)
      setSearch("")
    },
    [navigate]
  )

  const openNewChat = async () => {
    const chat = await createChat()
    goTo(`/chat/${chat.id}`)
  }

  const query = search.trim().toLowerCase()

  const foundConversations = query
    ? conversations
        .filter(
          (item) =>
            item.title.toLowerCase().includes(query) ||
            item.messages.some((message) =>
              message.content.toLowerCase().includes(query)
            )
        )
        .slice(0, 8)
    : []

  const foundProjects = query
    ? projects
        .filter((item) => item.name.toLowerCase().includes(query))
        .slice(0, 5)
    : []

  return (
    <SidebarProvider defaultOpen className="h-svh min-h-0 overflow-hidden">
      <AppSidebar />

      <SidebarInset className="flex h-svh min-h-0 min-w-0 flex-col overflow-hidden bg-background">
        {/* Gradient application header */}
        <header className="relative z-40 flex h-16 min-h-16 shrink-0 items-center justify-between gap-2 border-b px-4 md:px-6">
          {/* Left section */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <SidebarTrigger className="-ml-1 size-9 shrink-0" />

            <Separator orientation="vertical" className="h-4 bg-white/20" />

            <Breadcrumb className="min-w-0">
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbPage className="truncate">
                    {pageTitle}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          {/* Right section */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Search */}
            <Button
              variant="ghost"
              size="icon"
              className="size-9 rounded-lg"
              onClick={() => setCommandOpen(true)}
              aria-label="Search Imrabo"
            >
              <Search className="size-4" />
            </Button>

            {/* Theme toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="size-9 rounded-lg"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={
                isDark ? "Switch to light mode" : "Switch to dark mode"
              }
            >
              {isDark ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
            </Button>

            <div className="hidden max-w-44 truncate text-xs text-muted-foreground sm:block" title={user?.email}>{user?.name || user?.email}</div>
            <Button variant="ghost" size="icon" className="size-9 rounded-lg" onClick={() => navigate("/settings")} aria-label="Settings">
              <User className="size-4" />
            </Button>
            <Button variant="ghost" size="icon" className="size-9 rounded-lg" onClick={() => void logout()} aria-label="Sign out" title="Sign out">
              <LogOut className="size-4" />
            </Button>
          </div>
        </header>

        {/* Main application viewport */}
        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <Outlet />
        </main>
      </SidebarInset>

      {/* Global command dialog */}
      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search projects, conversations, and messages..."
            value={search}
            onValueChange={setSearch}
          />

          <CommandList>
            <CommandEmpty>
              {query
                ? "No matching projects or conversations."
                : "Start typing to search."}
            </CommandEmpty>

            {!query && (
              <CommandGroup heading="Workspace">
                <CommandItem
                  disabled={!ready}
                  onSelect={() => {
                    void openNewChat()
                  }}
                >
                  New Chat
                </CommandItem>

                <CommandItem onSelect={() => goTo("/connectors")}>
                  Connectors
                </CommandItem>

                <CommandItem onSelect={() => goTo("/agents")}>
                  Sub-agents
                </CommandItem>

                <CommandItem onSelect={() => goTo("/projects")}>
                  Projects
                </CommandItem>

                <CommandItem onSelect={() => goTo("/settings")}>
                  Settings
                </CommandItem>
              </CommandGroup>
            )}

            {foundProjects.length > 0 && (
              <CommandGroup heading="Projects">
                {foundProjects.map((item) => (
                  <CommandItem key={item.id} onSelect={() => goTo("/projects")}>
                    {item.name}

                    <span className="ml-auto text-xs text-muted-foreground">
                      Project
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {foundConversations.length > 0 && (
              <CommandGroup heading="Conversations">
                {foundConversations.map((item) => (
                  <CommandItem
                    key={item.id}
                    onSelect={() => goTo(`/chat/${item.id}`)}
                  >
                    {item.title}

                    <span className="ml-auto text-xs text-muted-foreground">
                      Chat
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </SidebarProvider>
  )
}
