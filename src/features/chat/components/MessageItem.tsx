import { Bot, User } from "lucide-react";
import type { ChatMessage } from "../types/chat.types";

export function MessageItem({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <article className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser && (
        <div className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted">
          <Bot className="size-4" />
        </div>
      )}
      <div
        className={`max-w-[min(75ch,85%)] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
          isUser ? "bg-primary text-primary-foreground" : "border bg-card"
        }`}
      >
        {message.content}
      </div>
      {isUser && (
        <div className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted">
          <User className="size-4" />
        </div>
      )}
    </article>
  );
}
