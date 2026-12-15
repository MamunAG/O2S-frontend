"use client"

import type { ReactNode } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"

export function HrWorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      <ScrollArea
        className="h-full w-full max-w-full min-w-0"
        viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
      >
        <div className="w-full max-w-full min-w-0 space-y-4 p-2 sm:p-3 lg:p-4">{children}</div>
      </ScrollArea>
    </div>
  )
}
