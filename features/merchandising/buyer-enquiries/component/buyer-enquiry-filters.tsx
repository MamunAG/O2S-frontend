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

import { ENQUIRY_STATUSES, type BuyerEnquiryFilterValues } from "../buyer-enquiry.types"

export type EnquiryOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export type BuyerEnquiryFilterLoaders = {
  buyer: EnquiryOptionLoader
  season: EnquiryOptionLoader
}

type DayKey = "fromEnquiryDate" | "toEnquiryDate" | "fromQuoteByDate" | "toQuoteByDate"
type PickKey = "buyerId" | "seasonId"
type SelectKey = "status" | "isOverdue"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
// A select needs a non-empty value for "all".
const ALL = "__all__"

/**
 * The Buyer Enquiries' filter row (active and deleted): every filter is a `BuyerEnquiryParams` property. Text applies once
 * typing pauses, a picker, a select or a date at once; Reset clears them all.
 */
export function BuyerEnquiryFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: BuyerEnquiryFilterValues
  loaders: BuyerEnquiryFilterLoaders
  onFilterChange: (next: BuyerEnquiryFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Partial<Record<PickKey, AppComboboxOption | null>>>({})

  function pick(key: PickKey, label: string, loader: EnquiryOptionLoader, placeholder: string) {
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
      control: <AppDatePicker id={id} value={filters[key]} onValueChange={(value) => onFilterChange({ ...filters, [key]: value })} className={CONTROL_CLASS} />,
    }
  }

  return (
    <AppDataFilterForm
      fields={[
        {
          id: `${idPrefix}enquiryNo`,
          label: "Enquiry No",
          kind: "text" as const,
          value: filters.enquiryNo,
          placeholder: "Enquiry no or buyer reference",
          onValueChange: (value: string) => onFilterChange({ ...filters, enquiryNo: value }),
        },
        pick("buyerId", "Buyer", loaders.buyer, "All buyers"),
        pick("seasonId", "Season", loaders.season, "All seasons"),
        select("status", "Status", "All statuses", ENQUIRY_STATUSES),
        select("isOverdue", "Quote By", "All enquiries", [{ value: "true", label: "Overdue only" }]),
        day("fromEnquiryDate", "Enquiry Date From"),
        day("toEnquiryDate", "Enquiry Date To"),
        day("fromQuoteByDate", "Quote By From"),
        day("toQuoteByDate", "Quote By To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
