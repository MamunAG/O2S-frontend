"use client"

import { useMemo } from "react"
import { MoreHorizontal, Ship } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines } from "@/components/app-audit-columns"
import { AppDataSection } from "@/components/app-data-section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

import {
  EMPTY_FILTERS,
  formatDay,
  formatQty,
  isOpenShipment,
  shipmentStatusLabel,
  type PaginationMeta,
  type ShipmentAccessRules,
  type ShipmentFilterValues,
  type ShipmentRecord,
  type ShipmentStatus,
} from "../shipment.types"
import { ShipmentFilters, type ShipmentFilterLoaders } from "./shipment-filters"

export type ShipmentRowAction = "open" | "book" | "ship" | "arrive" | "cancel" | "reopen" | "revert" | "delete"

type RowActionHandlers = {
  access: ShipmentAccessRules
  onAction: (record: ShipmentRecord, action: ShipmentRowAction) => void
}

type ActiveShipmentsSectionProps = RowActionHandlers & {
  data: ShipmentRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: ShipmentFilterValues
  loaders: ShipmentFilterLoaders
  onFilterChange: (next: ShipmentFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

// The row menu is pinned to the right at every width, so it is always in reach (R22).
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

const STATUS_BADGE_CLASS: Record<ShipmentStatus, string> = {
  PLANNED: "border-slate-300 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200",
  BOOKED: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-200",
  SHIPPED: "border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-400/30 dark:bg-teal-500/10 dark:text-teal-200",
  ARRIVED:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  CANCELLED: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200",
}

export function ShipmentStatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn("rounded-full px-2 py-0 text-[11px]", STATUS_BADGE_CLASS[status as ShipmentStatus], className)}
    >
      {shipmentStatusLabel(status)}
    </Badge>
  )
}

export function OverdueBadge({ className }: { className?: string }) {
  return (
    <Badge variant="destructive" className={cn("rounded-full px-2 py-0 text-[11px]", className)}>
      Overdue
    </Badge>
  )
}

const INSPECTION_BADGE: Record<string, { label: string; className: string }> = {
  PASSED: {
    label: "QC passed",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  },
  FAILED: { label: "QC failed", className: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200" },
  PENDING: {
    label: "QC pending",
    className: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200",
  },
  NONE: { label: "No final QC", className: "border-slate-300 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-slate-300" },
}

/**
 * The final inspections' verdict on a shipment (M-12): passed = every job + PO + style group's latest passed, failed = one
 * failed, pending = some groups not inspected yet, none = no completed final inspection. Shipping is not blocked by it.
 */
export function FinalInspectionBadge({ status, title, className }: { status?: string | null; title?: string; className?: string }) {
  const shown = INSPECTION_BADGE[status || "NONE"] ?? INSPECTION_BADGE.NONE
  return (
    <Badge variant="outline" title={title} className={cn("rounded-full px-2 py-0 text-[11px] whitespace-nowrap", shown.className, className)}>
      {shown.label}
    </Badge>
  )
}

export function shipmentLabel(record?: Pick<ShipmentRecord, "shipmentNo"> | null) {
  return record?.shipmentNo?.trim() || "this shipment"
}

/** The route in a line: ship mode, port of loading -> port of discharge. */
export function routeLabel(record: Pick<ShipmentRecord, "shipModeName" | "portOfLoadingName" | "portOfDischargeName" | "finalDestination">) {
  const ports = [record.portOfLoadingName, record.portOfDischargeName || record.finalDestination].filter(Boolean).join(" → ")
  return [record.shipModeName, ports].filter(Boolean).join(" · ") || "-"
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string
  description: string
  actionLabel?: string
  /** Leave out for a state without a button. */
  onAction?: () => void
}) {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <Ship className="size-5" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
      {onAction && actionLabel ? (
        <Button type="button" onClick={onAction} className="mt-6 rounded-xl">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

/** The steps each status allows (the API checks them again). */
export function shipmentSteps(record: Pick<ShipmentRecord, "status" | "bookedDate">, access: ShipmentAccessRules) {
  const status = record.status
  return {
    book: access.canUpdate && status === "PLANNED",
    ship: access.canUpdate && status === "BOOKED",
    arrive: access.canUpdate && status === "SHIPPED",
    cancel: access.canUpdate && isOpenShipment(status),
    reopen: access.canUpdate && status === "CANCELLED",
    revert: access.canUpdate && (status === "BOOKED" || status === "SHIPPED" || status === "ARRIVED"),
    delete: access.canDelete && (status === "PLANNED" || status === "CANCELLED"),
  }
}

export const REVERT_LABELS: Partial<Record<ShipmentStatus, string>> = {
  BOOKED: "Back to Planned",
  SHIPPED: "Back to Booked",
  ARRIVED: "Back to Shipped",
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: ShipmentRecord }) {
  const steps = shipmentSteps(record, access)
  const editable = access.canUpdate && record.status !== "CANCELLED"
  const hasSteps = steps.book || steps.ship || steps.arrive || steps.reopen || steps.revert || steps.cancel
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{editable ? "Edit shipment" : "View shipment"}</DropdownMenuItem>
        {hasSteps ? <DropdownMenuSeparator /> : null}
        {steps.book ? <DropdownMenuItem onSelect={() => onAction(record, "book")}>Book shipment</DropdownMenuItem> : null}
        {steps.ship ? <DropdownMenuItem onSelect={() => onAction(record, "ship")}>Mark shipped</DropdownMenuItem> : null}
        {steps.arrive ? <DropdownMenuItem onSelect={() => onAction(record, "arrive")}>Mark arrived</DropdownMenuItem> : null}
        {steps.reopen ? <DropdownMenuItem onSelect={() => onAction(record, "reopen")}>Reopen shipment</DropdownMenuItem> : null}
        {steps.revert ? (
          <DropdownMenuItem onSelect={() => onAction(record, "revert")}>{REVERT_LABELS[record.status] ?? "One step back"}</DropdownMenuItem>
        ) : null}
        {steps.cancel ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "cancel")}>
            Cancel shipment
          </DropdownMenuItem>
        ) : null}
        {steps.delete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete shipment
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveShipmentsSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  loaders,
  access,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onAction,
}: ActiveShipmentsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No shipments found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<ShipmentRecord>[]>(() => [
    {
      id: "shipmentNo",
      header: "Shipment No",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="whitespace-nowrap text-xs font-semibold text-slate-950 dark:text-slate-50">{shipmentLabel(row.original)}</p>
          <p className="max-w-40 truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.buyerName ?? undefined}>
            {row.original.buyerName || "-"}
          </p>
        </div>
      ),
    },
    {
      id: "jobPo",
      header: "Job / PO / Style",
      cell: ({ row }) => (
        <div className="max-w-56">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.jobNos ?? undefined}>{row.original.jobNos || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={[row.original.poNos, row.original.styleNos].filter(Boolean).join(" · ")}>
            {[row.original.poNos && `PO ${row.original.poNos}`, row.original.styleNos].filter(Boolean).join(" · ") || "-"}
          </p>
        </div>
      ),
    },
    {
      id: "quantity",
      header: () => <span className="block text-right">Qty (Pcs)</span>,
      cell: ({ row }) => (
        <span className="block text-right text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">
          {formatQty(row.original.totalQuantity)}
        </span>
      ),
    },
    {
      id: "route",
      header: "Route / Forwarder",
      cell: ({ row }) => (
        <div className="max-w-56">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={routeLabel(row.original)}>{routeLabel(row.original)}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.forwarderName ?? undefined}>
            {row.original.forwarderName || "-"}
          </p>
        </div>
      ),
    },
    {
      id: "booking",
      header: "Booking / Vessel",
      cell: ({ row }) => (
        <div className="max-w-48">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200">{row.original.bookingNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {[row.original.vesselName, row.original.voyageNo].filter(Boolean).join(" / ") || "-"}
          </p>
        </div>
      ),
    },
    {
      id: "exFactory",
      header: "Ex-Factory",
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-0.5">
          <span className="whitespace-nowrap text-xs">Plan {formatDay(row.original.plannedExFactoryDate)}</span>
          {row.original.actualExFactoryDate ? (
            <span className="whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">Actual {formatDay(row.original.actualExFactoryDate)}</span>
          ) : null}
          {row.original.isOverdue ? <OverdueBadge /> : null}
        </div>
      ),
    },
    {
      id: "etdEta",
      header: "ETD / ETA",
      cell: ({ row }) => (
        <div>
          <p className="whitespace-nowrap text-xs text-slate-700 dark:text-slate-200">{formatDay(row.original.etd)}</p>
          <p className="whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">{formatDay(row.original.eta)}</p>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-0.5">
          <ShipmentStatusBadge status={row.original.status} />
          {row.original.finalInspectionStatus && row.original.finalInspectionStatus !== "NONE" ? (
            <FinalInspectionBadge status={row.original.finalInspectionStatus} title={row.original.finalInspectionNos ?? undefined} />
          ) : null}
          {row.original.actualArrivalDate ? (
            <span className="whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">{formatDay(row.original.actualArrivalDate)}</span>
          ) : null}
        </div>
      ),
    },
    ...appAuditColumns<ShipmentRecord>(),
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <RowActions record={row.original} access={access} onAction={onAction} />
        </div>
      ),
    },
  ], [access, onAction])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  return (
    // No title: the active section has no header bar (R15).
    <AppDataSection
      data={data}
      columns={columns}
      loading={loading}
      pageSummary={pageSummary}
      page={page}
      totalPages={meta?.totalPages ?? 1}
      pageSize={limit}
      pageSizeOptions={[5, 10, 25, 50]}
      onPageChange={onPageChange}
      onPageSizeChange={(nextPageSize) => {
        onLimitChange(nextPageSize)
        onPageChange(1)
      }}
      getRowId={(record) => record.id}
      emptyState={
        <EmptyState
          title="No shipments found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Plan the first shipment with the New button."
                : "No shipments are available for the selected factory."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["shipmentNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        shipmentNo: "h-8 py-1",
        jobPo: "h-8 py-1",
        quantity: "h-8 py-1",
        route: "h-8 py-1",
        booking: "h-8 py-1",
        exFactory: "h-8 py-1",
        etdEta: "h-8 py-1",
        status: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <ShipmentFilters idPrefix="filterShipment-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />
      }
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{shipmentLabel(record)}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                {record.buyerName || "-"} · {formatQty(record.totalQuantity)} pcs
              </p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <ShipmentStatusBadge status={record.status} className="px-3 py-1" />
            {record.isOverdue ? <OverdueBadge className="px-3 py-1" /> : null}
            {record.finalInspectionStatus && record.finalInspectionStatus !== "NONE" ? (
              <FinalInspectionBadge status={record.finalInspectionStatus} title={record.finalInspectionNos ?? undefined} className="px-3 py-1" />
            ) : null}
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Job: {record.jobNos || "-"}{record.poNos ? ` · PO: ${record.poNos}` : ""}</p>
            <p>Style: {record.styleNos || "-"}</p>
            <p>Route: {routeLabel(record)}</p>
            <p>Forwarder: {record.forwarderName || "-"}</p>
            <p>
              Ex-Factory: {formatDay(record.plannedExFactoryDate)}
              {record.actualExFactoryDate ? ` · Actual ${formatDay(record.actualExFactoryDate)}` : ""}
            </p>
            <p>ETD / ETA: {formatDay(record.etd)} / {formatDay(record.eta)}</p>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
