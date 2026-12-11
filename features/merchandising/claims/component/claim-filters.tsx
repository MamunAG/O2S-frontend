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

import { CLAIM_STATUSES, CLAIM_TYPES, type ClaimFilterValues } from "../claim.types"

export type ClaimOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export type ClaimFilterLoaders = {
  buyer: ClaimOptionLoader
  supplier: ClaimOptionLoader
}

type DayKey = "fromClaimDate" | "toClaimDate"
type PickKey = "buyerId" | "supplierId"
type SelectKey = "claimType" | "status" | "outstandingOnly"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
// A select needs a non-empty value for "all".
const ALL = "__all__"

/**
 * The Claims' filter row (active and deleted): every filter is a `ClaimParams` property. Text applies once typing
 * pauses, a picker, a select or a date at once; Reset clears them all.
 */
export function ClaimFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: ClaimFilterValues
  loaders: ClaimFilterLoaders
  onFilterChange: (next: ClaimFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Partial<Record<PickKey, AppComboboxOption | null>>>({})

  function pick(key: PickKey, label: string, loader: ClaimOptionLoader, placeholder: string) {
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

  function select(key: SelectKey, label: string, allLabel: string, options: { value: string; label: string }[]) {
    return {
      id: `${idPrefix}${key}`,
      label,
      kind: "select" as const,
      value: filters[key] || ALL,
      placeholder: allLabel,
      options: [{ value: ALL, label: allLabel }, ...options],
      onValueChange: (value: string) => onFilterChange({ ...filters, [key]: value === ALL ? "" : value }),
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
          id: `${idPrefix}claimNo`,
          label: "Claim No",
          kind: "text" as const,
          value: filters.claimNo,
          placeholder: "Claim no, reference, description",
          onValueChange: (value: string) => onFilterChange({ ...filters, claimNo: value }),
        },
        select("claimType", "Type", "All types", CLAIM_TYPES),
        pick("buyerId", "Buyer", loaders.buyer, "All buyers"),
        pick("supplierId", "Factory", loaders.supplier, "All factories"),
        select("status", "Status", "All statuses", CLAIM_STATUSES),
        select("outstandingOnly", "Balance", "All claims", [{ value: "true", label: "Outstanding only" }]),
        day("fromClaimDate", "Claim Date From"),
        day("toClaimDate", "Claim Date To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
