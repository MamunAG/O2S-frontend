"use client"

import { MoreHorizontal } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export type HrRowAction = {
  label: string
  onSelect: () => void
  destructive?: boolean
  /** A line above this item (before Delete …). */
  separated?: boolean
}

/** A row's `…` menu (R22: in the narrow pinned Actions column). Nothing to offer = no button. */
export function HrRowActions({ actions }: { actions: Array<HrRowAction | false | null | undefined> }) {
  const items = actions.filter((action): action is HrRowAction => Boolean(action))
  if (!items.length) return null
  return (
    <div className="text-right">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
            <MoreHorizontal className="size-3.5" />
            <span className="sr-only">Open actions</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {items.map((action, index) => (
            <span key={action.label}>
              {action.separated && index > 0 ? <DropdownMenuSeparator /> : null}
              <DropdownMenuItem variant={action.destructive ? "destructive" : "default"} onSelect={action.onSelect}>
                {action.label}
              </DropdownMenuItem>
            </span>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
