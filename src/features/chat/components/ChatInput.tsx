import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { ArrowUp, Paperclip, Square, Puzzle, Zap } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

export interface ChatSuggestion {
  id: string
  name: string
  description?: string
  icon?: React.ReactNode
}

interface ChatInputProps {
  disabled?: boolean
  onSend: (message: string) => void | Promise<void>
  onStop?: () => void
  tokenUsage?: { input: number; output: number; total: number }
  onAttach?: (files: File[]) => void
  accept?: string

  connectors?: ChatSuggestion[]
  skills?: ChatSuggestion[]

  onConnectorSelect?: (connector: ChatSuggestion) => void
  onSkillSelect?: (skill: ChatSuggestion) => void
}

type SuggestionType = "connector" | "skill"

interface ActiveSuggestion {
  type: SuggestionType
  query: string
  start: number
  end: number
}

export function ChatInput({
  disabled = false,
  onSend,
  onStop,
  onAttach,
  accept,
  connectors = [],
  skills = [],
  onConnectorSelect,
  onSkillSelect,
}: ChatInputProps) {
  const [value, setValue] = useState("")
  const [activeSuggestion, setActiveSuggestion] =
    useState<ActiveSuggestion | null>(null)
  const [selectedIndex, setSelectedIndex] = useState(0)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const canSend = value.trim().length > 0 && !disabled

  const suggestions = useMemo(() => {
    if (!activeSuggestion) return []

    const source = activeSuggestion.type === "connector" ? connectors : skills

    const query = activeSuggestion.query.toLowerCase()

    return source.filter((item) => {
      return (
        item.name.toLowerCase().includes(query) ||
        item.description?.toLowerCase().includes(query)
      )
    })
  }, [activeSuggestion, connectors, skills])

  useEffect(() => {
    setSelectedIndex(0)
  }, [activeSuggestion?.query, activeSuggestion?.type])

  function resizeTextarea() {
    const textarea = textareaRef.current
    if (!textarea) return

    textarea.style.height = "auto"
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`
  }

  function detectSuggestion(
    text: string,
    cursorPosition: number
  ): ActiveSuggestion | null {
    const beforeCursor = text.slice(0, cursorPosition)

    // Find the latest @ or / trigger before the cursor.
    const match = beforeCursor.match(/(^|\s)([@/])([^\s@/]*)$/)

    if (!match) return null

    const trigger = match[2]
    const query = match[3]
    const triggerStart = cursorPosition - query.length - 1

    return {
      type: trigger === "@" ? "connector" : "skill",
      query,
      start: triggerStart,
      end: cursorPosition,
    }
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const textarea = event.currentTarget
    const nextValue = textarea.value

    setValue(nextValue)
    resizeTextarea()

    const suggestion = detectSuggestion(nextValue, textarea.selectionStart)

    setActiveSuggestion(suggestion)
  }

  function selectSuggestion(item: ChatSuggestion) {
    if (!activeSuggestion) return

    const { start, end, type } = activeSuggestion
    const trigger = type === "connector" ? "@" : "/"
    const token = `${trigger}${item.name}`

    const nextValue = value.slice(0, start) + token + " " + value.slice(end)

    setValue(nextValue)
    setActiveSuggestion(null)
    setSelectedIndex(0)

    if (type === "connector") {
      onConnectorSelect?.(item)
    } else {
      onSkillSelect?.(item)
    }

    requestAnimationFrame(() => {
      const textarea = textareaRef.current
      if (!textarea) return

      const cursorPosition = start + token.length + 1
      textarea.focus()
      textarea.setSelectionRange(cursorPosition, cursorPosition)
      resizeTextarea()
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const message = value.trim()
    if (!message || disabled) return

    setValue("")
    setActiveSuggestion(null)

    requestAnimationFrame(() => {
      const textarea = textareaRef.current
      if (!textarea) return

      textarea.style.height = "auto"
      textarea.focus()
    })

    await onSend(message)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (activeSuggestion && suggestions.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault()
        setSelectedIndex((current) =>
          current >= suggestions.length - 1 ? 0 : current + 1
        )
        return
      }

      if (event.key === "ArrowUp") {
        event.preventDefault()
        setSelectedIndex((current) =>
          current <= 0 ? suggestions.length - 1 : current - 1
        )
        return
      }

      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault()
        selectSuggestion(suggestions[selectedIndex])
        return
      }
    }

    if (event.key === "Escape" && activeSuggestion) {
      event.preventDefault()
      setActiveSuggestion(null)
      return
    }

    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()

      if (canSend && !activeSuggestion) {
        event.currentTarget.form?.requestSubmit()
      }
    }
  }

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])

    if (files.length > 0) {
      onAttach?.(files)
    }

    event.target.value = ""
  }

  return (
    <div className="w-full px-4 pt-3 pb-7 md:pb-9">
      <form onSubmit={handleSubmit} className="mx-auto w-full max-w-3xl">
        <div className="relative">
          {activeSuggestion && suggestions.length > 0 && (
            <div className="absolute bottom-full left-0 z-50 mb-3 w-full overflow-hidden rounded-xl border border-border bg-popover shadow-xl">
              <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
                {activeSuggestion.type === "connector" ? (
                  <Puzzle className="size-4 text-muted-foreground" />
                ) : (
                  <Zap className="size-4 text-muted-foreground" />
                )}

                <span className="text-xs font-medium text-muted-foreground">
                  {activeSuggestion.type === "connector"
                    ? "Connectors"
                    : "Skills"}
                </span>

                <span className="ml-auto text-xs text-muted-foreground">
                  ↑ ↓ Navigate · Enter Select · Esc Close
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto p-1.5">
                {suggestions.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectSuggestion(item)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                      selectedIndex === index
                        ? "bg-accent text-accent-foreground"
                        : "hover:bg-accent/50"
                    }`}
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
                      {item.icon ??
                        (activeSuggestion.type === "connector" ? (
                          <Puzzle className="size-4" />
                        ) : (
                          <Zap className="size-4" />
                        ))}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {item.name}
                      </p>

                      {item.description && (
                        <p className="truncate text-xs text-muted-foreground">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <span className="text-xs text-muted-foreground">
                      {activeSuggestion.type === "connector" ? "@" : "/"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeSuggestion && suggestions.length === 0 && (
            <div className="absolute bottom-full left-0 z-50 mb-3 w-full rounded-xl border border-border bg-popover px-4 py-4 shadow-xl">
              <p className="text-sm font-medium">No results found</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try another {activeSuggestion.type} name.
              </p>
            </div>
          )}

          <div className="flex items-end gap-2 rounded-2xl border border-border/90 bg-card/85 px-2.5 py-2 shadow-[0_12px_36px_rgba(35,80,150,0.10)] backdrop-blur-xl transition-all focus-within:border-primary/45 focus-within:ring-2 focus-within:ring-primary/10 dark:shadow-[0_12px_40px_rgba(0,0,0,0.25)]">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={accept}
              onChange={handleFiles}
              className="hidden"
            />

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="mb-0.5 size-10 shrink-0 rounded-xl text-muted-foreground hover:text-foreground"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
              aria-label="Attach files"
            >
              <Paperclip className="size-[19px]" />
            </Button>

            <div className="mb-1 h-7 w-px shrink-0 bg-border/90" />

            <Textarea
              ref={textareaRef}
              value={value}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder="Message ImRabo... Use @ for connectors or / for skills"
              disabled={disabled}
              rows={1}
              className="max-h-[200px] min-h-10 flex-1 resize-none overflow-y-auto rounded-none border-0 bg-transparent px-1 py-2.5 text-sm shadow-none placeholder:text-muted-foreground/90 focus-visible:border-0 focus-visible:ring-0"
            />

            {disabled ? (
              <Button
                type="button"
                size="icon"
                variant="secondary"
                onClick={onStop}
                disabled={!onStop}
                aria-label="Stop generation"
                className="mb-0.5 size-10 shrink-0 rounded-xl"
              >
                <Square className="size-3.5 fill-current" />
              </Button>
            ) : (
              <Button
                type="submit"
                size="icon"
                disabled={!canSend}
                aria-label="Send message"
                className="mb-0.5 size-10 shrink-0 rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/25 hover:bg-primary/90"
              >
                <ArrowUp className="size-5" />
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
