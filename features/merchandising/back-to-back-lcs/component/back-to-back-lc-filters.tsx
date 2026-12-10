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

import { BTB_STATUS_LABELS, type BackToBackLcFilterValues } from "../back-to-back-lc.types"

export type BackToBackLcOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export type BackToBackLcFilterLoaders = {
  supplier: BackToBackLcOptionLoader
  buyer: BackToBackLcOptionLoader
}

type LookupKey = "supplierId" | "buyerId"
type TextKey = "lcNo" | "exportLcNo" | "piNo"
type DayKey = "fromApplicationDate" | "toApplicationDate" | "fromExpiryDate" | "toExpiryDate"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const ALL_VALUE = "__all__"

/**
 * The Back to Back LCs' filter row (active and deleted): every filter is a `BackToBackLcParams` property. Text applies
 * once typing pauses, a picker, a select or a date at once; Reset clears them all.
 */
export function BackToBackLcFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: BackToBackLcFilterValues
  loaders: BackToBackLcFilterLoaders
  onFilterChange: (next: BackToBackLcFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Record<LookupKey, AppComboboxOption | null>>({ supplierId: null, buyerId: null })

  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  function lookup(key: LookupKey, label: string, placeholder: string, loadItems: BackToBackLcOptionLoader, noun: string) {
    const id = `${idPrefix}${key}`
    const value = picked[key]?.value === filters[key] ? picked[key] : null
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
          loadItems={loadItems}
          initialLimit={10}
          searchLimit={10}
          inputProps={{ id }}
          placeholder={placeholder}
          loadingMessage={`Loading ${noun}...`}
          emptyMessage={`No ${noun} match your search.`}
          showClear={Boolean(filters[key])}
          inputClassName={CONTROL_CLASS}
        />
      ),
    }
  }

  function text(key: TextKey, label: string, placeholder: string) {
    return {
      id: `${idPrefix}${key}`,
      label,
      kind: "text" as const,
      value: filters[key],
      placeholder,
      onValueChange: (value: string) => onFilterChange({ ...filters, [key]: value }),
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
        text("lcNo", "L/C No", "Input L/C or BTB number"),
        text("exportLcNo", "Export L/C No", "Input export L/C number"),
        lookup("supplierId", "Supplier", "All suppliers", loaders.supplier, "suppliers"),
        lookup("buyerId", "Buyer", "All buyers", loaders.buyer, "buyers"),
        text("piNo", "PI No", "Input PI number"),
        {
          id: `${idPrefix}status`,
          label: "Status",
          kind: "select",
          value: filters.status || ALL_VALUE,
          placeholder: "All statuses",
          options: [
            { value: ALL_VALUE, label: "All statuses" },
            ...Object.entries(BTB_STATUS_LABELS).map(([value, label]) => ({ value, label })),
          ],
          onValueChange: (value) => onFilterChange({ ...filters, status: value === ALL_VALUE ? "" : value }),
        },
        day("fromApplicationDate", "Applied From"),
        day("toApplicationDate", "Applied To"),
        day("fromExpiryDate", "Expiry From"),
        day("toExpiryDate", "Expiry To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
