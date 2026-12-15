"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppListPageLink } from "@/components/app-list-page-link"

import { BANK_LIST_PAGE } from "../bank.options"

/**
 * A bank on an L/C, PI, receipt or payment: the organization's banks ("bank, branch") with the R18 link to the Bank list.
 * The dialog passes its own field / label / input classes so the field matches its neighbours.
 */
export function BankPickerField({
  label,
  value,
  onValueChange,
  loadItems,
  readOnly = false,
  className,
  labelClassName = "block text-xs font-semibold text-slate-700 dark:text-slate-300",
  linkClassName = "size-3.5 [&>svg]:size-3",
  inputClassName = "h-7 w-full min-w-0 rounded-md text-xs",
  readOnlyClassName,
}: {
  label: string
  value: AppComboboxOption | null
  onValueChange: (option: AppComboboxOption | null) => void
  loadItems: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  readOnly?: boolean
  className?: string
  labelClassName?: string
  linkClassName?: string
  inputClassName?: string
  readOnlyClassName?: string
}) {
  return (
    <div className={className ?? "min-w-0 space-y-0.5"}>
      <div className="flex items-center gap-1">
        <label className={labelClassName}>{label}</label>
        <AppListPageLink href={BANK_LIST_PAGE.href} label={BANK_LIST_PAGE.label} className={linkClassName} />
      </div>
      {readOnly ? (
        <p className={readOnlyClassName} title={value?.label}>{value?.label || "-"}</p>
      ) : (
        <AppCombobox
          value={value}
          onValueChange={onValueChange}
          loadItems={loadItems}
          initialLimit={20}
          searchLimit={20}
          placeholder="Pick bank"
          emptyMessage="No active bank matches."
          showClear={Boolean(value)}
          inputClassName={inputClassName}
        />
      )}
    </div>
  )
}
