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

import { INSPECTION_TYPES, type QualityInspectionFilterValues } from "../quality-inspection.types"

export type QualityInspectionOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export type QualityInspectionFilterLoaders = {
  buyer: QualityInspectionOptionLoader
  style: QualityInspectionOptionLoader
}

type DayKey = "fromInspectionDate" | "toInspectionDate"
type PickKey = "buyerId" | "styleId"
type SelectKey = "inspectionType" | "status" | "result"
type TextKey = "inspectionNo" | "poNo" | "inspectorName"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
// A select needs a non-empty value for "all".
const ALL = "__all__"

/**
 * The Quality Inspections' filter row (active and deleted): every filter is a `QualityInspectionParams` property. Text
 * applies once typing pauses, a picker, a select or a date at once; Reset clears them all.
 */
export function QualityInspectionFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: QualityInspectionFilterValues
  loaders: QualityInspectionFilterLoaders
  onFilterChange: (next: QualityInspectionFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Partial<Record<PickKey, AppComboboxOption | null>>>({})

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

  function pick(key: PickKey, label: string, loader: QualityInspectionOptionLoader, placeholder: string) {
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
        text("inspectionNo", "Inspection No", "Input inspection number"),
        select("inspectionType", "Type", "All types", INSPECTION_TYPES),
        pick("buyerId", "Buyer", loaders.buyer, "All buyers"),
        pick("styleId", "Style", loaders.style, "All styles"),
        text("poNo", "PO No", "Input PO number"),
        text("inspectorName", "Inspector", "Input inspector name"),
        select("status", "Status", "All statuses", [
          { value: "DRAFT", label: "Draft" },
          { value: "COMPLETED", label: "Completed" },
        ]),
        select("result", "Result", "All results", [
          { value: "PASS", label: "Passed" },
          { value: "FAIL", label: "Failed" },
        ]),
        day("fromInspectionDate", "Inspection Date From"),
        day("toInspectionDate", "Inspection Date To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
