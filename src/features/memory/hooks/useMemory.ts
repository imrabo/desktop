import { useQuery } from "@tanstack/react-query"

import { memoryService } from "../services/memoryService"
import type { MemoryDocument } from "../types"

export const memoryQueryKeys = {
  all: ["memories"] as const,
  list: () => [...memoryQueryKeys.all, "list"] as const,
}

export function useMemory() {
  const query = useQuery<MemoryDocument[], Error>({
    queryKey: memoryQueryKeys.list(),
    queryFn: () => memoryService.list(),
  })

  return {
    memories: query.data ?? [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    reload: query.refetch,
  }
}
