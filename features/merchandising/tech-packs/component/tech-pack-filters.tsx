"use client"

import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"

import { TECH_PACK_STATUSES, TECH_PACK_UNITS, type TechPackFilterValues } from "../tech-pack.types"

type SelectKey = "status" | "measurementUnit" | "isRevised"

// A select needs a non-empty value for "all".
const ALL = "__all__"

const REVISED_OPTIONS = [
  { value: "true", label: "Revised" },
  { value: "false", label: "Never revised" },
]

/**
 * The Tech Packs' filter row (active and deleted): every filter is a `TechPackParams` property. Text applies once typing
 * pauses, a select at once; Reset clears them all.
 */
export function TechPackFilters({
  idPrefix,
  filters,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: TechPackFilterValues
  onFilterChange: (next: TechPackFilterValues) => void
  onReset: () => void
}) {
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

  return (
    <AppDataFilterForm
      fields={[
        {
          id: `${idPrefix}styleNo`,
          label: "Style",
          kind: "text" as const,
          value: filters.styleNo,
          placeholder: "Style no. or name",
          onValueChange: (value: string) => onFilterChange({ ...filters, styleNo: value }),
        },
        {
          id: `${idPrefix}pomName`,
          label: "Point of Measure",
          kind: "text" as const,
          value: filters.pomName,
          placeholder: "Chest width ...",
          onValueChange: (value: string) => onFilterChange({ ...filters, pomName: value }),
        },
        select("status", "Status", "All statuses", TECH_PACK_STATUSES),
        select("measurementUnit", "Unit", "Any unit", TECH_PACK_UNITS),
        select("isRevised", "Revisions", "Any", REVISED_OPTIONS),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
