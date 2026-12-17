"use client"

import type { ComponentProps, ReactNode } from "react"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * The one button of a page header and a page toolbar (new-page skill R35, 2026-12-17): Refresh, New, PO Summary,
 * Export, Report, Rerun, a template / upload menu's trigger ... all look the same; only the text, the icon, the variant
 * (outline by default; `default` for New, `destructive` for a delete) and a colour may differ. Height h-7, rounded-xl,
 * text-xs, a size-3.5 icon; `loading` swaps the icon for a spinner; `iconOnly` makes a square h-7 button (give it an
 * `aria-label`). Never size a header button by hand (`size="sm"`, `h-6`, `h-8` ...): use this.
 */
export const APP_ACTION_BUTTON_CLASS = "h-7 gap-1 rounded-xl px-2.5 text-xs/relaxed [&_svg:not([class*='size-'])]:size-3.5"
export const APP_ACTION_ICON_BUTTON_CLASS = "size-7 rounded-xl px-0 [&_svg:not([class*='size-'])]:size-3.5"

export type AppActionButtonProps = Omit<ComponentProps<typeof Button>, "size"> & {
  /** A lucide icon, e.g. `<Search />`: sized by the button. */
  icon?: ReactNode
  /** Shows a spinner in place of the icon (and keeps the text). */
  loading?: boolean
  /** A square button with only the icon. */
  iconOnly?: boolean
}

export function AppActionButton({
  icon,
  loading = false,
  iconOnly = false,
  variant = "outline",
  type = "button",
  className,
  children,
  ...props
}: AppActionButtonProps) {
  return (
    <Button
      type={type}
      variant={variant}
      className={cn(iconOnly ? APP_ACTION_ICON_BUTTON_CLASS : APP_ACTION_BUTTON_CLASS, className)}
      {...props}
    >
      {loading ? <Loader2 className="size-3.5 animate-spin" /> : icon}
      {children}
    </Button>
  )
}
