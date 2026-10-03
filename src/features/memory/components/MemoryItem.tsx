import type {  MemoryDocument } from "../types/memory.types";
import ReactMarkdown from "react-markdown"

export function MemoryItem({ memory }: { memory: MemoryDocument }) {
  return (
    <article>
      <strong>{memory.path}</strong>
      <strong>{memory.title}</strong>
      <ReactMarkdown>
       
{memory.content}
      </ReactMarkdown>
    </article>
  
  );
}
