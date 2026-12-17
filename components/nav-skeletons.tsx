import { Factory as CompanyIcon } from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const ROW_WIDTHS = ["w-3/4", "w-2/3", "w-5/6", "w-1/2", "w-3/5"]

/** The left menu while the user's menus load: the shape of the groups, so the page does not look empty or broken. */
export function SidebarMenuSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div role="status" aria-label="Loading menus" className="space-y-5 px-2 py-1">
      {[4, 3, 5].map((rows, group) => (
        <div key={group} className="space-y-2">
          {!compact ? <Skeleton className="mx-2 h-2.5 w-20 bg-slate-200 dark:bg-white/10" /> : null}
          {Array.from({ length: rows }, (_, row) => (
            <Skeleton
              key={row}
              className={cn(
                "h-8 rounded-lg bg-slate-100 dark:bg-white/[0.06]",
                compact ? "mx-auto w-8" : ROW_WIDTHS[(group + row) % ROW_WIDTHS.length],
              )}
            />
          ))}
        </div>
      ))}
      <span className="sr-only">Loading menus…</span>
    </div>
  )
}

/** The module tabs of the top bar while they load. */
export function ModuleTabsSkeleton() {
  return (
    <div role="status" aria-label="Loading modules" className="flex items-center gap-1">
      {["w-24", "w-28", "w-20"].map((width) => (
        <Skeleton key={width} className={cn("h-7 rounded-full bg-slate-100 dark:bg-white/[0.06]", width)} />
      ))}
    </div>
  )
}

/** The company switcher while the user's companies load (same size, so the top bar does not jump). */
export function CompanySwitcherSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading companies"
      className={cn(
        "flex h-9 w-[15rem] max-w-[min(15rem,calc(100vw-7rem))] items-center gap-2 rounded-full border border-slate-200 bg-white px-3 dark:border-white/10 dark:bg-white/5",
        className,
      )}
    >
      <CompanyIcon className="size-3.5 shrink-0 animate-pulse text-slate-400" />
      <span className="min-w-0 flex-1 space-y-1">
        <Skeleton className="h-2 w-16 bg-slate-100 dark:bg-white/10" />
        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">Loading companies…</span>
      </span>
    </div>
  )
}
