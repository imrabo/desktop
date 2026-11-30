import * as React from "react"
import { Command as CommandIcon, Moon, Search, Sun, User } from "lucide-react"
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom"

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

const navigation = [
  { title: "New Chat", path: "/chat" },
  { title: "Connectors", path: "/connectors" },
  { title: "Sub-agents", path: "/agents" },
  { title: "Projects", path: "/projects" },
  { title: "Settings", path: "/settings" },
]

function getPageTitle(pathname: string) {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/chat"

  const matchedRoute = [...navigation]
    .sort((a, b) => b.path.length - a.path.length)
    .find(
      (item) =>
        normalizedPath === item.path ||
        normalizedPath.startsWith(`${item.path}/`)
    )

  if (!matchedRoute) return "Workspace"

  const segments = normalizedPath
    .slice(matchedRoute.path.length)
    .split("/")
    .filter(Boolean)

  if (segments.length > 0) {
    const lastSegment = segments[segments.length - 1]

    return lastSegment
      .replace(/[-_]/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase())
  }

  return matchedRoute.title
}

export default function AppLayout() {
  const [commandOpen, setCommandOpen] = React.useState(false)

  const { theme, setTheme } = useTheme()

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
    },
    [navigate]
  )

  return (
    <SidebarProvider defaultOpen className="min-h-svh">
      <AppSidebar />

      <SidebarInset className="min-w-0 overflow-hidden bg-background">
        {/* Application Header */}
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border/70 px-4 md:px-6">
          {/* Sidebar Toggle */}
          <SidebarTrigger className="-ml-1 size-9 shrink-0" />

          <Separator orientation="vertical" className="mr-1 h-4" />

          {/* Breadcrumb */}
          <Breadcrumb className="min-w-0 flex-1">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbPage className="truncate">
                  {pageTitle}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          {/* Header Actions */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Search */}
            <Button
              variant="outline"
              className="h-9 w-9 justify-center rounded-lg px-0 text-muted-foreground md:w-[240px] md:justify-between md:px-3"
              onClick={() => setCommandOpen(true)}
              aria-label="Search Imrabo"
            >
              <span className="flex items-center gap-2">
                <Search className="size-4" />
                <span className="hidden md:inline">Search Imrabo...</span>
              </span>

              <span className="hidden items-center gap-1 rounded border bg-muted px-1.5 py-0.5 text-[10px] md:flex">
                <CommandIcon className="size-3" />K
              </span>
            </Button>

            {/* Theme Toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="size-9 rounded-lg"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={
                isDark ? "Switch to light mode" : "Switch to dark mode"
              }
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
            </Button>

            {/* Settings */}
            <Button variant="ghost" size="icon" className="size-9 rounded-lg">
              <Link to="/settings" aria-label="Settings" title="Settings">
                <span className="sr-only">Settings</span>
                <User />
              </Link>
            </Button>
          </div>
        </header>

        {/* Main Content */}
        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          <Outlet />
        </main>
      </SidebarInset>

      {/* Command Palette */}
      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <Command>
          <CommandInput placeholder="Search Imrabo or jump to a page..." />

          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>

            <CommandGroup heading="Workspace">
              <CommandItem onSelect={() => goTo("/chat")}>New Chat</CommandItem>

              <CommandItem onSelect={() => goTo("/connectors")}>
                Connectors
              </CommandItem>

              <CommandItem onSelect={() => goTo("/agents")}>
                Sub-agents
              </CommandItem>

              <CommandItem onSelect={() => goTo("/projects")}>
                Projects
              </CommandItem>
            </CommandGroup>

            <CommandGroup heading="Preferences">
              <CommandItem onSelect={() => goTo("/settings")}>
                Settings
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </SidebarProvider>
  )
}
