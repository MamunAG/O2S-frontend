"use client"

import { Factory as CompanyIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

import type { MenuCompanyChoice } from "./menu-permission.types"

type MenuCompanyPickerProps = {
  menuName: string
  choices: MenuCompanyChoice[]
  /** [] = every company the user has. */
  value: string[]
  disabled?: boolean
  onChange: (companyIds: string[]) => void
}

function summary(choices: MenuCompanyChoice[], value: string[]) {
  if (value.length === 0) return "All companies"
  const names = choices.filter((choice) => value.includes(choice.id)).map((choice) => choice.displayName || choice.name)
  return names.length <= 2 ? names.join(", ") : `${names.length} companies`
}

/** Which of the user's companies a company-based menu works in; the menu is hidden in the other companies. */
export function MenuCompanyPicker({ menuName, choices, value, disabled, onChange }: MenuCompanyPickerProps) {
  const selected = new Set(value)

  function toggle(companyId: string, checked: boolean) {
    const next = checked ? [...value, companyId] : value.filter((id) => id !== companyId)
    // Every company ticked is the same as no limit.
    onChange(next.length === choices.length ? [] : next)
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className="h-auto min-h-9 justify-start gap-2 rounded-xl border-sky-200 bg-sky-50 px-3 py-2 text-left text-sm font-semibold text-sky-900 hover:bg-sky-100 dark:border-sky-500/25 dark:bg-sky-500/10 dark:text-sky-100"
        >
          <CompanyIcon className="size-3.5 shrink-0" />
          <span className="truncate">{summary(choices, value)}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <div className="border-b border-slate-100 px-3 py-2 dark:border-white/10">
          <p className="text-xs font-semibold text-slate-950 dark:text-white">Companies for {menuName}</p>
          <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
            The menu shows and works only in the companies ticked here. None ticked = all of the user&apos;s companies.
          </p>
        </div>
        {choices.length === 0 ? (
          <p className="px-3 py-4 text-xs text-slate-500 dark:text-slate-400">
            This user has no companies. Give them companies on User Company Permission first.
          </p>
        ) : (
          <ul className="max-h-64 overflow-y-auto py-1">
            {choices.map((choice) => {
              const id = `menu-company-${menuName}-${choice.id}`
              return (
                <li key={choice.id}>
                  <label htmlFor={id} className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-white/5">
                    <Checkbox id={id} checked={selected.has(choice.id)} onCheckedChange={(checked) => toggle(choice.id, checked === true)} />
                    <span className="min-w-0 flex-1 truncate font-medium">{choice.displayName || choice.name}</span>
                  </label>
                </li>
              )
            })}
          </ul>
        )}
        <div className="border-t border-slate-100 p-2 dark:border-white/10">
          <Button type="button" variant="ghost" size="sm" className="h-7 w-full rounded-lg text-xs" disabled={value.length === 0} onClick={() => onChange([])}>
            All companies
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
