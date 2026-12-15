"use client"

import { useState } from "react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"

import { ACTIVE_OPTIONS, type MerchandiserTeamFilterValues } from "../merchandiser-team.types"

export type TeamOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

/** The filter row's pickers: the employees and buyers that are on a team. */
export type MerchandiserTeamFilterLoaders = {
  member: TeamOptionLoader
  buyer: TeamOptionLoader
}

type PickKey = "employeeId" | "buyerId"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
// A select needs a non-empty value for "all".
const ALL = "__all__"

/**
 * The Merchandiser Teams' filter row (active and deleted): every filter is a `MerchandiserTeamParams` property. The name
 * applies once typing pauses, a picker or the status at once; Reset clears them all.
 */
export function MerchandiserTeamFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: MerchandiserTeamFilterValues
  loaders: MerchandiserTeamFilterLoaders
  onFilterChange: (next: MerchandiserTeamFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Partial<Record<PickKey, AppComboboxOption | null>>>({})

  function pick(key: PickKey, label: string, loader: TeamOptionLoader, placeholder: string) {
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

  return (
    <AppDataFilterForm
      fields={[
        {
          id: `${idPrefix}name`,
          label: "Team",
          kind: "text" as const,
          value: filters.name,
          placeholder: "Team name",
          onValueChange: (value: string) => onFilterChange({ ...filters, name: value }),
        },
        pick("employeeId", "Member", loaders.member, "Any member"),
        pick("buyerId", "Buyer", loaders.buyer, "Any buyer"),
        {
          id: `${idPrefix}isActive`,
          label: "Status",
          kind: "select" as const,
          value: filters.isActive || ALL,
          placeholder: "All statuses",
          options: [{ value: ALL, label: "All statuses" }, ...ACTIVE_OPTIONS],
          onValueChange: (value: string) => onFilterChange({ ...filters, isActive: value === ALL ? "" : value }),
        },
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
