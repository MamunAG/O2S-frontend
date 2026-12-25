"use client"

import type { ComponentProps } from "react"
import { Settings2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * Where a dialog's Configuration popover sits (new-page skill R29, 2026-12-17):
 * - `footer`: the footer's left side, styled as Cancel, opening upward. Hidden on mobile (below sm).
 * - `header`: an icon next to the dialog's title, opening downward. Mobile only (hidden from sm up).
 * A dialog renders both: the same popover with `placement="header"` beside its title.
 */
export type AppConfigurationPlacement = "footer" | "header"

const FOOTER_TRIGGER_CLASS = "hidden h-9 min-w-24 rounded-xl px-4 text-sm sm:inline-flex sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"
const HEADER_TRIGGER_CLASS = "size-7 rounded-lg text-slate-600 sm:hidden dark:text-slate-300"

/** The popover's trigger for a placement; pass it as `PopoverTrigger asChild`'s child. */
export function AppConfigurationTrigger({
  placement,
  className,
  ...props
}: { placement: AppConfigurationPlacement } & Omit<ComponentProps<typeof Button>, "children" | "variant" | "size">) {
  if (placement === "header") {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Configuration"
        title="Configuration"
        className={cn(HEADER_TRIGGER_CLASS, className)}
        {...props}
      >
        <Settings2 className="size-4" />
      </Button>
    )
  }

  return (
    <Button type="button" variant="outline" className={cn(FOOTER_TRIGGER_CLASS, className)} {...props}>
      <Settings2 className="size-4 sm:size-3.5" /> Configuration
    </Button>
  )
}

/** Where the popover opens for a placement: upward from the footer, downward from the header. */
export function appConfigurationPopoverSide(placement: AppConfigurationPlacement) {
  return placement === "header" ? ("bottom" as const) : ("top" as const)
}
