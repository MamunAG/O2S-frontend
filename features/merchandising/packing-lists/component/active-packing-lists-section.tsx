"use client"

import { useMemo } from "react"
import { MoreHorizontal, Package } from "lucide-react"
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
  packingListLabel,
  type PackingListAccessRules,
  type PackingListFilterValues,
  type PackingListRecord,
  type PaginationMeta,
} from "../packing-list.types"
import { PackingListFilters, type PackingListFilterLoaders } from "./packing-list-filters"

export type PackingListRowAction = "open" | "pdf" | "excel" | "delete"

type RowActionHandlers = {
  access: PackingListAccessRules
  onAction: (record: PackingListRecord, action: PackingListRowAction) => void
}

type ActivePackingListsSectionProps = RowActionHandlers & {
  data: PackingListRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: PackingListFilterValues
  loaders: PackingListFilterLoaders
  onFilterChange: (next: PackingListFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

// The row menu is pinned to the right at every width, so it is always in reach (R22).
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

/** Every piece of the shipment packed, or how many are still loose. */
export function PackedBadge({ record, className }: { record: Pick<PackingListRecord, "isComplete" | "totalQuantity" | "shipmentQuantity">; className?: string }) {
  return record.isComplete ? (
    <Badge
      variant="outline"
      className={cn("rounded-full border-emerald-200 bg-emerald-50 px-2 py-0 text-[11px] text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200", className)}
    >
      All packed
    </Badge>
  ) : (
    <Badge
      variant="outline"
      className={cn("rounded-full border-amber-200 bg-amber-50 px-2 py-0 text-[11px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200", className)}
    >
      {formatQty((record.shipmentQuantity || 0) - (record.totalQuantity || 0))} pcs not packed
    </Badge>
  )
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
        <Package className="size-5" />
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

function RowActions({ record, access, onAction }: RowActionHandlers & { record: PackingListRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>
          {access.canUpdate && record.shipmentStatus !== "CANCELLED" ? "Edit packing list" : "View packing list"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => onAction(record, "pdf")}>Export PDF</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onAction(record, "excel")}>Export Excel</DropdownMenuItem>
        {access.canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete packing list
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActivePackingListsSection({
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
}: ActivePackingListsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No packing lists found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<PackingListRecord>[]>(() => [
    {
      id: "packingListNo",
      header: "Packing List No",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="whitespace-nowrap text-xs font-semibold text-slate-950 dark:text-slate-50">{packingListLabel(row.original)}</p>
          <p className="whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">{formatDay(row.original.packingDate)}</p>
        </div>
      ),
    },
    {
      id: "shipment",
      header: "Shipment / Buyer",
      cell: ({ row }) => (
        <div className="max-w-48">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200">{row.original.shipmentNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.buyerName ?? undefined}>{row.original.buyerName || "-"}</p>
        </div>
      ),
    },
    {
      id: "poStyle",
      header: "PO / Style",
      cell: ({ row }) => (
        <div className="max-w-56">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.poNos ?? undefined}>{row.original.poNos || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.styleNos ?? undefined}>{row.original.styleNos || "-"}</p>
        </div>
      ),
    },
    {
      id: "cartons",
      header: () => <span className="block text-right">Cartons</span>,
      cell: ({ row }) => <span className="block text-right text-xs tabular-nums text-slate-700 dark:text-slate-200">{formatQty(row.original.totalCartons)}</span>,
    },
    {
      id: "quantity",
      header: () => <span className="block text-right">Packed / Shipment (Pcs)</span>,
      cell: ({ row }) => (
        <span className="block text-right text-xs tabular-nums text-slate-700 dark:text-slate-200">
          {formatQty(row.original.totalQuantity)} / {formatQty(row.original.shipmentQuantity)}
        </span>
      ),
    },
    {
      id: "weights",
      header: () => <span className="block text-right">N.W. / G.W. (kg) · CBM</span>,
      cell: ({ row }) => (
        <div className="text-right">
          <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">
            {row.original.netWeight != null ? formatQty(row.original.netWeight) : "-"} / {row.original.grossWeight != null ? formatQty(row.original.grossWeight) : "-"}
          </p>
          <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{row.original.cbm != null ? formatQty(row.original.cbm) : "-"}</p>
        </div>
      ),
    },
    {
      id: "packed",
      header: "Packed",
      cell: ({ row }) => <PackedBadge record={row.original} />,
    },
    ...appAuditColumns<PackingListRecord>(),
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
          title="No packing lists found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Make the first packing list of a shipment with the New button."
                : "No packing lists are available for the selected factory."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["packingListNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        packingListNo: "h-8 py-1",
        shipment: "h-8 py-1",
        poStyle: "h-8 py-1",
        cartons: "h-8 py-1",
        quantity: "h-8 py-1",
        weights: "h-8 py-1",
        packed: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <PackingListFilters idPrefix="filterPackingList-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />
      }
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{packingListLabel(record)}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                {record.shipmentNo || "-"} · {record.buyerName || "-"}
              </p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <PackedBadge record={record} className="px-3 py-1" />
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Date: {formatDay(record.packingDate)}</p>
            <p>PO: {record.poNos || "-"} · Style: {record.styleNos || "-"}</p>
            <p>
              Cartons: {formatQty(record.totalCartons)} · {formatQty(record.totalQuantity)} / {formatQty(record.shipmentQuantity)} pcs
            </p>
            <p>
              N.W. / G.W.: {record.netWeight != null ? formatQty(record.netWeight) : "-"} / {record.grossWeight != null ? formatQty(record.grossWeight) : "-"} kg · CBM{" "}
              {record.cbm != null ? formatQty(record.cbm) : "-"}
            </p>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
