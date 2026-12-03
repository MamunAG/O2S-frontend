"use client"

import { useState } from "react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"

import type { TnaFilterValues } from "../tna.types"

export type TnaOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
export type TnaJobOptionLoader = (params: AppComboboxLoadParams, buyerId?: string) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

/**
 * The TNA lists' filter row (active and deleted): every filter is a `TnaParams` property. The job picker lists the
 * selected buyer's jobs, so it waits for a buyer and is cleared with it. Pickers apply at once, the lead time once
 * typing pauses; Reset clears them all.
 */
export function TnaFilters({
  idPrefix,
  filters,
  loadBuyerOptions,
  loadJobOptions,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: TnaFilterValues
  loadBuyerOptions: TnaOptionLoader
  loadJobOptions: TnaJobOptionLoader
  onFilterChange: (next: TnaFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<{ buyerId: AppComboboxOption | null; jobId: AppComboboxOption | null }>({
    buyerId: null,
    jobId: null,
  })

  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  const buyerValue = picked.buyerId?.value === filters.buyerId ? picked.buyerId : null
  const jobValue = picked.jobId?.value === filters.jobId ? picked.jobId : null
  const buyerId = filters.buyerId.trim()

  return (
    <AppDataFilterForm
      fields={[
        {
          id: `${idPrefix}buyerId`,
          label: "Buyer",
          kind: "custom",
          control: (
            <AppCombobox
              value={buyerValue}
              onValueChange={(option) => {
                setPicked({ buyerId: option, jobId: null })
                onFilterChange({ ...filters, buyerId: option?.value ?? "", jobId: "" })
              }}
              loadItems={loadBuyerOptions}
              initialLimit={10}
              searchLimit={10}
              inputProps={{ id: `${idPrefix}buyerId` }}
              placeholder="All buyers"
              loadingMessage="Loading buyers..."
              emptyMessage="No buyers match your search."
              showClear={Boolean(filters.buyerId)}
              inputClassName={CONTROL_CLASS}
              contentClassName="rounded-lg"
            />
          ),
        },
        {
          id: `${idPrefix}jobId`,
          label: "Job",
          kind: "custom",
          control: (
            <AppCombobox
              // a new buyer is a new job list
              key={buyerId || "no-buyer"}
              value={jobValue}
              onValueChange={(option) => {
                setPicked((current) => ({ ...current, jobId: option }))
                onFilterChange({ ...filters, jobId: option?.value ?? "" })
              }}
              loadItems={(params) => loadJobOptions(params, buyerId)}
              initialLimit={10}
              searchLimit={10}
              inputProps={{ id: `${idPrefix}jobId` }}
              placeholder={buyerId ? "All jobs" : "Select buyer first"}
              loadingMessage="Loading jobs..."
              emptyMessage={buyerId ? "No jobs match your search." : "Select a buyer to load matching jobs."}
              showClear={Boolean(filters.jobId)}
              disabled={!buyerId}
              inputClassName={CONTROL_CLASS}
              contentClassName="rounded-lg"
            />
          ),
        },
        {
          id: `${idPrefix}leadTime`,
          label: "Lead Time",
          kind: "text",
          value: filters.leadTime,
          placeholder: "All lead times",
          onValueChange: (leadTime) => onFilterChange({ ...filters, leadTime: leadTime.replace(/\D/g, "") }),
        },
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
