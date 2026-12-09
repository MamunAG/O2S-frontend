"use client"

import { useMemo } from "react"
import { MoreHorizontal, Trash2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines, formatAuditDateTime } from "@/components/app-audit-columns"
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
  formatDay,
  formatQty,
  type PaginationMeta,
  type ShipmentAccessRules,
  type ShipmentFilterValues,
  type ShipmentRecord,
} from "../shipment.types"
import { shipmentLabel, ShipmentStatusBadge } from "./active-shipments-section"
import { ShipmentFilters, type ShipmentFilterLoaders } from "./shipment-filters"

export type DeletedShipmentActionMode = "restore" | "permanent"

type DeletedShipmentsSectionProps = {
  data: ShipmentRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: ShipmentFilterValues
  loaders: ShipmentFilterLoaders
  access: ShipmentAccessRules
  onFilterChange: (next: ShipmentFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (record: ShipmentRecord, mode: DeletedShipmentActionMode) => void
}

const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

function getDeletedByLabel(record: ShipmentRecord) {
  const user = record.deletedByName?.trim() || ""
  return user ? `Deleted by ${user}` : "Deleted item"
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <Trash2 className="size-5" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
    </div>
  )
}

// Restore and Delete permanently both need Delete, as the API's restore / permanent routes do.
function RowActions({
  record,
  onOpenAction,
}: {
  record: ShipmentRecord
  onOpenAction: DeletedShipmentsSectionProps["onOpenAction"]
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open deleted shipment actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onOpenAction(record, "restore")}>Restore shipment</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(record, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedShipmentsSection({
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
  onOpenAction,
}: DeletedShipmentsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  const hasActions = access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted shipments found"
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
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{shipmentLabel(row.original)}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.buyerName || "-"}</p>
        </div>
      ),
    },
    {
      id: "plannedExFactory",
      header: "Planned Ex-Factory",
      cell: ({ row }) => <span className="text-xs text-slate-700 dark:text-slate-200">{formatDay(row.original.plannedExFactoryDate)}</span>,
    },
    {
      id: "quantity",
      header: () => <span className="block text-right">Qty (Pcs)</span>,
      cell: ({ row }) => (
        <span className="block text-right text-xs tabular-nums text-slate-700 dark:text-slate-200">{formatQty(row.original.totalQuantity)}</span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <ShipmentStatusBadge status={row.original.status} />,
    },
    ...appAuditColumns<ShipmentRecord>(),
    {
      id: "deleted",
      header: "Deleted At",
      cell: ({ row }) => (
        <div>
          <p className="text-xs text-slate-700 dark:text-slate-200">{formatAuditDateTime(row.original.deletedDate)}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{getDeletedByLabel(row.original)}</p>
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) =>
        hasActions ? (
          <div className="flex justify-center">
            <RowActions record={row.original} onOpenAction={onOpenAction} />
          </div>
        ) : null,
    },
  ], [hasActions, onOpenAction])

  return (
    <AppDataSection
      title="Deleted shipments"
      collapsible
      defaultCollapsed
      headerBadges={
        <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-[11px]">
          {meta?.total ?? data.length} deleted
        </Badge>
      }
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
      leadingColumnIds={["shipmentNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        shipmentNo: "h-8 py-1",
        plannedExFactory: "h-8 py-1",
        quantity: "h-8 py-1",
        status: "h-8 py-1",
        deleted: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      emptyState={
        <EmptyState
          title="No deleted shipments found"
          description={filtersActive ? "Try clearing or relaxing the current filters." : "Deleted shipments will appear here."}
        />
      }
      filters={
        <ShipmentFilters
          idPrefix="deletedShipment-"
          filters={filters}
          loaders={loaders}
          onFilterChange={onFilterChange}
          onReset={() => {
            onFilterChange(EMPTY_FILTERS)
            onPageChange(1)
          }}
        />
      }
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{shipmentLabel(record)}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{record.buyerName || "-"}</p>
            </div>
            {hasActions ? <RowActions record={record} onOpenAction={onOpenAction} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <ShipmentStatusBadge status={record.status} className="px-3 py-1" />
            <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Planned Ex-Factory: {formatDay(record.plannedExFactoryDate)}</p>
            <p>Quantity: {formatQty(record.totalQuantity)} pcs</p>
            <AppAuditLines record={record} />
            <p>Deleted At: {formatAuditDateTime(record.deletedDate)}</p>
            <p>{getDeletedByLabel(record)}</p>
          </div>
        </article>
      )}
    />
  )
}
