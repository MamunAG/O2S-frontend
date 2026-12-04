"use client"

import { useMemo } from "react"
import { MoreHorizontal } from "lucide-react"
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

import { EMPTY_FILTERS, type PaginationMeta, type TnaAccessRules, type TnaFilterValues, type TnaRecord } from "../tna.types"
import { EmptyState, getBuyerLabel, getJobLabel, getLeadTime, PINNED_ACTIONS_CLASS } from "./active-tna-section"
import { TnaFilters, type TnaJobOptionLoader, type TnaOptionLoader } from "./tna-filters"

export type DeletedTnaActionMode = "restore" | "permanent"

type DeletedTnaSectionProps = {
  data: TnaRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: TnaFilterValues
  access: TnaAccessRules
  loadBuyerOptions: TnaOptionLoader
  loadJobOptions: TnaJobOptionLoader
  onFilterChange: (next: TnaFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (record: TnaRecord, mode: DeletedTnaActionMode) => void
}

function getDeletedByLabel(record: TnaRecord) {
  const user = record.deleted_by_user?.name?.trim() || record.deleted_by_id?.trim() || ""
  return user ? `Deleted by ${user}` : "Deleted item"
}

// Restore and Delete permanently both need Delete, as the API's restore / permanent routes do.
function RowActions({ record, onOpenAction }: { record: TnaRecord; onOpenAction: DeletedTnaSectionProps["onOpenAction"] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open deleted TNA actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onOpenAction(record, "restore")}>Restore TNA</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(record, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedTnaSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  access,
  loadBuyerOptions,
  loadJobOptions,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onOpenAction,
}: DeletedTnaSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  const hasActions = access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted TNA records found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<TnaRecord>[]>(() => [
    {
      id: "tna",
      header: "TNA",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{getBuyerLabel(row.original)}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">Job: {getJobLabel(row.original)}</p>
        </div>
      ),
    },
    {
      id: "leadTime",
      header: "Lead Time",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{getLeadTime(row.original)}</span>,
    },
    ...appAuditColumns<TnaRecord>(),
    {
      id: "deleted",
      header: "Deleted At",
      cell: ({ row }) => (
        <div>
          <p className="text-xs text-slate-700 dark:text-slate-200">{formatAuditDateTime(row.original.deleted_at)}</p>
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
      title="Deleted TNA"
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
      leadingColumnIds={["tna"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        tna: "h-8 py-1",
        leadTime: "h-8 py-1",
        deleted: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      emptyState={
        <EmptyState
          title="No deleted TNA records found"
          description={
            filtersActive ? "Try clearing or relaxing the current filters." : "Soft deleted TNA records will appear here when users remove them."
          }
        />
      }
      filters={
        <TnaFilters
          idPrefix="deletedTna-"
          filters={filters}
          loadBuyerOptions={loadBuyerOptions}
          loadJobOptions={loadJobOptions}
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
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{getBuyerLabel(record)}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{getJobLabel(record)}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Lead time: {getLeadTime(record)}</p>
            </div>
            {hasActions ? <RowActions record={record} onOpenAction={onOpenAction} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{formatAuditDateTime(record.deleted_at)}</Badge>
          </div>

          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={record} />
            <p>{getDeletedByLabel(record)}</p>
          </div>
        </article>
      )}
    />
  )
}
