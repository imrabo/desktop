import { type FormEvent, useState } from "react";

export function MemoryForm({
  onCreate,
}: {
  onCreate: (content: string) => void;
}) {
  const [content, setContent] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!content.trim()) return;

    onCreate(content.trim());
    setContent("");
  }

  return (
    <form onSubmit={submit} style={{ display: "flex", gap: 8 }}>
      <input
        value={content}
        onChange={(event) => setContent(event.target.value)}
        placeholder="Remember something..."
      />
      <button type="submit">Save</button>
    </form>
  );
}
