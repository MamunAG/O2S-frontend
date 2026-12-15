"use client"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS, type AppDataFilterField } from "@/components/app-data-filter-form"
import { AppDatePicker } from "@/components/app-date-picker"

import { DUE_BUCKET_LABELS, GROUP_BY_LABELS, type DashboardFilterValues, type DueBucket, type GroupBy } from "../dashboard.types"

export type DashboardOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
export type DashboardLoaders = Record<"factory" | "buyer" | "team" | "season" | "supplier", DashboardOptionLoader>

/** The filters a report shows, in this order (each one a MerchandisingDashboardParams property the report reads). */
export type DashboardFilterKey =
  | "factoryId"
  | "buyerId"
  | "merchandiserTeamId"
  | "seasonId"
  | "supplierId"
  | "jobNo"
  | "deliveryDates"
  | "capacityMonths"
  | "requestDates"
  | "groupBy"
  | "dueBucket"
  | "openOnly"
  | "unplannedOnly"
  | "delayedOnly"
  | "includeShipped"
  | "placedOnly"

export type DashboardLookupKey = "factoryId" | "buyerId" | "merchandiserTeamId" | "seasonId" | "supplierId"
/** The options picked in the lookups, kept by the workspace so a filter carried to another tab still shows its name. */
export type DashboardPicked = Partial<Record<DashboardLookupKey, AppComboboxOption | null>>
type LookupKey = DashboardLookupKey

const ALL_VALUE = "__all__"
const CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

const LOOKUPS: Record<LookupKey, { loader: keyof DashboardLoaders; label: string; placeholder: string; noun: string }> = {
  factoryId: { loader: "factory", label: "Factory", placeholder: "All factories", noun: "factories" },
  buyerId: { loader: "buyer", label: "Buyer", placeholder: "All buyers", noun: "buyers" },
  merchandiserTeamId: { loader: "team", label: "Team", placeholder: "All teams", noun: "teams" },
  seasonId: { loader: "season", label: "Season", placeholder: "All seasons", noun: "seasons" },
  supplierId: { loader: "supplier", label: "Placed with", placeholder: "All factories", noun: "suppliers" },
}

const FLAG_LABELS: Record<"openOnly" | "unplannedOnly" | "delayedOnly" | "includeShipped" | "placedOnly", { label: string; yes: string; all: string }> = {
  openOnly: { label: "Balance", yes: "Open balance only", all: "All orders" },
  unplannedOnly: { label: "Shipment plan", yes: "Not planned yet", all: "Planned or not" },
  delayedOnly: { label: "Delay", yes: "Delayed jobs only", all: "All jobs" },
  includeShipped: { label: "Shipped jobs", yes: "Include shipped", all: "Leave out shipped" },
  placedOnly: { label: "Placement", yes: "Placed only", all: "All placements" },
}

/**
 * One filter row for every dashboard report (R1a: text applies once typing pauses, a picker / date / select at once;
 * Reset only). `fields` picks the report's own filters; a picked combobox option (kept by the workspace) shows only
 * while it is the one filtered by, so Reset and an organization switch clear it too.
 */
export function DashboardFilters({
  idPrefix,
  fields,
  filters,
  loaders,
  picked,
  onPick,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  fields: DashboardFilterKey[]
  filters: DashboardFilterValues
  loaders: DashboardLoaders
  picked: DashboardPicked
  onPick: (key: DashboardLookupKey, option: AppComboboxOption | null) => void
  onFilterChange: (next: DashboardFilterValues) => void
  onReset: () => void
}) {

  function lookup(key: LookupKey): AppDataFilterField {
    const id = `${idPrefix}-${key}`
    const meta = LOOKUPS[key]
    const value = picked[key]?.value === filters[key] ? (picked[key] ?? null) : null
    return {
      id,
      label: meta.label,
      kind: "custom",
      control: (
        <AppCombobox
          value={value}
          onValueChange={(option) => {
            onPick(key, option)
            onFilterChange({ ...filters, [key]: option?.value ?? "" })
          }}
          loadItems={loaders[meta.loader]}
          initialLimit={10}
          searchLimit={10}
          inputProps={{ id }}
          placeholder={meta.placeholder}
          loadingMessage={`Loading ${meta.noun}...`}
          emptyMessage={`No ${meta.noun} match your search.`}
          showClear={Boolean(filters[key])}
          inputClassName={CONTROL_CLASS}
        />
      ),
    }
  }

  function date(key: keyof DashboardFilterValues, label: string, min?: string, max?: string): AppDataFilterField {
    const id = `${idPrefix}-${key}`
    return {
      id,
      label,
      kind: "custom",
      control: (
        <AppDatePicker
          id={id}
          value={filters[key]}
          min={min || undefined}
          max={max || undefined}
          onValueChange={(value) => onFilterChange({ ...filters, [key]: value })}
          className={CONTROL_CLASS}
        />
      ),
    }
  }

  function select(key: keyof DashboardFilterValues, label: string, options: Array<{ value: string; label: string }>, allLabel?: string): AppDataFilterField {
    return {
      id: `${idPrefix}-${key}`,
      label,
      kind: "select",
      value: filters[key] || ALL_VALUE,
      options: allLabel ? [{ value: ALL_VALUE, label: allLabel }, ...options] : options,
      onValueChange: (value) => onFilterChange({ ...filters, [key]: value === ALL_VALUE ? "" : value }),
    }
  }

  const built = fields.flatMap<AppDataFilterField>((field) => {
    switch (field) {
      case "factoryId":
      case "buyerId":
      case "merchandiserTeamId":
      case "seasonId":
      case "supplierId":
        return [lookup(field)]
      case "jobNo":
        return [
          {
            id: `${idPrefix}-jobNo`,
            label: "Job",
            kind: "text",
            value: filters.jobNo,
            placeholder: "Input job number",
            onValueChange: (jobNo) => onFilterChange({ ...filters, jobNo }),
          },
        ]
      case "deliveryDates":
        return [
          date("fromDeliveryDate", "Delivery from", undefined, filters.toDeliveryDate),
          date("toDeliveryDate", "Delivery to", filters.fromDeliveryDate),
        ]
      case "capacityMonths":
        return [
          date("fromDeliveryDate", "From month", undefined, filters.toDeliveryDate),
          date("toDeliveryDate", "To month", filters.fromDeliveryDate),
        ]
      case "requestDates":
        return [
          date("fromRequestDate", "Requested from", undefined, filters.toRequestDate),
          date("toRequestDate", "Requested to", filters.fromRequestDate),
        ]
      case "groupBy":
        return [
          {
            ...select(
              "groupBy",
              "Group by",
              (Object.keys(GROUP_BY_LABELS) as GroupBy[]).map((value) => ({ value, label: GROUP_BY_LABELS[value] })),
            ),
            value: filters.groupBy || "BUYER",
          },
        ]
      case "dueBucket":
        return [
          select(
            "dueBucket",
            "Due",
            (Object.keys(DUE_BUCKET_LABELS) as DueBucket[]).map((value) => ({ value, label: DUE_BUCKET_LABELS[value] })),
            "Any time",
          ),
        ]
      default: {
        const flag = FLAG_LABELS[field]
        return [select(field, flag.label, [{ value: "true", label: flag.yes }], flag.all)]
      }
    }
  })

  return <AppDataFilterForm fields={built} debounceMs={FILTER_DEBOUNCE_MS} onReset={onReset} />
}
