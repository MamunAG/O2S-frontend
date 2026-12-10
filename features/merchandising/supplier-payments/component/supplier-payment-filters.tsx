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

import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS, type SupplierPaymentFilterValues } from "../supplier-payment.types"

export type SupplierPaymentOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export type SupplierPaymentFilterLoaders = {
  supplier: SupplierPaymentOptionLoader
  currency: SupplierPaymentOptionLoader
}

type DayKey = "fromPaymentDate" | "toPaymentDate"
type PickKey = "supplierId" | "currencyId"

const ALL_VALUE = "__all__"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

/**
 * The Supplier Payments' filter row (active and deleted): every filter is a `SupplierPaymentParams` property. Text applies once
 * typing pauses, a picker, the method or a date at once; Reset clears them all.
 */
export function SupplierPaymentFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: SupplierPaymentFilterValues
  loaders: SupplierPaymentFilterLoaders
  onFilterChange: (next: SupplierPaymentFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Partial<Record<PickKey, AppComboboxOption | null>>>({})

  function pick(key: PickKey, label: string, loader: SupplierPaymentOptionLoader, placeholder: string) {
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
          id: `${idPrefix}paymentNo`,
          label: "Payment No",
          kind: "text",
          value: filters.paymentNo,
          placeholder: "Input payment number",
          onValueChange: (paymentNo) => onFilterChange({ ...filters, paymentNo }),
        },
        pick("supplierId", "Supplier", loaders.supplier, "All suppliers"),
        pick("currencyId", "Currency", loaders.currency, "All currencies"),
        {
          id: `${idPrefix}paymentMethod`,
          label: "Method",
          kind: "select",
          value: filters.paymentMethod || ALL_VALUE,
          placeholder: "All",
          options: [{ value: ALL_VALUE, label: "All methods" }, ...PAYMENT_METHODS.map((method) => ({ value: method, label: PAYMENT_METHOD_LABELS[method] }))],
          onValueChange: (value) => onFilterChange({ ...filters, paymentMethod: value === ALL_VALUE ? "" : value }),
        },
        {
          id: `${idPrefix}piNo`,
          label: "PI No",
          kind: "text",
          value: filters.piNo,
          placeholder: "Input supplier PI or PI number",
          onValueChange: (piNo) => onFilterChange({ ...filters, piNo }),
        },
        day("fromPaymentDate", "Payment Date From"),
        day("toPaymentDate", "Payment Date To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
