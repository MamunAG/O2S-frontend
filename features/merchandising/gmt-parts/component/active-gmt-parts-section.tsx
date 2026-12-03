"use client"

import { useMemo } from "react"
import { MoreHorizontal, Shirt } from "lucide-react"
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
  type GmtPartAccessRules,
  type GmtPartFilterValues,
  type GmtPartRecord,
  type PaginationMeta,
} from "../gmt-part.types"

type RowActionHandlers = {
  access: GmtPartAccessRules
  onEdit: (id: string) => void
  onDelete: (gmtPart: GmtPartRecord) => void
}

type ActiveGmtPartsSectionProps = RowActionHandlers & {
  data: GmtPartRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: GmtPartFilterValues
  onFilterChange: (nextValues: GmtPartFilterValues) => void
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

function getStatusLabel(gmtPart: GmtPartRecord) {
  return gmtPart.isActive === false ? "Inactive" : "Active"
}

function getStatusTone(gmtPart: GmtPartRecord) {
  return gmtPart.isActive === false ? ("outline" as const) : ("secondary" as const)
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
        <Shirt className="size-5" />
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

function RowActions({ gmtPart, access, onEdit, onDelete }: RowActionHandlers & { gmtPart: GmtPartRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onEdit(gmtPart.id)}>Edit GMT part</DropdownMenuItem> : null}
        {access.canUpdate && access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(gmtPart)}>
            Delete GMT part
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveGmtPartsSection({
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
}: ActiveGmtPartsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No GMT parts found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<GmtPartRecord>[]>(() => [
    {
      id: "partName",
      header: "GMT part",
      cell: ({ row }) => (
        <div className="pl-4">
          <div className="flex items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
              {(row.original.partName?.trim() || "?").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.partName}</p>
              {row.original.description ? (
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.description}</p>
              ) : null}
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "sortOrder",
      header: () => <span className="block text-right">Sort order</span>,
      cell: ({ row }) => <p className="text-right text-xs tabular-nums">{row.original.sortOrder ?? 0}</p>,
    },
    {
      id: "partType",
      header: "Part type",
      cell: ({ row }) =>
        row.original.isConsiderAsRib || row.original.isCollarCuffPart ? (
          <div className="flex flex-wrap gap-1">
            {row.original.isConsiderAsRib ? (
              <Badge variant="secondary" className="rounded-full px-2 py-0">Rib Part</Badge>
            ) : null}
            {row.original.isCollarCuffPart ? (
              <Badge variant="secondary" className="rounded-full px-2 py-0">Collar-Cuff Part</Badge>
            ) : null}
          </div>
        ) : (
          <span className="text-xs text-slate-400 dark:text-slate-500">-</span>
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
            <RowActions gmtPart={row.original} access={access} onEdit={onEdit} onDelete={onDelete} />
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
      title="No GMT parts found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : access.canCreate
            ? "Create the first GMT part (body, sleeve, collar, ...) to get started."
            : "No GMT part records are available for the selected organization."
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
      getRowId={(gmtPart) => gmtPart.id}
      emptyState={emptyState}
      columnClassNames={{
        partName: "h-8 py-1",
        sortOrder: "h-8 py-1",
        rib: "h-8 py-1",
        status: "h-8 py-1",
        created: "h-8 py-1",
        updated: "h-8 py-1",
        actions: "h-8 py-1",
      }}
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "filterGmtPartName",
              label: "Part name",
              kind: "text",
              value: filters.partName,
              placeholder: "Input part name",
              onValueChange: (partName) => onFilterChange({ ...filters, partName }),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(gmtPart) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">
                {(gmtPart.partName?.trim() || "?").charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{gmtPart.partName}</p>
                {gmtPart.description ? (
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">{gmtPart.description}</p>
                ) : null}
              </div>
            </div>
            {access.canUpdate || access.canDelete ? (
              <RowActions gmtPart={gmtPart} access={access} onEdit={onEdit} onDelete={onDelete} />
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(gmtPart)} className="rounded-full px-3 py-1">{getStatusLabel(gmtPart)}</Badge>
            {gmtPart.isConsiderAsRib ? <Badge variant="secondary" className="rounded-full px-3 py-1">Rib Part</Badge> : null}
            {gmtPart.isCollarCuffPart ? <Badge variant="secondary" className="rounded-full px-3 py-1">Collar-Cuff Part</Badge> : null}
            <Badge variant="outline" className="rounded-full px-3 py-1">Sort {gmtPart.sortOrder ?? 0}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Created: {formatDate(gmtPart.created_at)}</p>
          </div>
        </article>
      )}
    />
  )
}
