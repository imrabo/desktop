import type { ReactNode } from "react"

interface CommonGridProps<T> {
  items: T[]
  renderItem: (item: T) => ReactNode
  getKey: (item: T) => string | number

  loading?: boolean
  loadingCount?: number

  emptyIcon?: ReactNode
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode

  columns?: {
    default?: 1 | 2 | 3 | 4
    sm?: 1 | 2 | 3 | 4
    md?: 1 | 2 | 3 | 4
    lg?: 1 | 2 | 3 | 4
    xl?: 1 | 2 | 3 | 4
  }

  gap?: 3 | 4 | 5 | 6 | 8
  className?: string
  skeletonClassName?: string
}

const columnClasses = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
} as const

const gapClasses = {
  3: "gap-3",
  4: "gap-4",
  5: "gap-5",
  6: "gap-6",
  8: "gap-8",
} as const

export function CommonGrid<T>({
  items,
  renderItem,
  getKey,
  loading = false,
  loadingCount = 6,
  emptyIcon,
  emptyTitle = "No items found",
  emptyDescription = "There are no items to display.",
  emptyAction,
  columns = {
    default: 1,
    sm: 2,
    lg: 3,
  },
  gap = 4,
  className = "",
  skeletonClassName = "h-72",
}: CommonGridProps<T>) {
  const gridColumns = [
    columns.default && columnClasses[columns.default],
    columns.sm && `sm:${columnClasses[columns.sm]}`,
    columns.md && `md:${columnClasses[columns.md]}`,
    columns.lg && `lg:${columnClasses[columns.lg]}`,
    columns.xl && `xl:${columnClasses[columns.xl]}`,
  ]
    .filter(Boolean)
    .join(" ")

  const gridClassName = ["grid", gridColumns, gapClasses[gap], className]
    .filter(Boolean)
    .join(" ")

  if (loading) {
    return (
      <div className={gridClassName}>
        {Array.from({ length: loadingCount }).map((_, index) => (
          <div
            key={index}
            className={`animate-pulse rounded-xl border border-border bg-muted/40 ${skeletonClassName}`}
          />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border px-6 py-12 text-center">
        {emptyIcon && (
          <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            {emptyIcon}
          </div>
        )}

        <h3 className="font-semibold">{emptyTitle}</h3>

        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          {emptyDescription}
        </p>

        {emptyAction && <div className="mt-5">{emptyAction}</div>}
      </div>
    )
  }

  return (
    <div className={gridClassName}>
      {items.map((item) => (
        <div key={getKey(item)} className="min-w-0">
          {renderItem(item)}
        </div>
      ))}
    </div>
  )
}
