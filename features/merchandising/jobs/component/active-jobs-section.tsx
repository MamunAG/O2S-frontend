"use client"

import { useMemo } from "react"
import { Bell, BriefcaseBusiness, MoreHorizontal } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines } from "@/components/app-audit-columns"
import { AppDataSection } from "@/components/app-data-section"
import { Badge } from "@/components/ui/badge"
import { PINNED_ACTIONS_CLASS } from "@/features/merchandising/payments/component/payment-common"
import { ReminderCountCell } from "@/features/reminders/component/record-reminders-dialog"
import type { ReminderCount } from "@/features/reminders/reminders.types"

import { JobConfirmedBadge } from "./job-confirmation-section"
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
  type JobAccessRules,
  type JobFilterValues,
  type JobRecord,
  type PaginationMeta,
} from "../job.types"
import { JobFilters, type JobOptionLoader } from "./job-filters"

type RowActionHandlers = {
  access: JobAccessRules
  onEdit: (id: string) => void
  onDelete: (job: JobRecord) => void
  onOpenPoSummary: (job: JobRecord) => void
  /** The signed-in user's own reminders on the job (any user who can open the list may set them). */
  onSetReminder: (job: JobRecord) => void
}

type ActiveJobsSectionProps = RowActionHandlers & {
  data: JobRecord[]
  /** The caller's reminders per job id (the Reminders column). */
  reminderCounts: Record<string, ReminderCount>
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: JobFilterValues
  loadCompanyOptions: JobOptionLoader
  loadBuyerOptions: JobOptionLoader
  loadEmployeeOptions: JobOptionLoader
  loadSeasonOptions: JobOptionLoader
  loadTeamOptions: JobOptionLoader
  onFilterChange: (next: JobFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

export function getCompanyLabel(job: JobRecord) {
  return job.company?.displayName?.trim() || job.company?.name?.trim() || "No company"
}

export function getBuyerLabel(job: JobRecord) {
  return job.buyer?.displayName?.trim() || job.buyer?.name?.trim() || "No buyer"
}

/** The buyer, with its merchandiser team (M-20) under it. */
export function BuyerCell({ job }: { job: JobRecord }) {
  return (
    <div className="max-w-48">
      <p className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">{getBuyerLabel(job)}</p>
      {job.merchandiserTeamName ? (
        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={`Merchandiser team: ${job.merchandiserTeamName}`}>
          {job.merchandiserTeamName}
        </p>
      ) : null}
    </div>
  )
}

export function getPoLabel(job: JobRecord) {
  const values = (job.jobDetails ?? [])
    .map((detail) => detail.purchaseOrder?.pono?.trim())
    .filter((value): value is string => Boolean(value))
  return values.length ? [...new Set(values)].join(", ") : "No PO"
}

function formatDate(value?: string | null) {
  if (!value) return "Not available"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10)
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(parsed)
}

function getStatusLabel(job: JobRecord) {
  if (job.deleted_at) return "Deleted"
  return job.isActive === false ? "Inactive" : "Active"
}

function getStatusTone(job: JobRecord) {
  if (job.deleted_at) return "destructive" as const
  return job.isActive === false ? ("outline" as const) : ("secondary" as const)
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
        <BriefcaseBusiness className="size-5" />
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

function RowActions({ job, access, onEdit, onDelete, onOpenPoSummary, onSetReminder }: RowActionHandlers & { job: JobRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onOpenPoSummary(job)}>PO Summary</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onSetReminder(job)}>
          <Bell className="size-3.5" />
          Set reminder
        </DropdownMenuItem>
        {access.canUpdate || access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onEdit(job.id)}>Edit job</DropdownMenuItem> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(job)}>
            Delete job
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveJobsSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  access,
  loadCompanyOptions,
  loadBuyerOptions,
  loadEmployeeOptions,
  loadSeasonOptions,
  loadTeamOptions,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onEdit,
  onDelete,
  onOpenPoSummary,
  onSetReminder,
  reminderCounts,
}: ActiveJobsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No jobs found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<JobRecord>[]>(() => [
    {
      id: "jobNo",
      header: "Job No",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="whitespace-nowrap text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.jobNo || "-"}</p>
        </div>
      ),
    },
    {
      id: "po",
      header: "PO",
      cell: ({ row }) => <p className="max-w-56 truncate text-xs font-semibold">{getPoLabel(row.original)}</p>,
    },
    {
      id: "company",
      header: "Company",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{getCompanyLabel(row.original)}</span>,
    },
    {
      id: "buyer",
      header: "Buyer",
      cell: ({ row }) => <BuyerCell job={row.original} />,
    },
    {
      id: "orderType",
      header: "Order Type",
      cell: ({ row }) => <span className="text-xs">{row.original.ordertype ?? "-"}</span>,
    },
    {
      id: "quantity",
      header: () => <span className="block text-right">Qty</span>,
      cell: ({ row }) => <span className="block text-right text-xs">{Number(row.original.totalPoQty ?? 0)}</span>,
    },
    {
      id: "details",
      header: () => <span className="block text-right">Details</span>,
      cell: ({ row }) => <span className="block text-right text-xs">{row.original.jobDetails?.length ?? 0}</span>,
    },
    {
      id: "received",
      header: "Received",
      cell: ({ row }) => <span className="text-xs">{formatDate(row.original.poReceiveDate)}</span>,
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
      // M-13: the buyer's order confirmation and the amendment in force.
      id: "confirmed",
      header: "Order",
      cell: ({ row }) => (
        <div className="min-w-0">
          <JobConfirmedBadge job={row.original} />
          {row.original.isConfirmed ? (
            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
              {formatDate(row.original.amendmentNo ? row.original.lastAmendmentDate : row.original.confirmedDate)}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      // the signed-in user's own reminders on the job: pending count, a click lists them and sets new ones
      id: "reminders",
      header: "Reminders",
      cell: ({ row }) => (
        <ReminderCountCell
          count={reminderCounts[row.original.id]}
          label={row.original.jobNo || "the job"}
          onOpen={() => onSetReminder(row.original)}
        />
      ),
    },
    ...appAuditColumns<JobRecord>(),
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <RowActions job={row.original} access={access} onEdit={onEdit} onDelete={onDelete} onOpenPoSummary={onOpenPoSummary} onSetReminder={onSetReminder} />
        </div>
      ),
    },
  ], [access, onDelete, onEdit, onOpenPoSummary, onSetReminder, reminderCounts])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  const emptyState = (
    <EmptyState
      title="No jobs found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : access.canCreate
            ? "Create the first job to get started."
            : "No job records are available for the selected organization."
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
      getRowId={(job) => job.id}
      emptyState={emptyState}
      leadingColumnIds={["jobNo"]}
      columnClassNames={{
        jobNo: "h-8 py-1",
        po: "h-8 py-1",
        company: "h-8 py-1",
        buyer: "h-8 py-1",
        orderType: "h-8 py-1",
        quantity: "h-8 py-1",
        details: "h-8 py-1",
        received: "h-8 py-1",
        status: "h-8 py-1",
        confirmed: "h-8 py-1",
        reminders: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <JobFilters
          idPrefix="filterJob-"
          filters={filters}
          loadCompanyOptions={loadCompanyOptions}
          loadBuyerOptions={loadBuyerOptions}
          loadEmployeeOptions={loadEmployeeOptions}
          loadSeasonOptions={loadSeasonOptions}
          loadTeamOptions={loadTeamOptions}
          onFilterChange={onFilterChange}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(job) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{job.jobNo || "No job no"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">PO: {getPoLabel(job)}</p>
              <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{getCompanyLabel(job)}</p>
            </div>
            <RowActions job={job} access={access} onEdit={onEdit} onDelete={onDelete} onOpenPoSummary={onOpenPoSummary} onSetReminder={onSetReminder} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(job)} className="rounded-full px-3 py-1">{getStatusLabel(job)}</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{getBuyerLabel(job)}</Badge>
            {job.ordertype ? <Badge variant="outline" className="rounded-full px-3 py-1">{job.ordertype}</Badge> : null}
            <JobConfirmedBadge job={job} className="px-3 py-1" />
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Qty: {Number(job.totalPoQty ?? 0)}</p>
            <p>Details: {job.jobDetails?.length ?? 0}</p>
            <p>Received: {formatDate(job.poReceiveDate)}</p>
            <div className="flex items-center gap-2">
              <span>Reminders:</span>
              <ReminderCountCell count={reminderCounts[job.id]} label={job.jobNo || "the job"} onOpen={() => onSetReminder(job)} />
            </div>
            <AppAuditLines record={job} />
          </div>
        </article>
      )}
    />
  )
}
