"use client"

import { useMemo } from "react"
import { Bell, CalendarRange, MoreHorizontal } from "lucide-react"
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
import { ReminderCountCell } from "@/features/reminders/component/record-reminders-dialog"
import type { ReminderCount } from "@/features/reminders/reminders.types"

import { renderTnaRelationFormula } from "../tna-formula.utils"
import { EMPTY_FILTERS, type PaginationMeta, type TnaAccessRules, type TnaFilterValues, type TnaRecord } from "../tna.types"
import { TnaFilters, type TnaJobOptionLoader, type TnaOptionLoader } from "./tna-filters"

type RowActionHandlers = {
  access: TnaAccessRules
  onEdit: (id: string) => void
  onDelete: (record: TnaRecord) => void
  /** The signed-in user's own reminders on the TNA's tasks (anyone who can open the list may set them). */
  onSetReminder: (record: TnaRecord) => void
}

type ActiveTnaSectionProps = RowActionHandlers & {
  data: TnaRecord[]
  /** The caller's reminders per TNA id (the Reminders column). */
  reminderCounts: Record<string, ReminderCount>
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: TnaFilterValues
  loadBuyerOptions: TnaOptionLoader
  loadJobOptions: TnaJobOptionLoader
  onFilterChange: (next: TnaFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

// The row menu is pinned to the right at every width, so it is always in reach (R22).
export const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

export function getBuyerLabel(record: TnaRecord) {
  return record.buyer?.displayName?.trim() || record.buyer?.name?.trim() || "No buyer"
}

export function getJobLabel(record: TnaRecord) {
  return record.job?.jobNo?.trim() || "No job"
}

export function getLeadTime(record: TnaRecord) {
  return Number(record.leadTime ?? 0)
}

function getTaskCount(record: TnaRecord) {
  return record.tnaDetails?.length ?? 0
}

function getTaskCountLabel(record: TnaRecord) {
  const count = getTaskCount(record)
  return `${count} task row${count === 1 ? "" : "s"}`
}

function getFirstFormulaLabel(record: TnaRecord) {
  const formula = record.tnaDetails?.[0]?.relationFormula?.trim()
  if (!formula) return "No formula"

  const taskLabelsById = (record.tnaDetails ?? []).reduce<Record<string, string>>((labels, detail) => {
    labels[detail.taskId] = detail.task?.name?.trim() || detail.taskId
    return labels
  }, {})

  return renderTnaRelationFormula(formula, taskLabelsById)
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
    <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <CalendarRange className="size-5" />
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

function RowActions({ record, access, onEdit, onDelete, onSetReminder }: RowActionHandlers & { record: TnaRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onSetReminder(record)}>
          <Bell className="size-3.5" />
          Set reminder
        </DropdownMenuItem>
        {access.canUpdate || access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onEdit(record.id)}>Edit TNA</DropdownMenuItem> : null}
        {access.canUpdate && access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(record)}>
            Delete TNA
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveTnaSection({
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
  onEdit,
  onDelete,
  onSetReminder,
  reminderCounts,
}: ActiveTnaSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No TNA records found"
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
    {
      id: "details",
      header: "Details",
      cell: ({ row }) => (
        <div>
          <p className="text-xs text-slate-700 dark:text-slate-200">{getTaskCountLabel(row.original)}</p>
          <p className="max-w-72 truncate text-[11px] text-slate-500 dark:text-slate-400">{getFirstFormulaLabel(row.original)}</p>
        </div>
      ),
    },
    {
      // the signed-in user's own reminders on the TNA's tasks: pending count, a click lists them and sets new ones
      id: "reminders",
      header: "Reminders",
      cell: ({ row }) => (
        <ReminderCountCell
          count={reminderCounts[row.original.id]}
          label={`the TNA of ${getJobLabel(row.original)}`}
          onOpen={() => onSetReminder(row.original)}
        />
      ),
    },
    ...appAuditColumns<TnaRecord>(),
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <RowActions record={row.original} access={access} onEdit={onEdit} onDelete={onDelete} onSetReminder={onSetReminder} />
        </div>
      ),
    },
  ], [access, onDelete, onEdit, onSetReminder, reminderCounts])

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
          title="No TNA records found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Create the first TNA record to get started."
                : "No TNA records are available for the selected organization."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["tna"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        tna: "h-8 py-1",
        leadTime: "h-8 py-1",
        details: "h-8 py-1",
        reminders: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <TnaFilters
          idPrefix="filterTna-"
          filters={filters}
          loadBuyerOptions={loadBuyerOptions}
          loadJobOptions={loadJobOptions}
          onFilterChange={onFilterChange}
          onReset={clearFilters}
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
            <RowActions record={record} access={access} onEdit={onEdit} onDelete={onDelete} onSetReminder={onSetReminder} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="secondary" className="rounded-full px-3 py-1">{getTaskCountLabel(record)}</Badge>
            <Badge variant="outline" className="max-w-full truncate rounded-full px-3 py-1">{getFirstFormulaLabel(record)}</Badge>
          </div>
          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span>Reminders:</span>
              <ReminderCountCell
                count={reminderCounts[record.id]}
                label={`the TNA of ${getJobLabel(record)}`}
                onOpen={() => onSetReminder(record)}
              />
            </div>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
