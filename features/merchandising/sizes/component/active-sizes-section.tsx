"use client"

import { useMemo } from "react"
import { MoreHorizontal, Ruler } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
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
  type SizeAccessRules,
  type SizeFilterValues,
  type SizeRecord,
  type PaginationMeta,
} from "../size.types"

type RowActionHandlers = {
  access: SizeAccessRules
  onEdit: (id: string) => void
  onDelete: (size: SizeRecord) => void
}

type ActiveSizesSectionProps = RowActionHandlers & {
  data: SizeRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: SizeFilterValues
  onFilterChange: (nextValues: SizeFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

function formatDate(value?: string | null) {
  if (!value) return "Not available"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(parsed)
}

function getUserLabel(user?: { name?: string | null } | null, fallback?: string | null) {
  return user?.name?.trim() || fallback?.trim() || ""
}

function getStatusLabel(size: SizeRecord) {
  if (size.deleted_at) return "Deleted"
  return size.isActive === false ? "Inactive" : "Active"
}

function getStatusTone(size: SizeRecord) {
  if (size.deleted_at) return "destructive" as const
  return size.isActive === false ? ("outline" as const) : ("secondary" as const)
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string
  description: string
  actionLabel: string
  /** Leave out for a state without a button. */
  onAction?: () => void
}) {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <Ruler className="size-5" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
      {onAction ? (
        <Button type="button" onClick={onAction} className="mt-6 rounded-xl">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

function RowActions({ size, access, onEdit, onDelete }: RowActionHandlers & { size: SizeRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onEdit(size.id)}>Edit size</DropdownMenuItem> : null}
        {access.canUpdate && access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(size)}>
            Delete size
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveSizesSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  access,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onEdit,
  onDelete,
}: ActiveSizesSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No sizes found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<SizeRecord>[]>(() => [
    {
      id: "name",
      header: "Size",
      cell: ({ row }) => (
        <div className="pl-4">
          <div className="flex items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
              {(row.original.sizeName?.trim() || "?").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.sizeName}</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "serialNo",
      header: "Serial no",
      cell: ({ row }) => (
        <p className="text-xs text-slate-700 tabular-nums dark:text-slate-200">{row.original.serialNo ?? "-"}</p>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={getStatusTone(row.original)} className="rounded-full px-2 py-0">
          {getStatusLabel(row.original)}
        </Badge>
      ),
    },
    {
      id: "created",
      header: "Created",
      cell: ({ row }) => {
        const creator = getUserLabel(row.original.created_by_user, row.original.created_by_id)
        return (
          <div>
            <p className="text-xs text-slate-700 dark:text-slate-200">{formatDate(row.original.created_at)}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {creator ? `Created by ${creator}` : "No creator metadata"}
            </p>
          </div>
        )
      },
    },
    {
      id: "updated",
      header: "Updated",
      cell: ({ row }) => {
        if (!row.original.updated_by_id && !row.original.updated_by_user) {
          return <p className="text-xs text-slate-500 dark:text-slate-400">Not edited yet</p>
        }

        const editor = getUserLabel(row.original.updated_by_user, row.original.updated_by_id)
        return (
          <div>
            <p className="text-xs text-slate-700 dark:text-slate-200">{formatDate(row.original.updated_at)}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {editor ? `Updated by ${editor}` : "No editor metadata"}
            </p>
          </div>
        )
      },
    },
    {
      id: "actions",
      header: () => <span className="pr-4">Actions</span>,
      cell: ({ row }) =>
        access.canUpdate || access.canDelete ? (
          <div className="pr-4 text-right">
            <RowActions size={row.original} access={access} onEdit={onEdit} onDelete={onDelete} />
          </div>
        ) : (
          <div className="pr-4 text-right text-xs text-slate-400 dark:text-slate-500">No actions</div>
        ),
    },
  ], [access, onDelete, onEdit])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  const emptyState = (
    <EmptyState
      title="No sizes found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : access.canCreate
            ? "Create the first merchandising size to get started."
            : "No size records are available for the selected organization."
      }
      actionLabel="Reset"
      onAction={filtersActive ? clearFilters : undefined}
    />
  )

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
      getRowId={(size) => size.id}
      emptyState={emptyState}
      columnClassNames={{
        name: "h-8 py-1",
        serialNo: "h-8 py-1 pr-6 text-right",
        status: "h-8 py-1",
        created: "h-8 py-1",
        updated: "h-8 py-1",
        actions: "h-8 py-1",
      }}
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "filterSizeName",
              label: "Size name",
              kind: "text",
              value: filters.sizeName,
              placeholder: "Input size name",
              onValueChange: (sizeName) => onFilterChange({ ...filters, sizeName }),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(size) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">
                {(size.sizeName?.trim() || "?").charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{size.sizeName}</p>
              </div>
            </div>
            {access.canUpdate || access.canDelete ? (
              <RowActions size={size} access={access} onEdit={onEdit} onDelete={onDelete} />
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(size)} className="rounded-full px-3 py-1">{getStatusLabel(size)}</Badge>
            {size.serialNo != null ? (
              <Badge variant="outline" className="rounded-full px-3 py-1">Serial no {size.serialNo}</Badge>
            ) : null}
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Created: {formatDate(size.created_at)}</p>
            <p>
              {size.updated_by_id || size.updated_by_user ? `Updated: ${formatDate(size.updated_at)}` : "Not edited yet"}
            </p>
          </div>
        </article>
      )}
    />
  )
}
