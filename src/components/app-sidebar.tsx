import * as React from "react"
import {
  Folder,
  MessageSquare,
  Plug,
  Layers3,
  Settings2,
  Command,
} from "lucide-react"
import { Link, useLocation } from "react-router-dom"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarGroup,
  SidebarGroupContent,
} from "@/components/ui/sidebar"

const navigation = [
  {
    title: "New Chat",
    url: "/chat",
    icon: MessageSquare,
  },
  {
    title: "Connectors",
    url: "/connectors",
    icon: Plug,
  },
  {
    title: "Sub-agents",
    url: "/agents",
    icon: Layers3,
  },
  {
    title: "Projects",
    url: "/projects",
    icon: Folder,
  },
]

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {}

export function AppSidebar({ ...props }: AppSidebarProps) {
  const location = useLocation()

  const isRouteActive = (url: string) => {
    if (url === "/chat") {
      return (
        location.pathname === "/chat" || location.pathname.startsWith("/chat/")
      )
    }

    return location.pathname === url || location.pathname.startsWith(`${url}/`)
  }

  return (
    <Sidebar variant="inset" {...props}>
      {/* Brand Header */}

      <SidebarHeader className="p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"

              className="!flex h-14 w-full !flex-row !items-center !justify-start gap-3"
            >
              <Link
                to="/chat"
                className="flex w-full flex-row items-center gap-3"
              >
                {/* Logo */}
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
                  <Command className="size-5" />
                </div>

                {/* Branding */}
                <div className="flex min-w-0 flex-1 flex-col justify-center text-left leading-tight">
                  <span className="truncate text-sm font-semibold">Imrabo</span>
                  <span className="truncate text-xs text-muted-foreground">
                    AI Workspace
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      {/* Main Navigation */}
      <SidebarContent className="px-2">
        <SidebarGroup className="p-0">
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {navigation.map((item) => {
                const Icon = item.icon
                const isActive = isRouteActive(item.url)

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.title}
                      className="h-10 w-full gap-3 rounded-lg px-3"
                    >
                      <Link
                        to={item.url}
                        className="flex w-full min-w-0 items-center gap-3"
                        aria-current={isActive ? "page" : undefined}
                      >
                        <Icon className="size-[18px] shrink-0" />

                        <span className="truncate text-sm font-medium">
                          {item.title}
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Bottom Navigation */}
      <SidebarFooter className="p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={isRouteActive("/settings")}
              tooltip="Settings"
              className="h-10 w-full gap-3 rounded-lg px-3"
            >
              <Link
                to="/settings"
                className="flex w-full items-center gap-3"
                aria-current={isRouteActive("/settings") ? "page" : undefined}
              >
                <Settings2 className="size-[18px] shrink-0" />
                <span className="text-sm font-medium">Settings</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
