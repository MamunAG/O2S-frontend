"use client"

import { useCallback, useState } from "react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDatePicker } from "@/components/app-date-picker"

import { INVOICE_STATUS_LABELS, type CommercialInvoiceFilterValues } from "../commercial-invoice.types"

export type CommercialInvoiceOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export type CommercialInvoiceFilterLoaders = {
  buyer: CommercialInvoiceOptionLoader
  /** The styles of a buyer (all styles when none). */
  style: (params: AppComboboxLoadParams, buyerId?: string) => ReturnType<CommercialInvoiceOptionLoader>
}

type LookupKey = "buyerId" | "styleId"
type DayKey = "fromInvoiceDate" | "toInvoiceDate"

const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const ALL_VALUE = "__all__"

/**
 * The Commercial Invoices' filter row (active and deleted): every filter is a `CommercialInvoiceParams` property. Text applies once
 * typing pauses, a picker or a date at once; Reset clears them all.
 */
export function CommercialInvoiceFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: CommercialInvoiceFilterValues
  loaders: CommercialInvoiceFilterLoaders
  onFilterChange: (next: CommercialInvoiceFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Record<LookupKey, AppComboboxOption | null>>({ buyerId: null, styleId: null })

  // The style picker lists the filtered buyer's styles: a new buyer gives it a new loader, so it reloads.
  const buyerId = filters.buyerId
  const loadStyles = loaders.style
  const styleLoader = useCallback(
    (params: AppComboboxLoadParams) => loadStyles(params, buyerId || undefined),
    [buyerId, loadStyles],
  )

  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  function lookup(key: LookupKey, label: string, placeholder: string, loadItems: CommercialInvoiceOptionLoader, noun: string) {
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
            // Another buyer clears the style picked for the old one.
            const next = { ...filters, [key]: option?.value ?? "" }
            if (key === "buyerId" && option?.value !== filters.buyerId) next.styleId = ""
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
          id: `${idPrefix}invoiceNo`,
          label: "Invoice No",
          kind: "text",
          value: filters.invoiceNo,
          placeholder: "Input invoice number",
          onValueChange: (invoiceNo) => onFilterChange({ ...filters, invoiceNo }),
        },
        {
          id: `${idPrefix}shipmentNo`,
          label: "Shipment No",
          kind: "text",
          value: filters.shipmentNo,
          placeholder: "Input shipment number",
          onValueChange: (shipmentNo) => onFilterChange({ ...filters, shipmentNo }),
        },
        lookup("buyerId", "Buyer", "All buyers", loaders.buyer, "buyers"),
        {
          id: `${idPrefix}poNo`,
          label: "PO No",
          kind: "text",
          value: filters.poNo,
          placeholder: "Input PO number",
          onValueChange: (poNo) => onFilterChange({ ...filters, poNo }),
        },
        lookup("styleId", "Style", "All styles", styleLoader, "styles"),
        {
          id: `${idPrefix}lcNo`,
          label: "L/C No",
          kind: "text",
          value: filters.lcNo,
          placeholder: "Input L/C or contract number",
          onValueChange: (lcNo) => onFilterChange({ ...filters, lcNo }),
        },
        {
          id: `${idPrefix}status`,
          label: "Status",
          kind: "select",
          value: filters.status || ALL_VALUE,
          placeholder: "All statuses",
          options: [
            { value: ALL_VALUE, label: "All statuses" },
            ...Object.entries(INVOICE_STATUS_LABELS).map(([value, label]) => ({ value, label })),
          ],
          onValueChange: (value) => onFilterChange({ ...filters, status: value === ALL_VALUE ? "" : value }),
        },
        day("fromInvoiceDate", "Invoice Date From"),
        day("toInvoiceDate", "Invoice Date To"),
        {
          id: `${idPrefix}outstandingOnly`,
          label: "Payment",
          kind: "select",
          value: filters.outstandingOnly || ALL_VALUE,
          placeholder: "All invoices",
          options: [
            { value: ALL_VALUE, label: "All invoices" },
            { value: "true", label: "Outstanding only" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, outstandingOnly: value === ALL_VALUE ? "" : value }),
        },
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
