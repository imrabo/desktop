import {
  CircleHelp,
  Command,
  Folder,
  Layers3,
  MessageSquare,
  Plug,
  Settings2,
  Wrench,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { SidebarConversations } from "@/components/sidebar-conversations";
import { useConversationState } from "@/features/chat/hooks/useConversationState";

const navigation = [
  { title: "New Chat", url: "/chat", icon: MessageSquare },
  { title: "Connectors", url: "/connectors", icon: Plug },
  { title: "Sub-agents", url: "/agents", icon: Layers3 },
  { title: "Projects", url: "/projects", icon: Folder },
  { title: "Tools", url: "/tools", icon: Wrench },
];

export function AppSidebar({ ...props }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { createChat } = useConversationState();

  const isRouteActive = (url: string) => {
    if (url === "/chat") {
      return location.pathname === "/chat" || location.pathname.startsWith("/chat/");
    }
    return location.pathname === url || location.pathname.startsWith(`${url}/`);
  };

  const openNavigation = async (url: string) => {
    if (url === "/chat") {
      const chat = await createChat();
      navigate(`/chat/${chat.id}`);
      return;
    }
    navigate(url);
  };

  return (
    <Sidebar variant="inset" {...props}>
      <SidebarHeader className="p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="flex! h-14 w-full flex-row! items-center! justify-start! gap-3"
            >
              <Link to="/chat" className="flex w-full flex-row items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
                  <Command className="size-5" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-center text-left leading-tight">
                  <span className="truncate text-sm font-semibold">Imrabo</span>
                  <span className="truncate text-xs text-muted-foreground">AI Workspace</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="min-h-0 px-2">
        <SidebarMenu className="gap-1">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.url);
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  isActive={active}
                  tooltip={item.title}
                  className="h-10 w-full gap-3 rounded-lg px-3"
                  onClick={() => { void openNavigation(item.url); }}
                >
                  <Icon className="size-4.5 shrink-0" />
                  <span className="truncate text-sm font-medium">{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
        <SidebarConversations />
      </SidebarContent>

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
              tooltip="Help"
              className="h-10 w-full gap-3 rounded-lg px-3"
              onClick={() => navigate("/settings?tab=help")}
            >
              <CircleHelp className="size-[18px] shrink-0" />
              <span className="text-sm font-medium">Help</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
