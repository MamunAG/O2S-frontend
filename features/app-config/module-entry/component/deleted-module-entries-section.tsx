"use client"

import { useMemo } from "react"
import { MoreHorizontal, Trash2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines, formatAuditDateTime } from "@/components/app-audit-columns"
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
  type ModuleEntryAccessRules,
  type ModuleEntryFilterValues,
  type ModuleEntryRecord,
  type PaginationMeta,
} from "../module-entry.types"

const ALL_STATUS_VALUE = "__all_statuses__"

export type DeletedModuleEntryActionMode = "restore" | "permanent"

type DeletedModuleEntriesSectionProps = {
  data: ModuleEntryRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: ModuleEntryFilterValues
  access: ModuleEntryAccessRules
  onFilterChange: (nextValues: ModuleEntryFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (moduleEntry: ModuleEntryRecord, mode: DeletedModuleEntryActionMode) => void
}

function getDeletedByLabel(moduleEntry: ModuleEntryRecord) {
  const user = moduleEntry.deleted_by_user?.name?.trim() || moduleEntry.deleted_by_id?.trim() || ""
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

function RowActions({
  moduleEntry,
  onOpenAction,
}: {
  moduleEntry: ModuleEntryRecord
  onOpenAction: (moduleEntry: ModuleEntryRecord, mode: DeletedModuleEntryActionMode) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open deleted item actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onOpenAction(moduleEntry, "restore")}>Restore module entry</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(moduleEntry, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedModuleEntriesSection({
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
  onOpenAction,
}: DeletedModuleEntriesSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  // The API asks for Delete on the Module entry menu for both restore and permanent delete.
  const canAct = access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted module entries found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<ModuleEntryRecord>[]>(() => [
    {
      id: "moduleEntry",
      header: "Module",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.moduleName}>
            {row.original.moduleName}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.moduleKey}</p>
        </div>
      ),
    },
    {
      id: "displayOrder",
      header: "Order",
      cell: ({ row }) => (
        <p className="text-xs text-slate-700 tabular-nums dark:text-slate-200">{row.original.displayOrder}</p>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={row.original.isActive ? "secondary" : "outline"} className="rounded-full px-2 py-0">
          {row.original.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    ...appAuditColumns<ModuleEntryRecord>(),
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
      header: () => <span className="pr-4">Actions</span>,
      cell: ({ row }) =>
        canAct ? (
          <div className="pr-4 text-right">
            <RowActions moduleEntry={row.original} onOpenAction={onOpenAction} />
          </div>
        ) : (
          <div className="pr-4 text-right text-xs text-slate-400 dark:text-slate-500">No actions</div>
        ),
    },
  ], [canAct, onOpenAction])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  const emptyState = (
    <EmptyState
      title="No deleted module entries found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : "Soft deleted module entries will appear here when users remove them."
      }
    />
  )

  return (
    <AppDataSection
      title="Deleted module entries"
      collapsible
      defaultCollapsed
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
      getRowId={(moduleEntry) => moduleEntry.id}
      emptyState={emptyState}
      mobileSkeletonClassName="h-28 rounded-2xl"
      columnClassNames={{
        moduleEntry: "h-8 py-1",
        displayOrder: "h-8 py-1 pr-6 text-right",
        status: "h-8 py-1",
        deleted: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: "h-8 py-1",
      }}
      headerBadges={
        <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-[11px]">
          {meta?.total ?? data.length} deleted
        </Badge>
      }
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "deletedModuleEntryName",
              label: "Module name",
              kind: "text",
              value: filters.moduleName,
              placeholder: "Input module name",
              onValueChange: (moduleName) => onFilterChange({ ...filters, moduleName }),
            },
            {
              id: "deletedModuleEntryStatus",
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
      renderMobileItem={(moduleEntry) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{moduleEntry.moduleName}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{moduleEntry.moduleKey}</p>
            </div>
            {canAct ? <RowActions moduleEntry={moduleEntry} onOpenAction={onOpenAction} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">Order {moduleEntry.displayOrder}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={moduleEntry} />
            <p>Deleted At: {formatAuditDateTime(moduleEntry.deleted_at)}</p>
            <p>{getDeletedByLabel(moduleEntry)}</p>
          </div>
        </article>
      )}
    />
  )
}
