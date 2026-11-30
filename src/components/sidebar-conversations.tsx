import { useMemo } from "react";
import { Folder, MessageSquare, Plus } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { useConversationState } from "@/features/chat/hooks/useConversationState";
import { Button } from "@/components/ui/button";
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
export function SidebarConversations() {
  const { conversations, projects, createChat, ready } = useConversationState();
  const navigate = useNavigate();
  const location = useLocation();
  const activeId = location.pathname.split("/")[2];
  const groups = useMemo(() => projects.map((project) => ({ project, items: conversations.filter((chat) => chat.projectId === project.id) })), [projects, conversations]);
  const loose = conversations.filter((chat) => !chat.projectId);
  const openChat = async (projectId: string | null) => { const chat = await createChat(projectId); navigate(`/chat/${chat.id}`); };
  return <div className="min-h-0 flex-1 overflow-y-auto">
    <SidebarGroup className="px-2">
      <div className="flex items-center justify-between"><SidebarGroupLabel>Projects</SidebarGroupLabel><Button size="icon-xs" variant="ghost" onClick={() => navigate("/projects")} aria-label="Manage projects"><Plus className="size-3.5" /></Button></div>
      {groups.map(({ project, items }) => <div key={project.id} className="mb-2"><div className="flex items-center gap-2 px-2 py-1 text-xs font-medium text-muted-foreground"><Folder className="size-3.5" /><span className="truncate">{project.name}</span></div><SidebarMenu>{items.map((chat) => <SidebarMenuItem key={chat.id}><SidebarMenuButton isActive={activeId === chat.id} tooltip={chat.title} onClick={() => navigate(`/chat/${chat.id}`)}><MessageSquare className="size-4" /><span className="truncate">{chat.title}</span></SidebarMenuButton></SidebarMenuItem>)}</SidebarMenu></div>)}
      <Button className="mt-1 w-full justify-start" size="sm" variant="ghost" onClick={() => navigate("/projects")}><Plus className="size-4" />New project</Button>
    </SidebarGroup>
    <SidebarGroup className="px-2"><SidebarGroupLabel>Conversations</SidebarGroupLabel><SidebarMenu>{loose.map((chat) => <SidebarMenuItem key={chat.id}><SidebarMenuButton isActive={activeId === chat.id || (location.pathname === "/chat" && !activeId && chat.messages.length > 0)} tooltip={chat.title} onClick={() => navigate(`/chat/${chat.id}`)}><MessageSquare className="size-4" /><span className="truncate">{chat.title}</span></SidebarMenuButton></SidebarMenuItem>)}{loose.length === 0 && <p className="px-2 py-2 text-xs text-muted-foreground">{ready ? "No conversations yet." : "Loading conversations…"}</p>}</SidebarMenu><Button className="mt-2 w-full justify-start" size="sm" variant="ghost" disabled={!ready} onClick={() => { void openChat(null); }}><Plus className="size-4" />New conversation</Button></SidebarGroup>
  </div>;
}
