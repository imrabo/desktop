import * as React from "react";
import {
  Folder,
  Hexagon,
  MessageSquare,
  Plug,
  Plus,
  Settings2,
  Layers3,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const navigation = [
  { title: "Chat", url: "/chat", icon: MessageSquare },
  { title: "Connectors", url: "/connectors", icon: Plug },
  { title: "Sub-agents", url: "/agents", icon: Layers3 },
  { title: "Projects", url: "/projects", icon: Folder },
];

export function AppSidebar(props: React.ComponentProps<typeof Sidebar>) {
  const location = useLocation();

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border" {...props}>
      <SidebarHeader className="border-b border-sidebar-border px-4 py-3 group-data-[collapsible=icon]:px-2">
        <div className="flex h-11 items-center justify-center gap-3">
          <Link to="/chat" className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/25">
              <Hexagon className="size-5 stroke-[2.5]" />
            </span>
            <span className="grid min-w-0 text-left leading-tight group-data-[collapsible=icon]:hidden">
              <span className="truncate text-sm font-semibold tracking-tight">ImRabo</span>
              <span className="truncate text-xs text-muted-foreground">Desktop POC</span>
            </span>
          </Link>
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-0 px-2 py-4">
        <SidebarGroup className="p-1">
          <SidebarMenu className="gap-2">
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link to="/chat" />}
                size="lg"
                className="h-12 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 hover:bg-primary/90 hover:text-primary-foreground data-[active=true]:bg-primary"
                onClick={() => window.dispatchEvent(new Event("imrabo:new-chat"))}
                tooltip="New Chat"
              >
                <Plus className="size-5" />
                <span className="group-data-[collapsible=icon]:hidden">New Chat</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>

        <SidebarGroup className="mt-3 p-1">
          <SidebarMenu className="gap-1.5">
            {navigation.map((item) => {
              const active =
                location.pathname === item.url ||
                (item.url !== "/chat" && location.pathname.startsWith(`${item.url}/`));
              const Icon = item.icon;

              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    render={<Link to={item.url} />}
                    isActive={active}
                    className="h-11 rounded-xl px-3 text-sm font-medium data-[active=true]:bg-primary/10 data-[active=true]:text-primary dark:data-[active=true]:bg-primary/20 dark:data-[active=true]:text-blue-300"
                    tooltip={item.title}
                  >
                    <Icon className="size-[19px]" />
                    <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="mt-auto border-t border-sidebar-border px-3 py-3 group-data-[collapsible=icon]:px-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link to="/settings" />}
              isActive={location.pathname === "/settings"}
              className="h-11 rounded-xl border border-sidebar-border/80 px-3 text-sm font-medium data-[active=true]:bg-primary/10 data-[active=true]:text-primary"
              tooltip="Settings"
            >
              <Settings2 className="size-[19px]" />
              <span className="group-data-[collapsible=icon]:hidden">Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
