import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  useRef,
  useState,
} from "react";
import {
  ArrowUp,
  Paperclip,
  Square,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface ChatInputProps {
  disabled?: boolean;
  onSend: (message: string) => void | Promise<void>;
  onStop?: () => void;

  tokenUsage?: {
    input: number;
    output: number;
    total: number;
  };

  onAttach?: (files: File[]) => void;
  accept?: string;
}

export function ChatInput({
  disabled = false,
  onSend,
  onStop,
  tokenUsage,
  onAttach,
  accept,
}: ChatInputProps) {
  const [value, setValue] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canSend = value.trim().length > 0 && !disabled;

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const message = value.trim();

    if (!message || disabled) {
      return;
    }

    setValue("");

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.focus();
      }
    });

    await onSend(message);
  }

  function handleKeyDown(
    event: KeyboardEvent<HTMLTextAreaElement>,
  ) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();

      if (canSend) {
        event.currentTarget.form?.requestSubmit();
      }
    }
  }

  function handleChange(
    event: ChangeEvent<HTMLTextAreaElement>,
  ) {
    const textarea = event.currentTarget;

    setValue(textarea.value);

    textarea.style.height = "auto";

    textarea.style.height = `${Math.min(
      textarea.scrollHeight,
      200,
    )}px`;
  }

  function handleAttachmentClick() {
    fileInputRef.current?.click();
  }

  function handleFiles(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const files = Array.from(event.target.files ?? []);

    if (files.length > 0) {
      onAttach?.(files);
    }

    event.target.value = "";
  }

  function formatTokens(value: number) {
    if (value >= 1_000_000) {
      return `${(value / 1_000_000).toFixed(1)}M`;
    }

    if (value >= 1_000) {
      return `${(value / 1_000).toFixed(1)}k`;
    }

    return value.toString();
  }

  return (
    <div className="w-full px-4 pb-4">
      <form
        onSubmit={handleSubmit}
        className="mx-auto w-full max-w-3xl"
      >
        <div
          className={[
            "flex items-end gap-2",
            "rounded-2xl border bg-background",
            "px-2 py-2 shadow-sm",
            "transition-colors",
            "focus-within:border-ring",
            "focus-within:ring-1",
            "focus-within:ring-ring",
          ].join(" ")}
        >
          {/* Attachment */}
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
            className="mb-0.5 size-9 shrink-0 rounded-full"
            onClick={handleAttachmentClick}
            disabled={disabled}
            aria-label="Attach files"
          >
            <Paperclip className="size-4" />
          </Button>

          {/* Message + token usage */}
          <div className="min-w-0 flex-1">
            <Textarea
              ref={textareaRef}
              value={value}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder="Message ImRabo..."
              disabled={disabled}
              rows={1}
              className={[
                "min-h-9 max-h-[200px]",
                "resize-none overflow-y-auto",
                "border-0 bg-transparent",
                "px-1 py-2",
                "shadow-none",
                "focus-visible:ring-0",
              ].join(" ")}
            />

            {tokenUsage && (
              <div className="px-1 pb-0.5 text-[11px] text-muted-foreground">
                {formatTokens(tokenUsage.total)} tokens
              </div>
            )}
          </div>

          {/* Send / Stop */}
          {disabled ? (
            <Button
              type="button"
              size="icon"
              variant="secondary"
              onClick={onStop}
              disabled={!onStop}
              aria-label="Stop generation"
              className="mb-0.5 size-9 shrink-0 rounded-full"
            >
              <Square className="size-3.5 fill-current" />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              disabled={!canSend}
              aria-label="Send message"
              className="mb-0.5 size-9 shrink-0 rounded-full"
            >
              <ArrowUp className="size-4" />
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}