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

import { WORK_ORDER_TYPES } from "../work-order.const"
import { WORK_ORDER_STATUS_LABELS, type WorkOrderFilterValues } from "../work-order.types"

export type WorkOrderOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

type LookupKey = "buyerId" | "jobId" | "supplierId"

const ALL_VALUE = "__all__"
const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

/**
 * The Work Order lists' filter row (active and deleted): every filter is a `WorkOrderParams` property. Text applies
 * once typing pauses, a picker, a date or the status at once; Reset clears them all.
 */
export function WorkOrderFilters({
  idPrefix,
  filters,
  loadBuyerOptions,
  loadJobOptions,
  loadSupplierOptions,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: WorkOrderFilterValues
  loadBuyerOptions: WorkOrderOptionLoader
  loadJobOptions: WorkOrderOptionLoader
  loadSupplierOptions: WorkOrderOptionLoader
  onFilterChange: (next: WorkOrderFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Record<LookupKey, AppComboboxOption | null>>({
    buyerId: null,
    jobId: null,
    supplierId: null,
  })

  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  function lookup(key: LookupKey, label: string, placeholder: string, loadItems: WorkOrderOptionLoader, noun: string) {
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

  function day(key: "fromWoDate" | "toWoDate", label: string) {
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
          id: `${idPrefix}woType`,
          label: "WO Type",
          kind: "select",
          value: filters.woType || ALL_VALUE,
          placeholder: "All types",
          options: [{ value: ALL_VALUE, label: "All types" }, ...WORK_ORDER_TYPES.map((type) => ({ value: type.value, label: type.label }))],
          onValueChange: (value) => onFilterChange({ ...filters, woType: value === ALL_VALUE ? "" : value }),
        },
        {
          id: `${idPrefix}woNo`,
          label: "WO Number",
          kind: "text",
          value: filters.woNo,
          placeholder: "Input WO number",
          onValueChange: (woNo) => onFilterChange({ ...filters, woNo }),
        },
        lookup("buyerId", "Buyer", "All buyers", loadBuyerOptions, "buyers"),
        lookup("jobId", "Job", "All jobs", loadJobOptions, "jobs"),
        lookup("supplierId", "Supplier", "All suppliers", loadSupplierOptions, "suppliers"),
        day("fromWoDate", "WO Date From"),
        day("toWoDate", "WO Date To"),
        {
          id: `${idPrefix}status`,
          label: "Status",
          kind: "select",
          value: filters.status || ALL_VALUE,
          placeholder: "All statuses",
          options: [
            { value: ALL_VALUE, label: "All statuses" },
            ...Object.entries(WORK_ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label })),
          ],
          onValueChange: (value) => onFilterChange({ ...filters, status: value === ALL_VALUE ? "" : value }),
        },
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
