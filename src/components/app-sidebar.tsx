import * as React from "react";
import {
  Brain,
  Boxes,
  MessageSquare,
  Plus,
  Settings2,
  SlidersHorizontal,
  Wrench,
} from "lucide-react";
import { Link } from "react-router-dom";

import { NavMain } from "@/components/nav-main";
import { TeamSwitcher } from "@/components/team-switcher";
import { SidebarConversations } from "@/components/sidebar-conversations";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

const workspaceNavigation = [
  {
    title: "Chat",
    url: "/chat",
    icon: MessageSquare,
  },
  {
    title: "Memory",
    url: "/memory",
    icon: Brain,
  },
  {
    title: "MCP / Tools",
    url: "/mcp",
    icon: Wrench,
  },
];

const configurationNavigation = [
  {
    title: "Provider",
    url: "/providers",
    icon: SlidersHorizontal,
  },
  {
    title: "Settings",
    url: "/settings",
    icon: Settings2,
  },
];

export function AppSidebar(
  props: React.ComponentProps<typeof Sidebar>,
) {
  return (
    <Sidebar collapsible="icon" {...props}>
      {/* Header */}
      <SidebarHeader className="border-b">
        <TeamSwitcher />
      </SidebarHeader>

      <SidebarContent className="min-h-0">
        {/* New chat */}
        <SidebarMenu className="px-2 py-2">
          <SidebarMenuItem>
            <SidebarMenuButton
              
              tooltip="New chat"
              className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link
                to="/chat"
                onClick={() => {
                  window.dispatchEvent(
                    new Event("imrabo:new-chat"),
                  );
                }}
              >
                <Plus />
                <span>New chat</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        {/* Workspace */}
        <NavMain
          // label={"Workspace"}
          items={workspaceNavigation}
        />

        {/* Conversations */}
        <SidebarConversations />

        {/* Configuration */}
        <NavMain
          // label="Configuration"
          items={configurationNavigation}
        />
      </SidebarContent>

      {/* Footer */}
      <SidebarFooter className="border-t">
        <div className="px-2 py-2 group-data-[collapsible=icon]:hidden">
          <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            <Boxes className="size-3.5 shrink-0" />
            <span>Local-first AI workspace</span>
          </div>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}