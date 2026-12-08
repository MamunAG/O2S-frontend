"use client"

import { useCallback, useState } from "react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDatePicker } from "@/components/app-date-picker"

import { SAMPLE_STATUS_LABELS, SAMPLE_TYPES, type SampleRequestFilterValues } from "../sample-request.types"

export type SampleOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

type LookupKey = "buyerId" | "styleId" | "supplierId"

const ALL_VALUE = "__all__"
const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

/**
 * The Sample Management lists' filter row (active and deleted): every filter is a `SampleRequestParams` property. Text
 * applies once typing pauses, a picker, a date or a select at once; Reset clears them all.
 */
export function SampleRequestFilters({
  idPrefix,
  filters,
  loadBuyerOptions,
  loadStyleOptions,
  loadSupplierOptions,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: SampleRequestFilterValues
  loadBuyerOptions: SampleOptionLoader
  /** The styles of a buyer (all styles when none). */
  loadStyleOptions: (params: AppComboboxLoadParams, buyerId?: string) => ReturnType<SampleOptionLoader>
  loadSupplierOptions: SampleOptionLoader
  onFilterChange: (next: SampleRequestFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Record<LookupKey, AppComboboxOption | null>>({
    buyerId: null,
    styleId: null,
    supplierId: null,
  })

  // The style picker lists the filtered buyer's styles: a new buyer gives it a new loader, so it reloads.
  const buyerId = filters.buyerId
  const styleLoader = useCallback(
    (params: AppComboboxLoadParams) => loadStyleOptions(params, buyerId || undefined),
    [buyerId, loadStyleOptions],
  )

  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  function lookup(key: LookupKey, label: string, placeholder: string, loadItems: SampleOptionLoader, noun: string) {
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
            // Another buyer clears the style picked for the old one.
            const next = { ...filters, [key]: option?.value ?? "" }
            if (key === "buyerId" && option?.value !== filters.buyerId) next.styleId = ""
            onFilterChange(next)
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

  function day(key: "fromRequiredDate" | "toRequiredDate", label: string) {
    const id = `${idPrefix}${key}`
    return {
      id,
      label,
      kind: "custom" as const,
      control: (
        <AppDatePicker
          id={id}
          value={filters[key]}
          onValueChange={(value) => onFilterChange({ ...filters, [key]: value })}
          className={CONTROL_CLASS}
        />
      ),
    }
  }

  return (
    <AppDataFilterForm
      fields={[
        {
          id: `${idPrefix}sampleNo`,
          label: "Sample No",
          kind: "text",
          value: filters.sampleNo,
          placeholder: "Input sample number",
          onValueChange: (sampleNo) => onFilterChange({ ...filters, sampleNo }),
        },
        {
          id: `${idPrefix}sampleType`,
          label: "Sample Type",
          kind: "select",
          value: filters.sampleType || ALL_VALUE,
          placeholder: "All types",
          options: [{ value: ALL_VALUE, label: "All types" }, ...SAMPLE_TYPES.map((type) => ({ value: type.value, label: type.label }))],
          onValueChange: (value) => onFilterChange({ ...filters, sampleType: value === ALL_VALUE ? "" : value }),
        },
        lookup("buyerId", "Buyer", "All buyers", loadBuyerOptions, "buyers"),
        lookup("styleId", "Style", "All styles", styleLoader, "styles"),
        lookup("supplierId", "Supplier", "All suppliers", loadSupplierOptions, "suppliers"),
        {
          id: `${idPrefix}status`,
          label: "Status",
          kind: "select",
          value: filters.status || ALL_VALUE,
          placeholder: "All statuses",
          options: [
            { value: ALL_VALUE, label: "All statuses" },
            ...Object.entries(SAMPLE_STATUS_LABELS).map(([value, label]) => ({ value, label })),
          ],
          onValueChange: (value) => onFilterChange({ ...filters, status: value === ALL_VALUE ? "" : value }),
        },
        {
          id: `${idPrefix}isOverdue`,
          label: "Overdue",
          kind: "select",
          value: filters.isOverdue || ALL_VALUE,
          placeholder: "All",
          options: [
            { value: ALL_VALUE, label: "All" },
            { value: "true", label: "Overdue" },
            { value: "false", label: "Not overdue" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, isOverdue: value === ALL_VALUE ? "" : value }),
        },
        day("fromRequiredDate", "Required From"),
        day("toRequiredDate", "Required To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
