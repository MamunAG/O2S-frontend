"use client"

import { useMemo } from "react"
import { ClipboardCheck, MoreHorizontal } from "lucide-react"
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

import {
  EMPTY_FILTERS,
  type OrderPlacementAccessRules,
  type OrderPlacementFilterValues,
  type OrderPlacementRecord,
  type PaginationMeta,
} from "../order-placement.types"
import { OrderPlacementFilters, type OrderPlacementOptionLoader } from "./order-placement-filters"

type RowActionHandlers = {
  access: OrderPlacementAccessRules
  onEdit: (id: string) => void
  onDelete: (record: OrderPlacementRecord) => void
}

type ActiveOrderPlacementsSectionProps = RowActionHandlers & {
  data: OrderPlacementRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: OrderPlacementFilterValues
  loadBuyerOptions: OrderPlacementOptionLoader
  loadJobOptions: OrderPlacementOptionLoader
  loadCurrencyOptions: OrderPlacementOptionLoader
  loadSupplierOptions: OrderPlacementOptionLoader
  onFilterChange: (next: OrderPlacementFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

// The row menu is pinned to the right at every width, so it is always in reach (R22).
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

export function getBuyerLabel(record: OrderPlacementRecord) {
  return record.buyer?.displayName?.trim() || record.buyer?.name?.trim() || "No buyer"
}

export function getJobLabel(record: OrderPlacementRecord) {
  return record.job?.jobNo?.trim() || record.jobId
}

export function getSupplierLabel(record: OrderPlacementRecord) {
  return [record.factory?.code?.trim(), record.factory?.name?.trim()].filter(Boolean).join(" - ") || record.factoryId
}

export function getPoLabel(record: OrderPlacementRecord) {
  const values = (record.orderPlacementDetails ?? [])
    .map((detail) => detail.purchaseOrder?.pono?.trim())
    .filter((value): value is string => Boolean(value))
  return values.length ? [...new Set(values)].join(", ") : "No PO"
}

function getCurrencyLabel(record: OrderPlacementRecord) {
  return record.currency?.currencyCode?.trim() || record.currency?.currencyName?.trim() || String(record.currencyId)
}

function sumQuantity(record: OrderPlacementRecord) {
  return (record.orderPlacementDetails ?? []).reduce((total, detail) => total + (Number(detail.quantity) || 0), 0)
}

function sumFactoryFob(record: OrderPlacementRecord) {
  return (record.orderPlacementDetails ?? []).reduce((total, detail) => total + (Number(detail.totalFactoryFob) || 0), 0)
}

function formatNumber(value: number) {
  if (!Number.isFinite(value)) return "0"
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "")
}

export function formatDay(value?: string | null) {
  if (!value) return "Not available"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10)
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(parsed)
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
        <ClipboardCheck className="size-5" />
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

function RowActions({ record, access, onEdit, onDelete }: RowActionHandlers & { record: OrderPlacementRecord }) {
  if (!access.canUpdate && !access.canDelete) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onEdit(record.id)}>Edit placement</DropdownMenuItem> : null}
        {access.canUpdate && access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(record)}>
            Delete placement
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function PlacedBadge({ record, className }: { record: OrderPlacementRecord; className: string }) {
  return (
    <Badge variant={record.isPlaced ? "secondary" : "outline"} className={className}>
      {record.isPlaced ? "Placed" : "Draft"}
    </Badge>
  )
}

export function ActiveOrderPlacementsSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  access,
  loadBuyerOptions,
  loadJobOptions,
  loadCurrencyOptions,
  loadSupplierOptions,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onEdit,
  onDelete,
}: ActiveOrderPlacementsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No order placements found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<OrderPlacementRecord>[]>(() => [
    {
      id: "job",
      header: "Job",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="whitespace-nowrap text-xs font-semibold text-slate-950 dark:text-slate-50">{getJobLabel(row.original)}</p>
          <p className="max-w-56 truncate text-[11px] text-slate-500 dark:text-slate-400">PO: {getPoLabel(row.original)}</p>
        </div>
      ),
    },
    {
      id: "buyer",
      header: "Buyer",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{getBuyerLabel(row.original)}</span>,
    },
    {
      id: "factory",
      header: "Factory",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{getSupplierLabel(row.original)}</span>,
    },
    {
      id: "currency",
      header: "Currency",
      cell: ({ row }) => <span className="text-xs">{getCurrencyLabel(row.original)}</span>,
    },
    {
      id: "placementDate",
      header: "Placement Date",
      cell: ({ row }) => <span className="text-xs">{formatDay(row.original.placementDate)}</span>,
    },
    {
      id: "quantity",
      header: () => <span className="block text-right">Qty</span>,
      cell: ({ row }) => <span className="block text-right text-xs">{formatNumber(sumQuantity(row.original))}</span>,
    },
    {
      id: "factoryFob",
      header: () => <span className="block text-right">Factory FOB</span>,
      cell: ({ row }) => <span className="block text-right text-xs">{formatNumber(sumFactoryFob(row.original))}</span>,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <PlacedBadge record={row.original} className="rounded-full px-2 py-0" />,
    },
    ...appAuditColumns<OrderPlacementRecord>(),
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <RowActions record={row.original} access={access} onEdit={onEdit} onDelete={onDelete} />
        </div>
      ),
    },
  ], [access, onDelete, onEdit])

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
          title="No order placements found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Create the first placement to get started."
                : "No order placement records are available for the selected factory."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["job"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        job: "h-8 py-1",
        buyer: "h-8 py-1",
        factory: "h-8 py-1",
        currency: "h-8 py-1",
        placementDate: "h-8 py-1",
        quantity: "h-8 py-1",
        factoryFob: "h-8 py-1",
        status: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <OrderPlacementFilters
          idPrefix="filterPlacement-"
          filters={filters}
          loadBuyerOptions={loadBuyerOptions}
          loadJobOptions={loadJobOptions}
          loadCurrencyOptions={loadCurrencyOptions}
          loadSupplierOptions={loadSupplierOptions}
          onFilterChange={onFilterChange}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{getJobLabel(record)}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">PO: {getPoLabel(record)}</p>
              <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{getSupplierLabel(record)}</p>
            </div>
            <RowActions record={record} access={access} onEdit={onEdit} onDelete={onDelete} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <PlacedBadge record={record} className="rounded-full px-3 py-1" />
            <Badge variant="outline" className="rounded-full px-3 py-1">{getBuyerLabel(record)}</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{getCurrencyLabel(record)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Placement: {formatDay(record.placementDate)}</p>
            <p>Qty: {formatNumber(sumQuantity(record))}</p>
            <p>Factory FOB: {formatNumber(sumFactoryFob(record))}</p>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
