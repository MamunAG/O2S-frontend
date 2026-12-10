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

import type { BuyerReceiptFilterValues } from "../buyer-receipt.types"

export type BuyerReceiptOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export type BuyerReceiptFilterLoaders = {
  buyer: BuyerReceiptOptionLoader
  currency: BuyerReceiptOptionLoader
}

type DayKey = "fromReceiptDate" | "toReceiptDate"
type PickKey = "buyerId" | "currencyId"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

/**
 * The Buyer Receipts' filter row (active and deleted): every filter is a `BuyerReceiptParams` property. Text applies once
 * typing pauses, a picker or a date at once; Reset clears them all.
 */
export function BuyerReceiptFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: BuyerReceiptFilterValues
  loaders: BuyerReceiptFilterLoaders
  onFilterChange: (next: BuyerReceiptFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Partial<Record<PickKey, AppComboboxOption | null>>>({})

  function pick(key: PickKey, label: string, loader: BuyerReceiptOptionLoader, placeholder: string) {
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
      control: (
        <AppDatePicker id={id} value={filters[key]} onValueChange={(value) => onFilterChange({ ...filters, [key]: value })} className={CONTROL_CLASS} />
      ),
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
        pick("buyerId", "Buyer", loaders.buyer, "All buyers"),
        pick("currencyId", "Currency", loaders.currency, "All currencies"),
        {
          id: `${idPrefix}invoiceNo`,
          label: "Invoice No",
          kind: "text",
          value: filters.invoiceNo,
          placeholder: "Input commercial invoice number",
          onValueChange: (invoiceNo) => onFilterChange({ ...filters, invoiceNo }),
        },
        day("fromReceiptDate", "Receipt Date From"),
        day("toReceiptDate", "Receipt Date To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
