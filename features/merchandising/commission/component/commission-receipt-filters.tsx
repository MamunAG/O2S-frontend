"use client"

import { useState } from "react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDatePicker } from "@/components/app-date-picker"

import { PAYER_LABELS, PAYERS, type CommissionReceiptFilterValues } from "../commission.types"

export type CommissionOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export type CommissionReceiptFilterLoaders = {
  buyer: CommissionOptionLoader
  supplier: CommissionOptionLoader
  currency: CommissionOptionLoader
}

type DayKey = "fromReceiptDate" | "toReceiptDate"
type PickKey = "buyerId" | "supplierId" | "currencyId"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const ALL_VALUE = "__all__"

/**
 * The Commission Receipts' filter row (active and deleted): every filter is a `CommissionReceiptParams` property. Text
 * applies once typing pauses, a picker, a select or a date at once; Reset clears them all.
 */
export function CommissionReceiptFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: CommissionReceiptFilterValues
  loaders: CommissionReceiptFilterLoaders
  onFilterChange: (next: CommissionReceiptFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Partial<Record<PickKey, AppComboboxOption | null>>>({})

  function pick(key: PickKey, label: string, loader: CommissionOptionLoader, placeholder: string) {
    const id = `${idPrefix}${key}`
    // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
    const value = picked[key]?.value === filters[key] ? (picked[key] ?? null) : null
    return {
      id,
      label,
      kind: "custom" as const,
      control: (
        <AppCombobox
          value={value}
          onValueChange={(option) => {
            setPicked((current) => ({ ...current, [key]: option }))
            onFilterChange({ ...filters, [key]: option?.value ?? "" })
          }}
          loadItems={loader}
          initialLimit={10}
          searchLimit={10}
          inputProps={{ id }}
          placeholder={placeholder}
          emptyMessage="Nothing matches your search."
          showClear={Boolean(filters[key])}
          inputClassName={CONTROL_CLASS}
        />
      ),
    }
  }

  function day(key: DayKey, label: string) {
    const id = `${idPrefix}${key}`
    return {
      id,
      label,
      kind: "custom" as const,
      control: <AppDatePicker id={id} value={filters[key]} onValueChange={(value) => onFilterChange({ ...filters, [key]: value })} className={CONTROL_CLASS} />,
    }
  }

  return (
    <AppDataFilterForm
      fields={[
        {
          id: `${idPrefix}receiptNo`,
          label: "Receipt No",
          kind: "text",
          value: filters.receiptNo,
          placeholder: "Input receipt number",
          onValueChange: (receiptNo) => onFilterChange({ ...filters, receiptNo }),
        },
        {
          id: `${idPrefix}payerType`,
          label: "Paid By",
          kind: "select",
          value: filters.payerType || ALL_VALUE,
          placeholder: "All",
          options: [{ value: ALL_VALUE, label: "Buyer or factory" }, ...PAYERS.map((payer) => ({ value: payer, label: PAYER_LABELS[payer] }))],
          onValueChange: (value) => onFilterChange({ ...filters, payerType: value === ALL_VALUE ? "" : value }),
        },
        pick("buyerId", "Buyer", loaders.buyer, "All buyers"),
        pick("supplierId", "Factory (Supplier)", loaders.supplier, "All suppliers"),
        pick("currencyId", "Currency", loaders.currency, "All currencies"),
        {
          id: `${idPrefix}poNo`,
          label: "PO No",
          kind: "text",
          value: filters.poNo,
          placeholder: "Input PO number",
          onValueChange: (poNo) => onFilterChange({ ...filters, poNo }),
        },
        day("fromReceiptDate", "Receipt Date From"),
        day("toReceiptDate", "Receipt Date To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
