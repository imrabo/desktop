import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MessageList } from "./MessageList";
import { ChatInput } from "./ChatInput";
import { useChat } from "../hooks/useChat";
import { useProviders } from "@/features/providers/hooks/useProviders";
import { useConversationState } from "../hooks/useConversationState";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ChatMessage } from "../types/chat.types";
import { ExternalLink } from "lucide-react";
function getSources(message: ChatMessage) {
  const sources = [...(message.sources ?? [])];
  const links = [...message.content.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)];
  for (const match of links) sources.push({ title: match[1], url: match[2] });
  return sources.filter((source, index, all) => all.findIndex((item) => item.url === source.url) === index);
}
export function ChatWindow() {
  const { conversationId } = useParams();
  const { messages, isSending, error, send, stop, retry, ready } = useChat(conversationId);
  const { activeProvider } = useProviders();
  const { conversations, projects, assignConversation } = useConversationState();
  const [sourceMessage, setSourceMessage] = useState<ChatMessage | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const shouldStickToBottom = useRef(true);
  const activeConversation = useMemo(() => conversations.find((item) => item.id === conversationId) ?? conversations.find((item) => item.messages.length > 0), [conversations, conversationId]);
  const sources = sourceMessage ? getSources(sourceMessage) : [];

  useEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport || !shouldStickToBottom.current) return;
    bottomRef.current?.scrollIntoView({ block: "end", behavior: "auto" });
  }, [messages]);

  const handleScroll = () => {
    const viewport = scrollRef.current;
    if (!viewport) return;
    shouldStickToBottom.current = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 100;
  };

  return (
    <section className="imrabo-chat-surface relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <div className="mx-auto flex w-full max-w-3xl shrink-0 items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-medium">{activeConversation?.title ?? "New conversation"}</h2>
          <p className="text-[11px] text-muted-foreground">{activeProvider?.model ?? "No model selected"}</p>
        </div>
        {activeConversation && (
          <Select value={activeConversation.projectId ?? "none"} onValueChange={(value) => assignConversation(activeConversation.id, value === "none" ? null : value)}>
            <SelectTrigger className="h-8 w-[170px]"><SelectValue placeholder="Add to project" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No project</SelectItem>
              {projects.map((project) => <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      <div ref={scrollRef} onScroll={handleScroll} className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <MessageList messages={messages} onRetry={retry} onSources={setSourceMessage} />
        {isSending && <div className="mx-auto w-full max-w-3xl px-4 pb-4 text-xs text-muted-foreground">Generating…</div>}
        <div ref={bottomRef} className="h-px w-full" />
      </div>

      {error && <div role="alert" className="relative z-10 mx-auto w-full max-w-3xl shrink-0 px-4 pb-2 text-sm text-destructive">{error}</div>}
      {!activeProvider?.configured && <div className="relative z-10 mx-auto w-full max-w-3xl shrink-0 px-4 pb-2 text-center text-xs text-muted-foreground">Configure a provider and model in <Link className="font-medium text-primary underline underline-offset-4" to="/settings">Settings</Link> before sending a message.</div>}
      <div className="sticky bottom-0 z-20 w-full shrink-0 border-t border-border/40 bg-background/85 backdrop-blur-xl">
        <ChatInput disabled={!ready || isSending || !activeProvider?.configured} onSend={send} onStop={stop} />
      </div>

      <Dialog open={!!sourceMessage} onOpenChange={(open) => { if (!open) setSourceMessage(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Sources</DialogTitle><DialogDescription>Links included in this response.</DialogDescription></DialogHeader>
          {sources.length ? <div className="max-h-72 space-y-2 overflow-y-auto">{sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted"><ExternalLink className="size-4 shrink-0" /><span className="truncate">{source.title}</span></a>)}</div> : <p className="text-sm text-muted-foreground">This response did not include source links or source metadata.</p>}
        </DialogContent>
      </Dialog>
    </section>
  );
}
