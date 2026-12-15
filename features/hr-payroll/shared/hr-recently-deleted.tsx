"use client"

import { Trash2, Undo2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

/** R8: the amber "recently deleted" banner after a soft delete, with Restore and Delete permanently. */
export function HrRecentlyDeleted({
  title,
  label,
  onRestore,
  onDeletePermanently,
}: {
  title: string
  label: string
  onRestore: () => void
  onDeletePermanently?: () => void
}) {
  return (
    <Card className="border-amber-200 bg-amber-50/80 py-0 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
      <CardContent className="px-3 py-2 sm:px-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">{title}</p>
            <p className="text-xs text-amber-900/80 dark:text-amber-100/85">
              {label} মুছে ফেলা হয়েছে, এখনো ফিরিয়ে আনা যায়।
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl border-amber-300 bg-white/70 text-amber-950 hover:bg-white dark:border-amber-400/40 dark:bg-transparent dark:text-amber-50"
              onClick={onRestore}
            >
              <Undo2 className="size-3.5" />
              Restore
            </Button>
            {onDeletePermanently ? (
              <Button type="button" variant="destructive" size="sm" className="rounded-xl" onClick={onDeletePermanently}>
                <Trash2 className="size-3.5" />
                Delete permanently
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
