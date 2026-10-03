import type { ChatMessage } from "../types/chat.types";
import { MessageItem } from "./MessageItem";

export function MessageList({ messages }: { messages: ChatMessage[] }) {
  if (messages.length === 0) {
    return (
      <div className="flex h-full items-center justify-center px-6">
        <div className="max-w-lg text-center">
          <h1 className="text-3xl font-semibold not-italic">What can I help you with?</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Connect LM Studio, OpenAI, or another OpenAI-compatible endpoint in Providers, then start a conversation.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
      {messages.map((message) => (
        <MessageItem key={message.id} message={message} />
      ))}
    </div>
  );
}
