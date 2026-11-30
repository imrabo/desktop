import { useState } from "react";
import { Bot, User, Copy, Share2, RotateCw, BookOpen, Check } from "lucide-react";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import type { ChatMessage } from "../types/chat.types";
import { Button } from "@/components/ui/button";
import { ChatVisualization } from "./ChatVisualization";

interface Props { message: ChatMessage; onRetry?: () => void; onSources?: (message: ChatMessage) => void; }
const markdownComponents: Components = {
  pre({ children }) { return <>{children}</>; },
  code({ className, children, ...props }) {
    const language = /language-([\w-]+)/.exec(className ?? "")?.[1];
    const source = String(children).replace(/\n$/, "");
    if (language === "osm-map") return <ChatVisualization type="osm-map" source={source} />;
    if (language === "chart") return <ChatVisualization type="chart" source={source} />;
    if (language) return <pre className="my-3 overflow-x-auto rounded-xl bg-muted p-3"><code className={className} {...props}>{children}</code></pre>;
    return <code className="rounded bg-muted px-1 py-0.5" {...props}>{children}</code>;
  },
};
export function MessageItem({ message, onRetry, onSources }: Props) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);
  async function copyMessage() {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }
  async function shareMessage() {
    if (navigator.share) await navigator.share({ title: "Imrabo response", text: message.content });
    else await copyMessage();
  }
  return <article className={`group flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
    {!isUser && <div className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted"><Bot className="size-4" /></div>}
    <div className="max-w-[min(75ch,85%)] min-w-0">
      <div className={`rounded-2xl px-4 py-3 text-sm leading-6 ${isUser ? "whitespace-pre-wrap bg-primary text-primary-foreground" : "border bg-card"}`}>
        {isUser ? message.content : <div className="prose prose-sm max-w-none break-words dark:prose-invert prose-pre:overflow-x-auto prose-pre:rounded-xl prose-code:before:content-none prose-code:after:content-none"><ReactMarkdown components={markdownComponents}>{message.content}</ReactMarkdown></div>}
      </div>
      {!isUser && <div className="mt-1 flex flex-wrap items-center gap-1 opacity-70 transition-opacity group-hover:opacity-100">
        <Button size="xs" variant="ghost" onClick={copyMessage} aria-label="Copy message">{copied ? <Check /> : <Copy />}{copied ? "Copied" : "Copy"}</Button>
        <Button size="xs" variant="ghost" onClick={shareMessage} aria-label="Share message"><Share2 />Share</Button>
        <Button size="xs" variant="ghost" onClick={onRetry} aria-label="Retry response"><RotateCw />Retry</Button>
        <Button size="xs" variant="ghost" onClick={() => onSources?.(message)} aria-label="View sources"><BookOpen />Sources</Button>
      </div>}
    </div>
    {isUser && <div className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted"><User className="size-4" /></div>}
  </article>;
}
