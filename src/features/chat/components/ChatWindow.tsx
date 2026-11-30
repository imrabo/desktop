import { Link } from "react-router-dom";
import { MessageList } from "./MessageList";
import { ChatInput } from "./ChatInput";
import { useChat } from "../hooks/useChat";
import { useProviders } from "@/features/providers/hooks/useProviders";

export function ChatWindow() {
  const { messages, isSending, error, send, stop } = useChat();
  const { activeProvider } = useProviders();

  return (
    <section className="imrabo-chat-surface relative flex h-full min-h-0 flex-col overflow-hidden bg-background">
      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto">
        <MessageList messages={messages} />
        {isSending && (
          <div className="mx-auto w-full max-w-3xl px-4 pb-4 text-xs text-muted-foreground">
            Generating…
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="relative z-10 mx-auto w-full max-w-3xl px-4 pb-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {!activeProvider?.configured && (
        <div className="relative z-10 mx-auto w-full max-w-3xl px-4 pb-3 text-center text-xs text-muted-foreground">
          Configure a provider and model in{" "}
          <Link className="font-medium text-primary underline underline-offset-4" to="/settings">
            Settings
          </Link>{" "}
          before sending a message.
        </div>
      )}

      <div className="relative z-10 shrink-0">
        <ChatInput disabled={isSending || !activeProvider?.configured} onSend={send} onStop={stop} />
      </div>
    </section>
  );
}
