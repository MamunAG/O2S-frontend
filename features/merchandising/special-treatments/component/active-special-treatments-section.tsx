"use client"

import { useMemo } from "react"
import { MoreHorizontal, Sparkles } from "lucide-react"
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
  type SpecialTreatmentAccessRules,
  type SpecialTreatmentFilterValues,
  type SpecialTreatmentRecord,
  type PaginationMeta,
} from "../special-treatment.types"

const ALL_STATUS_VALUE = "__all_statuses__"

// R22: the row menu column is as narrow as its button and pinned to the right at every width.
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

type RowActionHandlers = {
  access: SpecialTreatmentAccessRules
  onEdit: (id: string) => void
  onDelete: (specialTreatment: SpecialTreatmentRecord) => void
}

type ActiveSpecialTreatmentsSectionProps = RowActionHandlers & {
  data: SpecialTreatmentRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: SpecialTreatmentFilterValues
  onFilterChange: (nextValues: SpecialTreatmentFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

function getStatusLabel(specialTreatment: SpecialTreatmentRecord) {
  return specialTreatment.isActive === false ? "Inactive" : "Active"
}

function getStatusTone(specialTreatment: SpecialTreatmentRecord) {
  return specialTreatment.isActive === false ? ("outline" as const) : ("secondary" as const)
}

function initialOf(specialTreatment: SpecialTreatmentRecord) {
  return (specialTreatment.treatment?.trim() || "?").charAt(0).toUpperCase()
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
        <Sparkles className="size-5" />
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

function RowActions({ specialTreatment, access, onEdit, onDelete }: RowActionHandlers & { specialTreatment: SpecialTreatmentRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onEdit(specialTreatment.id)}>Edit special treatment</DropdownMenuItem> : null}
        {access.canUpdate && access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(specialTreatment)}>
            Delete special treatment
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveSpecialTreatmentsSection({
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
}: ActiveSpecialTreatmentsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  const hasActions = access.canUpdate || access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No special treatments found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<SpecialTreatmentRecord>[]>(() => [
    {
      id: "treatment",
      header: "Treatment",
      cell: ({ row }) => (
        <div className="pl-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
              {initialOf(row.original)}
            </span>
            <p className="min-w-0 truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.treatment}>
              {row.original.treatment}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "code",
      header: "Code",
      cell: ({ row }) => <p className="truncate text-xs">{row.original.code || "-"}</p>,
    },
    {
      id: "sortOrder",
      header: () => <span className="block text-right">Sort order</span>,
      cell: ({ row }) => <p className="text-right text-xs tabular-nums">{row.original.sortOrder ?? 0}</p>,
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
    ...appAuditColumns<SpecialTreatmentRecord>(),
    ...(hasActions
      ? [
          {
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }) => (
              <div className="flex justify-center">
                <RowActions specialTreatment={row.original} access={access} onEdit={onEdit} onDelete={onDelete} />
              </div>
            ),
          } satisfies ColumnDef<SpecialTreatmentRecord>,
        ]
      : []),
  ], [access, hasActions, onDelete, onEdit])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
  }

  const emptyState = (
    <EmptyState
      title="No special treatments found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : access.canCreate
            ? "Create the first special treatment (wash, print, ...) to get started."
            : "No special treatment records are available for the selected organization."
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
      getRowId={(specialTreatment) => specialTreatment.id}
      emptyState={emptyState}
      columnClassNames={{
        treatment: "h-8 py-1",
        code: "h-8 py-1",
        sortOrder: "h-8 py-1",
        status: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "filterSpecialTreatmentCode",
              label: "Code",
              kind: "text",
              value: filters.code,
              placeholder: "Input code",
              onValueChange: (code) => onFilterChange({ ...filters, code }),
            },
            {
              id: "filterSpecialTreatmentTreatment",
              label: "Treatment",
              kind: "text",
              value: filters.treatment,
              placeholder: "Input treatment",
              onValueChange: (treatment) => onFilterChange({ ...filters, treatment }),
            },
            {
              id: "filterSpecialTreatmentStatus",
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
      renderMobileItem={(specialTreatment) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">
                {initialOf(specialTreatment)}
              </span>
              <p className="min-w-0 truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{specialTreatment.treatment}</p>
            </div>
            {hasActions ? (
              <RowActions specialTreatment={specialTreatment} access={access} onEdit={onEdit} onDelete={onDelete} />
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(specialTreatment)} className="rounded-full px-3 py-1">{getStatusLabel(specialTreatment)}</Badge>
            {specialTreatment.code ? <Badge variant="outline" className="rounded-full px-3 py-1">{specialTreatment.code}</Badge> : null}
            <Badge variant="outline" className="rounded-full px-3 py-1">Sort {specialTreatment.sortOrder ?? 0}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={specialTreatment} />
          </div>
        </article>
      )}
    />
  )
}
