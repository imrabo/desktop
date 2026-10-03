import { Link } from "react-router-dom";
import { Bot, ChevronDown, Settings2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MessageList } from "./MessageList";
import { ChatInput } from "./ChatInput";
import { useChat } from "../hooks/useChat";
import { useProviders } from "@/features/providers/hooks/useProviders";

export function ChatWindow() {
  const { messages, isSending, error, send, stop, clear } = useChat();
  const { activeProvider } = useProviders();

  return (
    <section className="flex h-full min-h-0 flex-col bg-background">
      <header className="flex h-14 shrink-0 items-center justify-between border-b px-4">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg border bg-muted">
            <Bot className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">ImRabo</div>
            <div className="truncate text-xs text-muted-foreground">
              {activeProvider?.model || "No model selected"}
            </div>
          </div>
          <ChevronDown className="ml-1 size-4 text-muted-foreground" />
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <Button variant="ghost" size="icon" onClick={clear} aria-label="Clear chat">
              <Trash2 className="size-4" />
            </Button>
          )}
          <Button  variant="ghost" size="icon" aria-label="Provider settings">
            <Link to="/providers">
              <Settings2 className="size-4" />
            </Link>
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <MessageList messages={messages} />
        {isSending && (
          <div className="mx-auto w-full max-w-3xl px-4 pb-4 text-xs text-muted-foreground">
            Generating…
          </div>
        )}
      </div>

      {error && (
        <div className="mx-auto w-full max-w-3xl px-4 pb-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {!activeProvider?.configured && (
        <div className="mx-auto w-full max-w-3xl px-4 pb-3 text-xs text-muted-foreground">
          Configure a provider and model in <Link className="underline" to="/providers">Providers</Link> before sending.
        </div>
      )}

      <ChatInput disabled={isSending || !activeProvider?.configured} onSend={send} onStop={stop} />
    </section>
  );
}
