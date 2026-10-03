import type { LucideIcon } from "lucide-react";
import { NavLink } from "react-router-dom";

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Button } from "./ui/button";

type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
};

export function NavMain({ items }: { items: NavItem[] }) {
  return (
    <SidebarGroup className="px-2 py-0">
      <SidebarGroupLabel>Workspace</SidebarGroupLabel>

      <SidebarMenu>
        {items.map((item) => (
          <SidebarMenuItem key={item.title}>
            <SidebarMenuButton  tooltip={item.title}>
              <NavLink to={item.url}>
                {({ isActive }) => (
                  <Button className="flex">
                    <item.icon
                      className={
                        isActive
                          ? "text-sidebar-accent-foreground"
                          : undefined
                      }
                    />

                    <span
                      className={
                        isActive
                          ? "font-medium"
                          : undefined
                      }
                    >
                      {item.title}
                    </span>
                  </Button>
                )}
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}