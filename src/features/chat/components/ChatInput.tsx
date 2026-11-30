import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  useRef,
  useState,
} from "react";
import { ArrowUp, Paperclip, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface ChatInputProps {
  disabled?: boolean;
  onSend: (message: string) => void | Promise<void>;
  onStop?: () => void;
  tokenUsage?: { input: number; output: number; total: number };
  onAttach?: (files: File[]) => void;
  accept?: string;
}

export function ChatInput({
  disabled = false,
  onSend,
  onStop,
  onAttach,
  accept,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canSend = value.trim().length > 0 && !disabled;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = value.trim();
    if (!message || disabled) return;

    setValue("");
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.focus();
      }
    });
    await onSend(message);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      if (canSend) event.currentTarget.form?.requestSubmit();
    }
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const textarea = event.currentTarget;
    setValue(textarea.value);
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
  }

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length > 0) onAttach?.(files);
    event.target.value = "";
  }

  return (
    <div className="w-full px-4 pb-7 pt-3 md:pb-9">
      <form onSubmit={handleSubmit} className="mx-auto w-full max-w-3xl">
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
            placeholder="Message ImRabo..."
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
        <p className="mt-2 text-center text-[11px] text-muted-foreground/75">
          ImRabo can make mistakes. Verify important information.
        </p>
      </form>
    </div>
  );
}
