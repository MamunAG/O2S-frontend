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

import { SHIPMENT_STATUS_LABELS, type ShipmentFilterValues } from "../shipment.types"

export type ShipmentOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export type ShipmentFilterLoaders = {
  buyer: ShipmentOptionLoader
  /** The styles of a buyer (all styles when none). */
  style: (params: AppComboboxLoadParams, buyerId?: string) => ReturnType<ShipmentOptionLoader>
  forwarder: ShipmentOptionLoader
  shipMode: ShipmentOptionLoader
  portOfDischarge: ShipmentOptionLoader
}

type LookupKey = "buyerId" | "styleId" | "forwarderId" | "shipModeId" | "portOfDischargeId"
type DayKey = "fromPlannedExFactoryDate" | "toPlannedExFactoryDate" | "fromActualExFactoryDate" | "toActualExFactoryDate"

const ALL_VALUE = "__all__"
const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

/**
 * The Shipments lists' filter row (active and deleted): every filter is a `ShipmentParams` property. Text applies once
 * typing pauses, a picker, a date or a select at once; Reset clears them all.
 */
export function ShipmentFilters({
  idPrefix,
  filters,
  loaders,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: ShipmentFilterValues
  loaders: ShipmentFilterLoaders
  onFilterChange: (next: ShipmentFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Record<LookupKey, AppComboboxOption | null>>({
    buyerId: null,
    styleId: null,
    forwarderId: null,
    shipModeId: null,
    portOfDischargeId: null,
  })

  // The style picker lists the filtered buyer's styles: a new buyer gives it a new loader, so it reloads.
  const buyerId = filters.buyerId
  const loadStyles = loaders.style
  const styleLoader = useCallback(
    (params: AppComboboxLoadParams) => loadStyles(params, buyerId || undefined),
    [buyerId, loadStyles],
  )

  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  function lookup(key: LookupKey, label: string, placeholder: string, loadItems: ShipmentOptionLoader, noun: string) {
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
        <AppDatePicker
          id={id}
          value={filters[key]}
          onValueChange={(value) => onFilterChange({ ...filters, [key]: value })}
          className={CONTROL_CLASS}
        />
      ),
    }
  }

  return (
    <AppDataFilterForm
      fields={[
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
        lookup("forwarderId", "Forwarder", "All forwarders", loaders.forwarder, "forwarders"),
        lookup("shipModeId", "Ship Mode", "All ship modes", loaders.shipMode, "ship modes"),
        lookup("portOfDischargeId", "Port of Discharge", "All ports", loaders.portOfDischarge, "ports"),
        {
          id: `${idPrefix}status`,
          label: "Status",
          kind: "select",
          value: filters.status || ALL_VALUE,
          placeholder: "All statuses",
          options: [
            { value: ALL_VALUE, label: "All statuses" },
            ...Object.entries(SHIPMENT_STATUS_LABELS).map(([value, label]) => ({ value, label })),
          ],
          onValueChange: (value) => onFilterChange({ ...filters, status: value === ALL_VALUE ? "" : value }),
        },
        {
          id: `${idPrefix}isOverdue`,
          label: "Overdue",
          kind: "select",
          value: filters.isOverdue || ALL_VALUE,
          placeholder: "All",
          options: [
            { value: ALL_VALUE, label: "All" },
            { value: "true", label: "Overdue" },
            { value: "false", label: "Not overdue" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, isOverdue: value === ALL_VALUE ? "" : value }),
        },
        day("fromPlannedExFactoryDate", "Planned Ex-Factory From"),
        day("toPlannedExFactoryDate", "Planned Ex-Factory To"),
        day("fromActualExFactoryDate", "Shipped From"),
        day("toActualExFactoryDate", "Shipped To"),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
