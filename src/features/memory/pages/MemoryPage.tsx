
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { MemoryForm } from "../components/MemoryForm"
import { MemoryList } from "../components/MemoryList"
import {
  memoryQueryKeys,
  useMemory,
} from "../hooks/useMemory"
import { memoryService } from "../services/memoryService"

export default function MemoryPage() {
  const queryClient = useQueryClient()

  const {
    memories,
    isLoading,
    isFetching,
    error,
  } = useMemory()

  const createMemory = useMutation({
    mutationFn: (content: string) =>
      memoryService.create("Memory", content),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: memoryQueryKeys.all,
      })
    },
  })

  async function handleCreate(content: string) {
    const trimmedContent = content.trim()

    if (!trimmedContent || createMemory.isPending) {
      return
    }

    await createMemory.mutateAsync(trimmedContent)
  }

  return (
    <main style={{ padding: 24 }}>
      <h1>Memory</h1>

      <p>
        Local memory storage for the agent.
      </p>

      <MemoryForm
        onCreate={handleCreate}
        // disabled={createMemory.isPending}
      />

      <hr style={{ margin: "24px 0" }} />

      {isLoading && <p>Loading...</p>}

      {error && (
        <p role="alert">
          Failed to load memories: {error.message}
        </p>
      )}

      {!isLoading && !error && (
        <>
          {isFetching && <p>Refreshing...</p>}

          <MemoryList memories={memories} />
        </>
      )}

      {createMemory.error && (
        <p role="alert">
          Failed to create memory:{" "}
          {createMemory.error instanceof Error
            ? createMemory.error.message
            : "Unknown error"}
        </p>
      )}
    </main>
  )
}
