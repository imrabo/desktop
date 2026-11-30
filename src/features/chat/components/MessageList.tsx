import { Sparkles } from "lucide-react"
import type { ChatMessage } from "../types/chat.types"
import { MessageItem } from "./MessageItem"

export function MessageList({
  messages,
  onRetry,
  onSources,
}: {
  messages: ChatMessage[]
  onRetry?: () => void
  onSources?: (message: ChatMessage) => void
}) {
  if (messages.length === 0) {
    return (
      <div className="flex min-h-full items-center justify-center px-6 py-12">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mx-auto mb-7 flex size-[66px] items-center justify-center rounded-[22px] bg-primary/10 text-primary shadow-[0_0_42px_rgba(0,102,255,0.18)] ring-1 ring-primary/15">
            <Sparkles className="size-9 fill-primary/15 stroke-[1.8]" />
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
            Welcome to ImRabo
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-muted-foreground md:text-base md:leading-7">
            Your local-first AI workspace for chat, memory, connectors,
            sub-agents, and projects.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-8 pb-6">
      {messages.map((message, index) => (
        <div key={message.id} className="w-full space-y-2">
          <MessageItem
            message={message}
            onRetry={
              message.role === "assistant" && index === messages.length - 1
                ? onRetry
                : undefined
            }
            onSources={onSources}
          />

          {message.role === "assistant" && message.metrics?.completionTokens ? (
            <div className="px-3 text-[11px] text-muted-foreground">
              {message.metrics.estimated ? "≈ " : ""}
              {message.metrics.promptTokens ?? "—"} input ·{" "}
              {message.metrics.completionTokens} output ·{" "}
              {(message.metrics.promptTokens ?? 0) +
                message.metrics.completionTokens}{" "}
              total tokens · {message.metrics.tokensPerSecond ?? "—"} tok/s ·{" "}
              {((message.metrics.durationMs ?? 0) / 1000).toFixed(1)}s
            </div>
          ) : null}
        </div>
      ))}
    </div>
  )
}
