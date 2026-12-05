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

import { STATUS_LABELS, type OrderStatusFilterValues, type OrderStatusType } from "../order-status.types"

export type OrderStatusOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

type LookupKey = "buyerId" | "jobId" | "styleId"

const ALL_VALUE = "__all__"
const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

/**
 * The Order Status filter row: every filter is an `OrderStatusParams` property. The PO number applies once typing
 * pauses, a picker, a date or the status at once; a new buyer clears the job and the style (they are the buyer's).
 */
export function OrderStatusFilters({
  filters,
  loadBuyerOptions,
  loadJobOptions,
  loadStyleOptions,
  onFilterChange,
  onReset,
}: {
  filters: OrderStatusFilterValues
  loadBuyerOptions: OrderStatusOptionLoader
  loadJobOptions: OrderStatusOptionLoader
  loadStyleOptions: OrderStatusOptionLoader
  onFilterChange: (next: OrderStatusFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Record<LookupKey, AppComboboxOption | null>>({
    buyerId: null,
    jobId: null,
    styleId: null,
  })

  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  function lookup(key: LookupKey, label: string, placeholder: string, loadItems: OrderStatusOptionLoader, noun: string) {
    const id = `orderStatusFilter-${key}`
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
            const next = { ...filters, [key]: option?.value ?? "" }
            if (key === "buyerId") {
              next.jobId = ""
              next.styleId = ""
            }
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

  return (
    <AppDataFilterForm
      fields={[
        lookup("buyerId", "Buyer", "All buyers", loadBuyerOptions, "buyers"),
        lookup("jobId", "Job", "All jobs", loadJobOptions, "jobs"),
        {
          id: "orderStatusFilter-poNo",
          label: "PO Number",
          kind: "text",
          value: filters.poNo,
          placeholder: "Input PO number",
          onValueChange: (poNo) => onFilterChange({ ...filters, poNo }),
        },
        lookup("styleId", "Style", "All styles", loadStyleOptions, "styles"),
        {
          id: "orderStatusFilter-fromShipDate",
          label: "Ship date from",
          kind: "custom",
          control: (
            <AppDatePicker
              id="orderStatusFilter-fromShipDate"
              value={filters.fromShipDate}
              max={filters.toShipDate || undefined}
              onValueChange={(fromShipDate) => onFilterChange({ ...filters, fromShipDate })}
              className={CONTROL_CLASS}
            />
          ),
        },
        {
          id: "orderStatusFilter-toShipDate",
          label: "Ship date to",
          kind: "custom",
          control: (
            <AppDatePicker
              id="orderStatusFilter-toShipDate"
              value={filters.toShipDate}
              min={filters.fromShipDate || undefined}
              onValueChange={(toShipDate) => onFilterChange({ ...filters, toShipDate })}
              className={CONTROL_CLASS}
            />
          ),
        },
        {
          id: "orderStatusFilter-status",
          label: "Status",
          kind: "select",
          value: filters.status || ALL_VALUE,
          placeholder: "All statuses",
          options: [
            { value: ALL_VALUE, label: "All statuses" },
            ...(Object.keys(STATUS_LABELS) as OrderStatusType[]).map((value) => ({ value, label: STATUS_LABELS[value] })),
          ],
          onValueChange: (value) => onFilterChange({ ...filters, status: value === ALL_VALUE ? "" : value }),
        },
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
