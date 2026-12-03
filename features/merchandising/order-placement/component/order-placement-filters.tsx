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

import type { OrderPlacementFilterValues } from "../order-placement.types"

export type OrderPlacementOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

type LookupKey = "buyerId" | "jobId" | "currencyId" | "factoryId"

const ALL_VALUE = "__all__"
const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

/**
 * The Order Placement lists' filter row (active and deleted): every filter is an `OrderPlacementParams` property. Text
 * applies once typing pauses, a picker, the date or the status at once; Reset clears them all.
 */
export function OrderPlacementFilters({
  idPrefix,
  filters,
  loadBuyerOptions,
  loadJobOptions,
  loadCurrencyOptions,
  loadSupplierOptions,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: OrderPlacementFilterValues
  loadBuyerOptions: OrderPlacementOptionLoader
  loadJobOptions: OrderPlacementOptionLoader
  loadCurrencyOptions: OrderPlacementOptionLoader
  loadSupplierOptions: OrderPlacementOptionLoader
  onFilterChange: (next: OrderPlacementFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Record<LookupKey, AppComboboxOption | null>>({
    buyerId: null,
    jobId: null,
    currencyId: null,
    factoryId: null,
  })

  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  function lookup(key: LookupKey, label: string, placeholder: string, loadItems: OrderPlacementOptionLoader, noun: string) {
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
          contentClassName="rounded-lg"
        />
      ),
    }
  }

  return (
    <AppDataFilterForm
      fields={[
        {
          id: `${idPrefix}pono`,
          label: "PO Number",
          kind: "text",
          value: filters.pono,
          placeholder: "Input PO number",
          onValueChange: (pono) => onFilterChange({ ...filters, pono }),
        },
        lookup("buyerId", "Buyer", "All buyers", loadBuyerOptions, "buyers"),
        lookup("jobId", "Job", "All jobs", loadJobOptions, "jobs"),
        lookup("currencyId", "Currency", "All currencies", loadCurrencyOptions, "currencies"),
        lookup("factoryId", "Factory", "All factories", loadSupplierOptions, "factories"),
        {
          id: `${idPrefix}placementDate`,
          label: "Placement Date",
          kind: "custom",
          control: (
            <AppDatePicker
              id={`${idPrefix}placementDate`}
              value={filters.placementDate}
              onValueChange={(placementDate) => onFilterChange({ ...filters, placementDate })}
              className={CONTROL_CLASS}
            />
          ),
        },
        {
          id: `${idPrefix}isPlaced`,
          label: "Status",
          kind: "select",
          value: filters.isPlaced || ALL_VALUE,
          placeholder: "All statuses",
          options: [
            { value: ALL_VALUE, label: "All statuses" },
            { value: "true", label: "Placed" },
            { value: "false", label: "Draft" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, isPlaced: value === ALL_VALUE ? "" : value }),
        },
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
