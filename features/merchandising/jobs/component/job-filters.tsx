"use client"

import { useState } from "react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"

import type { JobFilterValues } from "../job.types"

export type JobOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const ALL_VALUE = "__all__"
const COMBOBOX_INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

/**
 * The Job lists' filter row (active and deleted): every filter is a `JobParams` property. Text applies once typing
 * pauses, a select or a picker at once; Reset clears them all.
 */
export function JobFilters({
  idPrefix,
  filters,
  loadFactoryOptions,
  loadBuyerOptions,
  loadEmployeeOptions,
  loadSeasonOptions,
  loadTeamOptions,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: JobFilterValues
  loadFactoryOptions: JobOptionLoader
  loadBuyerOptions: JobOptionLoader
  loadEmployeeOptions: JobOptionLoader
  loadSeasonOptions: JobOptionLoader
  loadTeamOptions: JobOptionLoader
  onFilterChange: (next: JobFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<
    Record<"factoryId" | "buyerId" | "merchandiserId" | "merchandiserTeamId" | "seasonId", AppComboboxOption | null>
  >({
    factoryId: null,
    buyerId: null,
    merchandiserId: null,
    merchandiserTeamId: null,
    seasonId: null,
  })

  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  function lookup(key: keyof typeof picked, label: string, placeholder: string, loadItems: JobOptionLoader, noun: string) {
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
          inputClassName={COMBOBOX_INPUT_CLASS}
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
        lookup("factoryId", "Factory", "All factories", loadFactoryOptions, "factories"),
        lookup("buyerId", "Buyer", "All buyers", loadBuyerOptions, "buyers"),
        lookup("merchandiserId", "Merchandiser", "All merchandisers", loadEmployeeOptions, "merchandisers"),
        lookup("merchandiserTeamId", "Team", "All teams", loadTeamOptions, "teams"),
        lookup("seasonId", "Season", "All seasons", loadSeasonOptions, "seasons"),
        {
          id: `${idPrefix}ordertype`,
          label: "Order Type",
          kind: "select",
          value: filters.ordertype || ALL_VALUE,
          placeholder: "All order types",
          options: [
            { value: ALL_VALUE, label: "All order types" },
            { value: "Retail", label: "Retail" },
            { value: "Promotional", label: "Promotional" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, ordertype: value === ALL_VALUE ? "" : value }),
        },
        {
          id: `${idPrefix}isActive`,
          label: "Status",
          kind: "select",
          value: filters.isActive || ALL_VALUE,
          placeholder: "All statuses",
          options: [
            { value: ALL_VALUE, label: "All statuses" },
            { value: "true", label: "Active" },
            { value: "false", label: "Inactive" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, isActive: value === ALL_VALUE ? "" : value }),
        },
        {
          id: `${idPrefix}isConfirmed`,
          label: "Order",
          kind: "select",
          value: filters.isConfirmed || ALL_VALUE,
          placeholder: "All orders",
          options: [
            { value: ALL_VALUE, label: "All orders" },
            { value: "true", label: "Confirmed" },
            { value: "false", label: "Not confirmed" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, isConfirmed: value === ALL_VALUE ? "" : value }),
        },
        {
          id: `${idPrefix}isAmended`,
          label: "Amendment",
          kind: "select",
          value: filters.isAmended || ALL_VALUE,
          placeholder: "Any",
          options: [
            { value: ALL_VALUE, label: "Any" },
            { value: "true", label: "Amended" },
            { value: "false", label: "Not amended" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, isAmended: value === ALL_VALUE ? "" : value }),
        },
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
