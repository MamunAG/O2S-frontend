"use client"

import { Check, ChevronDown, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export type AppSplitAddOption<T extends string> = { value: T; label: string }

type AppSplitAddButtonProps<T extends string> = {
  /** What can be created, in menu order. */
  options: AppSplitAddOption<T>[]
  /** The option the main button creates (e.g. the one picked last). */
  value: T
  /** Creates one of `value`: from the main button, or from the menu after picking another option. */
  onCreate: (value: T) => void
  /** The main button's text for an option; "New <label>" by default. */
  formatLabel?: (option: AppSplitAddOption<T>) => string
  /** The menu's heading. */
  menuLabel?: string
  disabled?: boolean
}

/**
 * The page header's New button when a page creates several kinds of record: the button creates the selected kind, the
 * arrow beside it lists every kind, and picking one creates it at once. The same size and look as AppAddNewButton.
 */
export function AppSplitAddButton<T extends string>({
  options,
  value,
  onCreate,
  formatLabel = (option) => `New ${option.label}`,
  menuLabel = "Create",
  disabled = false,
}: AppSplitAddButtonProps<T>) {
  const selected = options.find((option) => option.value === value) ?? options[0]
  if (!selected) return null

  return (
    <div className="inline-flex items-stretch">
      <Button
        type="button"
        size="sm"
        disabled={disabled}
        onClick={() => onCreate(selected.value)}
        className="h-7 rounded-l-xl rounded-r-none"
      >
        <Plus className="size-3.5" />
        {formatLabel(selected)}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            size="sm"
            disabled={disabled}
            aria-label="Choose what to create"
            className="h-7 rounded-l-none rounded-r-xl border-l border-white/25 px-1.5 dark:border-slate-900/20"
          >
            <ChevronDown className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="text-[11px] text-slate-500 dark:text-slate-400">{menuLabel}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {options.map((option) => (
            <DropdownMenuItem key={option.value} onSelect={() => onCreate(option.value)} className="text-xs">
              <Check className={option.value === selected.value ? "size-3.5" : "size-3.5 opacity-0"} />
              {formatLabel(option)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
