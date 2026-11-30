import { useState } from "react";
import { FolderKanban, Plus, MessageSquare } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useConversationState } from "@/features/chat/hooks/useConversationState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
export default function ProjectsPage() {
  const { projects, conversations, createProject, createChat, ready } = useConversationState();
  const [name, setName] = useState("");
  const navigate = useNavigate();
  return <main className="h-full min-h-0 overflow-y-auto px-6 py-8"><div className="mx-auto w-full max-w-4xl space-y-6"><div><h1 className="text-2xl font-semibold tracking-tight">Projects</h1><p className="mt-1 text-sm text-muted-foreground">Organize conversations into separate workspaces.</p></div>
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void createProject(name); setName(""); }}><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Project name" aria-label="Project name" /><Button type="submit" disabled={!ready || !name.trim()}><Plus className="size-4" />Create project</Button></form>
    {!ready ? <p className="py-8 text-center text-sm text-muted-foreground">Loading projects…</p> : projects.length === 0 ? <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed text-center"><FolderKanban className="mb-3 size-8 text-muted-foreground" /><p className="text-sm text-muted-foreground">No projects yet. Create one to group related conversations.</p></div> : <div className="grid gap-4 sm:grid-cols-2">{projects.map((project) => { const items = conversations.filter((chat) => chat.projectId === project.id); return <Card key={project.id}><CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><FolderKanban className="size-4" />{project.name}</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-xs text-muted-foreground">{items.length} conversation{items.length === 1 ? "" : "s"}</p><div className="space-y-1">{items.slice(0, 5).map((chat) => <button key={chat.id} className="flex w-full items-center gap-2 truncate rounded-lg px-2 py-2 text-left text-sm hover:bg-muted" onClick={() => navigate(`/chat/${chat.id}`)}><MessageSquare className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">{chat.title}</span></button>)}</div><Button size="sm" variant="outline" onClick={() => { void createChat(project.id).then((chat) => navigate(`/chat/${chat.id}`)); }}>New conversation</Button></CardContent></Card>; })}</div>}
  </div></main>;
}
