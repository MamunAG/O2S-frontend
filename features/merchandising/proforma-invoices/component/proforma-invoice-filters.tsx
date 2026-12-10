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

import type { ProformaInvoiceFilterValues } from "../proforma-invoice.types"

export type ProformaInvoiceOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export type ProformaInvoiceFilterLoaders = {
  supplier: ProformaInvoiceOptionLoader
}

type DayKey = "fromPiDate" | "toPiDate"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const ALL_VALUE = "__all__"

/**
 * The Proforma Invoices' filter row (active and deleted): every filter is a `ProformaInvoiceParams` property. Text applies
 * once typing pauses, a picker, a select or a date at once; Reset clears them all.
 */
export function ProformaInvoiceFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: ProformaInvoiceFilterValues
  loaders: ProformaInvoiceFilterLoaders
  onFilterChange: (next: ProformaInvoiceFilterValues) => void
  onReset: () => void
}) {
  const [pickedSupplier, setPickedSupplier] = useState<AppComboboxOption | null>(null)
  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  const supplierValue = pickedSupplier?.value === filters.supplierId ? pickedSupplier : null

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
          id: `${idPrefix}piNo`,
          label: "PI No",
          kind: "text",
          value: filters.piNo,
          placeholder: "Input supplier PI or PI number",
          onValueChange: (piNo) => onFilterChange({ ...filters, piNo }),
        },
        {
          id: `${idPrefix}supplierId`,
          label: "Supplier",
          kind: "custom",
          control: (
            <AppCombobox
              value={supplierValue}
              onValueChange={(option) => {
                setPickedSupplier(option)
                onFilterChange({ ...filters, supplierId: option?.value ?? "" })
              }}
              loadItems={loaders.supplier}
              initialLimit={10}
              searchLimit={10}
              inputProps={{ id: `${idPrefix}supplierId` }}
              placeholder="All suppliers"
              loadingMessage="Loading suppliers..."
              emptyMessage="No suppliers match your search."
              showClear={Boolean(filters.supplierId)}
              inputClassName={CONTROL_CLASS}
            />
          ),
        },
        {
          id: `${idPrefix}woNo`,
          label: "WO No",
          kind: "text",
          value: filters.woNo,
          placeholder: "Input work order number",
          onValueChange: (woNo) => onFilterChange({ ...filters, woNo }),
        },
        {
          id: `${idPrefix}onBackToBackLc`,
          label: "Back to Back L/C",
          kind: "select",
          value: filters.onBackToBackLc || ALL_VALUE,
          placeholder: "All",
          options: [
            { value: ALL_VALUE, label: "All" },
            { value: "true", label: "On a back to back L/C" },
            { value: "false", label: "Not on one yet" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, onBackToBackLc: value === ALL_VALUE ? "" : value }),
        },
        day("fromPiDate", "PI Date From"),
        day("toPiDate", "PI Date To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
