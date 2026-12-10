"use client"

import { useState } from "react"

import { AppCombobox, type AppComboboxOption } from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDatePicker } from "@/components/app-date-picker"

import { PAYER_LABELS, PAYERS, type CommissionStatementFilterValues } from "../commission.types"
import type { CommissionOptionLoader } from "./commission-receipt-filters"

type DayKey = "fromInvoiceDate" | "toInvoiceDate"
type PickKey = "buyerId" | "currencyId"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const ALL_VALUE = "__all__"

/**
 * The Commission Statement's filters: every one is a `CommissionStatementParams` property. The invoice dates say which
 * issued invoices count; text applies once typing pauses, a picker, a select or a date at once; Reset clears them all.
 */
export function CommissionStatementFilters({
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  filters: CommissionStatementFilterValues
  loaders: { buyer: CommissionOptionLoader; currency: CommissionOptionLoader }
  onFilterChange: (next: CommissionStatementFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Partial<Record<PickKey, AppComboboxOption | null>>>({})

  function pick(key: PickKey, label: string, loader: CommissionOptionLoader, placeholder: string) {
    const id = `filterCommissionStatement-${key}`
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
    const id = `filterCommissionStatement-${key}`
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
        pick("buyerId", "Buyer", loaders.buyer, "All buyers"),
        {
          id: "filterCommissionStatement-jobNo",
          label: "Job No",
          kind: "text",
          value: filters.jobNo,
          placeholder: "Input job number",
          onValueChange: (jobNo) => onFilterChange({ ...filters, jobNo }),
        },
        {
          id: "filterCommissionStatement-poNo",
          label: "PO No",
          kind: "text",
          value: filters.poNo,
          placeholder: "Input PO number",
          onValueChange: (poNo) => onFilterChange({ ...filters, poNo }),
        },
        pick("currencyId", "Currency", loaders.currency, "All currencies"),
        {
          id: "filterCommissionStatement-paidBy",
          label: "Paid By",
          kind: "select",
          value: filters.paidBy || ALL_VALUE,
          placeholder: "All",
          options: [{ value: ALL_VALUE, label: "Buyer or factory" }, ...PAYERS.map((payer) => ({ value: payer, label: PAYER_LABELS[payer] }))],
          onValueChange: (value) => onFilterChange({ ...filters, paidBy: value === ALL_VALUE ? "" : value }),
        },
        {
          id: "filterCommissionStatement-outstandingOnly",
          label: "Balance",
          kind: "select",
          value: filters.outstandingOnly || ALL_VALUE,
          placeholder: "All",
          options: [
            { value: ALL_VALUE, label: "All rows" },
            { value: "true", label: "Outstanding only" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, outstandingOnly: value === ALL_VALUE ? "" : value }),
        },
        day("fromInvoiceDate", "Invoice Date From"),
        day("toInvoiceDate", "Invoice Date To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
