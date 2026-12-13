"use client"

import { useMemo, useState } from "react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDatePicker } from "@/components/app-date-picker"

import { QUOTATION_STATUSES, type PriceQuotationFilterValues } from "../price-quotation.types"

export type QuotationOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export type PriceQuotationFilterLoaders = {
  buyer: QuotationOptionLoader
  enquiry: (params: AppComboboxLoadParams, buyerId: string) => ReturnType<QuotationOptionLoader>
}

type DayKey = "fromQuotationDate" | "toQuotationDate"
type PickKey = "buyerId" | "buyerEnquiryId"
type SelectKey = "status" | "isExpired"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
// A select needs a non-empty value for "all".
const ALL = "__all__"
const NO_ITEMS: QuotationOptionLoader = async () => ({ items: [], hasNextPage: false })

/**
 * The Price Quotations' filter row (active and deleted): every filter is a `PriceQuotationParams` property. Text applies
 * once typing pauses, a picker, a select or a date at once; the enquiry picker lists the filtered buyer's enquiries.
 */
export function PriceQuotationFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: PriceQuotationFilterValues
  loaders: PriceQuotationFilterLoaders
  onFilterChange: (next: PriceQuotationFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Partial<Record<PickKey, AppComboboxOption | null>>>({})
  const { enquiry } = loaders
  const buyerId = filters.buyerId
  const enquiryLoader = useMemo<QuotationOptionLoader>(() => (buyerId ? (params) => enquiry(params, buyerId) : NO_ITEMS), [buyerId, enquiry])

  function pick(key: PickKey, label: string, loader: QuotationOptionLoader, placeholder: string, onPicked: (option: AppComboboxOption | null) => PriceQuotationFilterValues) {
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
            onFilterChange(onPicked(option))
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
          id: `${idPrefix}quotationNo`,
          label: "Quotation No",
          kind: "text" as const,
          value: filters.quotationNo,
          placeholder: "Quotation no or buyer reference",
          onValueChange: (value: string) => onFilterChange({ ...filters, quotationNo: value }),
        },
        // Another buyer's enquiry does not belong to the filter: picking a buyer clears it.
        pick("buyerId", "Buyer", loaders.buyer, "All buyers", (option) => ({
          ...filters,
          buyerId: option?.value ?? "",
          buyerEnquiryId: option?.value === filters.buyerId ? filters.buyerEnquiryId : "",
        })),
        pick("buyerEnquiryId", "Enquiry", enquiryLoader, buyerId ? "All enquiries" : "Pick the buyer first", (option) => ({
          ...filters,
          buyerEnquiryId: option?.value ?? "",
        })),
        select("status", "Status", "All statuses", QUOTATION_STATUSES),
        select("isExpired", "Validity", "All quotations", [{ value: "true", label: "Expired only" }]),
        day("fromQuotationDate", "Quotation Date From"),
        day("toQuotationDate", "Quotation Date To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
