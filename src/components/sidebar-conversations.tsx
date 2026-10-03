import * as React from "react";
import {
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { NavLink } from "react-router-dom";

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

type Conversation = {
  id: string;
  title: string;
  updatedAt: number;
};

const initialConversations: Conversation[] = [
  {
    id: "demo-1",
    title: "Welcome to ImRabo",
    updatedAt: Date.now(),
  },
];

export function SidebarConversations() {
  const [conversations, setConversations] = React.useState<
    Conversation[]
  >(initialConversations);

  React.useEffect(() => {
    const handleNewChat = () => {
      const conversation: Conversation = {
        id: crypto.randomUUID(),
        title: "New conversation",
        updatedAt: Date.now(),
      };

      setConversations((current) => [
        conversation,
        ...current,
      ]);
    };

    window.addEventListener("imrabo:new-chat", handleNewChat);

    return () => {
      window.removeEventListener(
        "imrabo:new-chat",
        handleNewChat,
      );
    };
  }, []);

  const deleteConversation = (id: string) => {
    setConversations((current) =>
      current.filter((conversation) => conversation.id !== id),
    );
  };

  return (
    <SidebarGroup className="min-h-0 flex-1 px-2">
      <div className="flex items-center justify-between">
        <SidebarGroupLabel className="flex-1">
          Conversations
        </SidebarGroupLabel>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-1">
        <SidebarMenu>
          {conversations.length === 0 ? (
            <div className="px-2 py-6 text-center text-xs text-muted-foreground">
              No conversations yet.
            </div>
          ) : (
            conversations.map((conversation) => (
              <SidebarMenuItem key={conversation.id}>
                <SidebarMenuButton
                  
                  tooltip={conversation.title}
                >
                  <NavLink to={`/chat/${conversation.id}`}>
                    <MessageSquare className="size-4 shrink-0" />

                    <span className="truncate">
                      {conversation.title}
                    </span>
                  </NavLink>
                </SidebarMenuButton>

                <SidebarMenuAction
                  showOnHover
                  className="group-data-[collapsible=icon]:hidden"
                >
                  <MoreHorizontal />
                </SidebarMenuAction>
              </SidebarMenuItem>
            ))
          )}
        </SidebarMenu>
      </div>
    </SidebarGroup>
  );
}