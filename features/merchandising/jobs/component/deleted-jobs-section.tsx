"use client"

import { useMemo } from "react"
import { MoreHorizontal, Trash2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines, formatAuditDateTime } from "@/components/app-audit-columns"
import { AppDataSection } from "@/components/app-data-section"
import { Badge } from "@/components/ui/badge"
import { PINNED_ACTIONS_CLASS } from "@/features/merchandising/payments/component/payment-common"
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
import { BuyerCell, getBuyerLabel, getCompanyLabel, getPoLabel } from "./active-jobs-section"
import { JobFilters, type JobOptionLoader } from "./job-filters"

export type DeletedJobActionMode = "restore" | "permanent"

type DeletedJobsSectionProps = {
  data: JobRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: JobFilterValues
  access: JobAccessRules
  loadCompanyOptions: JobOptionLoader
  loadBuyerOptions: JobOptionLoader
  loadEmployeeOptions: JobOptionLoader
  loadSeasonOptions: JobOptionLoader
  loadTeamOptions: JobOptionLoader
  onFilterChange: (next: JobFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (job: JobRecord, mode: DeletedJobActionMode) => void
}

function getDeletedByLabel(job: JobRecord) {
  const user = job.deleted_by_user?.name?.trim() || job.deleted_by_id?.trim() || ""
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

// Restore needs Update (as before), Delete permanently needs Delete.
function RowActions({
  job,
  access,
  onOpenAction,
}: {
  job: JobRecord
  access: JobAccessRules
  onOpenAction: DeletedJobsSectionProps["onOpenAction"]
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open deleted job actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onOpenAction(job, "restore")}>Restore job</DropdownMenuItem> : null}
        {access.canUpdate && access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(job, "permanent")}>
            Delete permanently
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedJobsSection({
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
  onOpenAction,
}: DeletedJobsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  const hasActions = access.canUpdate || access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted jobs found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<JobRecord>[]>(() => [
    {
      id: "job",
      header: "Job",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.jobNo || "No job no"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">PO: {getPoLabel(row.original)}</p>
        </div>
      ),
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
      id: "details",
      header: "Details",
      cell: ({ row }) => {
        const lines = row.original.jobDetails?.length ?? 0
        return (
          <div>
            <p className="text-xs text-slate-700 dark:text-slate-200">Qty {Number(row.original.totalPoQty ?? 0)}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{lines} detail row{lines === 1 ? "" : "s"}</p>
          </div>
        )
      },
    },
    ...appAuditColumns<JobRecord>(),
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
            <RowActions job={row.original} access={access} onOpenAction={onOpenAction} />
          </div>
        ) : (
          <div className="text-center text-xs text-slate-400 dark:text-slate-500" title="No actions">-</div>
        ),
    },
  ], [access, hasActions, onOpenAction])

  return (
    <AppDataSection
      title="Deleted jobs"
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
      getRowId={(job) => job.id}
      leadingColumnIds={["job"]}
      columnClassNames={{
        job: "h-8 py-1",
        company: "h-8 py-1",
        buyer: "h-8 py-1",
        details: "h-8 py-1",
        deleted: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: PINNED_ACTIONS_CLASS,
      }}
      emptyState={
        <EmptyState
          title="No deleted jobs found"
          description={
            filtersActive ? "Try clearing or relaxing the current filters." : "Soft deleted jobs will appear here when users remove them."
          }
        />
      }
      filters={
        <JobFilters
          idPrefix="deletedJob-"
          filters={filters}
          loadCompanyOptions={loadCompanyOptions}
          loadBuyerOptions={loadBuyerOptions}
          loadEmployeeOptions={loadEmployeeOptions}
          loadSeasonOptions={loadSeasonOptions}
          loadTeamOptions={loadTeamOptions}
          onFilterChange={onFilterChange}
          onReset={() => {
            onFilterChange(EMPTY_FILTERS)
            onPageChange(1)
          }}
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
            {hasActions ? <RowActions job={job} access={access} onOpenAction={onOpenAction} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{getBuyerLabel(job)}</Badge>
            {job.ordertype ? <Badge variant="outline" className="rounded-full px-3 py-1">{job.ordertype}</Badge> : null}
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Qty: {Number(job.totalPoQty ?? 0)}</p>
            <p>Details: {job.jobDetails?.length ?? 0}</p>
            <AppAuditLines record={job} />
            <p>Deleted At: {formatAuditDateTime(job.deleted_at)}</p>
            <p>{getDeletedByLabel(job)}</p>
          </div>
        </article>
      )}
    />
  )
}
