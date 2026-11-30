import { useState } from "react"
import {
  Copy,
  Share2,
  RotateCw,
  BookOpen,
  Check,
  CheckCheck,
} from "lucide-react"
import ReactMarkdown from "react-markdown"
import type { Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import type { ChatMessage } from "../types/chat.types"

import { Button } from "@/components/ui/button"
import { ChatVisualization } from "./ChatVisualization"

interface Props {
  message: ChatMessage
  onRetry?: () => void
  onSources?: (message: ChatMessage) => void
}

const markdownComponents: Components = {
  pre({ children }) {
    return <>{children}</>
  },

  code({ className, children, ...props }) {
    const language = /language-([\w-]+)/.exec(className ?? "")?.[1]
    const source = String(children).replace(/\n$/, "")

    if (language === "osm-map") {
      return <ChatVisualization type="osm-map" source={source} />
    }

    if (language === "chart") {
      return <ChatVisualization type="chart" source={source} />
    }

    if (language) {
      return (
        <div className="group/code relative my-4 overflow-hidden rounded-xl border border-border bg-muted/60">
          <div className="flex items-center justify-between border-b border-border bg-muted/80 px-3 py-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              {language}
            </span>

            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(source)}
              className="text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Copy code
            </button>
          </div>

          <pre className="overflow-x-auto p-4 text-[13px] leading-6">
            <code className={className} {...props}>
              {children}
            </code>
          </pre>
        </div>
      )
    }

    return (
      <code
        className="rounded-md border border-border/60 bg-muted px-1.5 py-0.5 text-[0.9em]"
        {...props}
      >
        {children}
      </code>
    )
  },

  a({ href, children, ...props }) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
        {...props}
      >
        {children}
      </a>
    )
  },

  table({ children }) {
    return (
      <div className="my-4 w-full overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-left text-sm">{children}</table>
      </div>
    )
  },

  th({ children }) {
    return (
      <th className="border-b border-border bg-muted/70 px-3 py-2 font-semibold">
        {children}
      </th>
    )
  },

  td({ children }) {
    return (
      <td className="border-b border-border/60 px-3 py-2 align-top">
        {children}
      </td>
    )
  },

  blockquote({ children }) {
    return (
      <blockquote className="my-3 border-l-2 border-primary/50 pl-4 text-muted-foreground">
        {children}
      </blockquote>
    )
  },

  ul({ children }) {
    return <ul className="my-3 list-disc space-y-1 pl-6">{children}</ul>
  },

  ol({ children }) {
    return <ol className="my-3 list-decimal space-y-1 pl-6">{children}</ol>
  },

  h1({ children }) {
    return <h1 className="mt-5 mb-3 text-xl font-semibold">{children}</h1>
  },

  h2({ children }) {
    return <h2 className="mt-5 mb-3 text-lg font-semibold">{children}</h2>
  },

  h3({ children }) {
    return <h3 className="mt-4 mb-2 text-base font-semibold">{children}</h3>
  },

  p({ children }) {
    return <p className="my-2 leading-7">{children}</p>
  },

  hr() {
    return <hr className="my-5 border-border" />
  },
}

export function MessageItem({ message, onRetry, onSources }: Props) {
  const isUser = message.role === "user"

  const [copied, setCopied] = useState(false)
  const [codeCopied, setCodeCopied] = useState(false)

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard access may be unavailable in restricted environments.
    }
  }

  async function shareMessage() {
    try {
      if (navigator.share) {
        await navigator.share({
          title: "ImRabo message",
          text: message.content,
        })
      } else {
        await copyMessage()
      }
    } catch {
      // Ignore a cancelled share operation.
    }
  }

  return (
    <article
      className={`group flex w-full ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      <div
        className={`min-w-0 ${
          isUser
            ? "w-fit max-w-[85%] sm:max-w-[80%]"
            : "w-fit max-w-[95%] sm:max-w-[90%]"
        }`}
      >
        {/* Message container */}
        <div
          className={`overflow-hidden rounded-2xl border px-4 py-3 text-sm leading-6 transition-colors ${
            isUser
              ? "rounded-br-md border-primary/20 bg-primary text-primary-foreground"
              : "rounded-bl-md border-border/80 bg-card shadow-sm"
          }`}
        >
          {isUser ? (
            <div className="break-words whitespace-pre-wrap">
              {message.content}
            </div>
          ) : (
            <div className="prose prose-sm dark:prose-invert prose-pre:overflow-x-auto prose-code:before:content-none prose-code:after:content-none max-w-none break-words">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={markdownComponents}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Assistant message actions */}
        {!isUser && (
          <div className="mt-2 flex flex-wrap items-center gap-1 opacity-70 transition-opacity group-hover:opacity-100">
            <Button
              size="xs"
              variant="ghost"
              onClick={copyMessage}
              aria-label="Copy message"
              className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
            >
              {copied ? (
                <CheckCheck className="size-3.5" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>

            <Button
              size="xs"
              variant="ghost"
              onClick={shareMessage}
              aria-label="Share message"
              className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
            >
              <Share2 className="size-3.5" />
              Share
            </Button>

            {onRetry && (
              <Button
                size="xs"
                variant="ghost"
                onClick={onRetry}
                aria-label="Retry response"
                className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
              >
                <RotateCw className="size-3.5" />
                Retry
              </Button>
            )}

            {onSources && (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => onSources(message)}
                aria-label="View sources"
                className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
              >
                <BookOpen className="size-3.5" />
                Sources
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  )
}
