"use client"

import { useMemo } from "react"
import { MoreHorizontal, Trash2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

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
import { formatDay, getBuyerLabel, getJobLabel, getPoLabel, getSupplierLabel } from "./active-order-placements-section"
import { OrderPlacementFilters, type OrderPlacementOptionLoader } from "./order-placement-filters"

export type DeletedOrderPlacementActionMode = "restore" | "permanent"

type DeletedOrderPlacementsSectionProps = {
  data: OrderPlacementRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: OrderPlacementFilterValues
  access: OrderPlacementAccessRules
  loadBuyerOptions: OrderPlacementOptionLoader
  loadJobOptions: OrderPlacementOptionLoader
  loadCurrencyOptions: OrderPlacementOptionLoader
  loadSupplierOptions: OrderPlacementOptionLoader
  onFilterChange: (next: OrderPlacementFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (record: OrderPlacementRecord, mode: DeletedOrderPlacementActionMode) => void
}

const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

function formatDateTime(value?: string | null) {
  if (!value) return "Not available"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10)
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(parsed)
}

function getDeletedByLabel(record: OrderPlacementRecord) {
  const user = record.deleted_by_user?.name?.trim() || record.deleted_by_id?.trim() || ""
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
  record: OrderPlacementRecord
  onOpenAction: DeletedOrderPlacementsSectionProps["onOpenAction"]
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open deleted order placement actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onOpenAction(record, "restore")}>Restore placement</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(record, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedOrderPlacementsSection({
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
  onOpenAction,
}: DeletedOrderPlacementsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  const hasActions = access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted order placements found"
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
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{getJobLabel(row.original)}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">PO: {getPoLabel(row.original)}</p>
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
      id: "placementDate",
      header: "Placement",
      cell: ({ row }) => <span className="text-xs text-slate-700 dark:text-slate-200">{formatDay(row.original.placementDate)}</span>,
    },
    {
      id: "deleted",
      header: "Deleted",
      cell: ({ row }) => (
        <div>
          <p className="text-xs text-slate-700 dark:text-slate-200">{formatDateTime(row.original.deleted_at)}</p>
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
      title="Deleted order placements"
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
      leadingColumnIds={["job"]}
      columnClassNames={{
        job: "h-8 py-1",
        buyer: "h-8 py-1",
        factory: "h-8 py-1",
        placementDate: "h-8 py-1",
        deleted: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      emptyState={
        <EmptyState
          title="No deleted order placements found"
          description={
            filtersActive ? "Try clearing or relaxing the current filters." : "Soft deleted placements will appear here when users remove them."
          }
        />
      }
      filters={
        <OrderPlacementFilters
          idPrefix="deletedPlacement-"
          filters={filters}
          loadBuyerOptions={loadBuyerOptions}
          loadJobOptions={loadJobOptions}
          loadCurrencyOptions={loadCurrencyOptions}
          loadSupplierOptions={loadSupplierOptions}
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
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{getJobLabel(record)}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">PO: {getPoLabel(record)}</p>
              <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{getSupplierLabel(record)}</p>
            </div>
            {hasActions ? <RowActions record={record} onOpenAction={onOpenAction} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{getBuyerLabel(record)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Placement: {formatDay(record.placementDate)}</p>
            <p>Deleted: {formatDateTime(record.deleted_at)}</p>
            <p>{getDeletedByLabel(record)}</p>
          </div>
        </article>
      )}
    />
  )
}
