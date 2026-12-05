"use client"

import { useMemo } from "react"
import { Layers, MoreHorizontal } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines } from "@/components/app-audit-columns"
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
  type FabricSourceAccessRules,
  type FabricSourceFilterValues,
  type FabricSourceRecord,
  type PaginationMeta,
} from "../fabric-source.types"

const ALL_STATUS_VALUE = "__all_statuses__"

// R22: the row menu column is as narrow as its button and pinned to the right at every width.
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

type RowActionHandlers = {
  access: FabricSourceAccessRules
  onEdit: (id: string) => void
  onDelete: (fabricSource: FabricSourceRecord) => void
}

type ActiveFabricSourcesSectionProps = RowActionHandlers & {
  data: FabricSourceRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: FabricSourceFilterValues
  onFilterChange: (nextValues: FabricSourceFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

function getStatusLabel(fabricSource: FabricSourceRecord) {
  return fabricSource.isActive === false ? "Inactive" : "Active"
}

function getStatusTone(fabricSource: FabricSourceRecord) {
  return fabricSource.isActive === false ? ("outline" as const) : ("secondary" as const)
}

function initialOf(fabricSource: FabricSourceRecord) {
  return (fabricSource.name?.trim() || "?").charAt(0).toUpperCase()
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
        <Layers className="size-5" />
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

function RowActions({ fabricSource, access, onEdit, onDelete }: RowActionHandlers & { fabricSource: FabricSourceRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onEdit(fabricSource.id)}>Edit fabric source</DropdownMenuItem> : null}
        {access.canUpdate && access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(fabricSource)}>
            Delete fabric source
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveFabricSourcesSection({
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
}: ActiveFabricSourcesSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  const hasActions = access.canUpdate || access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No fabric sources found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<FabricSourceRecord>[]>(() => [
    {
      id: "name",
      header: "Fabric source",
      cell: ({ row }) => (
        <div className="pl-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
              {initialOf(row.original)}
            </span>
            <p className="min-w-0 truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.name}>
              {row.original.name}
            </p>
          </div>
        </div>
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
    ...appAuditColumns<FabricSourceRecord>(),
    ...(hasActions
      ? [
          {
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }) => (
              <div className="flex justify-center">
                <RowActions fabricSource={row.original} access={access} onEdit={onEdit} onDelete={onDelete} />
              </div>
            ),
          } satisfies ColumnDef<FabricSourceRecord>,
        ]
      : []),
  ], [access, hasActions, onDelete, onEdit])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
  }

  const emptyState = (
    <EmptyState
      title="No fabric sources found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : access.canCreate
            ? "Create the first fabric source (in-house, local purchase, import, ...) to get started."
            : "No fabric source records are available for the selected organization."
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
      getRowId={(fabricSource) => fabricSource.id}
      emptyState={emptyState}
      columnClassNames={{
        name: "h-8 py-1",
        status: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "filterFabricSourceName",
              label: "Fabric source",
              kind: "text",
              value: filters.name,
              placeholder: "Input fabric source",
              onValueChange: (name) => onFilterChange({ ...filters, name }),
            },
            {
              id: "filterFabricSourceStatus",
              label: "Status",
              kind: "select",
              value: filters.isActive || ALL_STATUS_VALUE,
              placeholder: "All statuses",
              options: [
                { value: ALL_STATUS_VALUE, label: "All statuses" },
                { value: "true", label: "Active" },
                { value: "false", label: "Inactive" },
              ],
              onValueChange: (value) => onFilterChange({ ...filters, isActive: value === ALL_STATUS_VALUE ? "" : value }),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(fabricSource) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">
                {initialOf(fabricSource)}
              </span>
              <p className="min-w-0 truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{fabricSource.name}</p>
            </div>
            {hasActions ? (
              <RowActions fabricSource={fabricSource} access={access} onEdit={onEdit} onDelete={onDelete} />
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(fabricSource)} className="rounded-full px-3 py-1">{getStatusLabel(fabricSource)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={fabricSource} />
          </div>
        </article>
      )}
    />
  )
}
