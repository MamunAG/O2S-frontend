"use client"

import { useMemo } from "react"
import { MoreHorizontal, Shirt } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import type { AppComboboxLoadParams } from "@/components/app-combobox"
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
import { cn } from "@/lib/utils"

import {
  canSendSample,
  EMPTY_FILTERS,
  formatDay,
  formatPieces,
  sampleStatusLabel,
  styleLabel,
  type PaginationMeta,
  type SampleRequestAccessRules,
  type SampleRequestFilterValues,
  type SampleRequestRecord,
  type SampleStatus,
} from "../sample-request.types"
import { SampleRequestFilters, type SampleOptionLoader } from "./sample-request-filters"

export type SampleRequestRowAction = "open" | "send" | "feedback" | "cancel" | "reopen" | "delete"

type RowActionHandlers = {
  access: SampleRequestAccessRules
  onAction: (record: SampleRequestRecord, action: SampleRequestRowAction) => void
}

type ActiveSampleRequestsSectionProps = RowActionHandlers & {
  data: SampleRequestRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: SampleRequestFilterValues
  loadSampleTypeOptions: SampleOptionLoader
  loadBuyerOptions: SampleOptionLoader
  loadStyleOptions: (params: AppComboboxLoadParams, buyerId?: string) => ReturnType<SampleOptionLoader>
  loadSupplierOptions: SampleOptionLoader
  onFilterChange: (next: SampleRequestFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

// The row menu is pinned to the right at every width, so it is always in reach (R22).
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

const STATUS_BADGE_CLASS: Record<SampleStatus, string> = {
  OPEN: "border-slate-300 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200",
  SUBMITTED: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-200",
  APPROVED:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  APPROVED_WITH_COMMENTS:
    "border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-400/30 dark:bg-teal-500/10 dark:text-teal-200",
  REJECTED: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200",
  CANCELLED: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200",
}

export function SampleStatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn("rounded-full px-2 py-0 text-[11px]", STATUS_BADGE_CLASS[status as SampleStatus], className)}
    >
      {sampleStatusLabel(status)}
    </Badge>
  )
}

export function OverdueBadge({ className }: { className?: string }) {
  return (
    <Badge variant="destructive" className={cn("rounded-full px-2 py-0 text-[11px]", className)}>
      Overdue
    </Badge>
  )
}

export function sampleRequestLabel(record?: Pick<SampleRequestRecord, "sampleNo"> | null) {
  return record?.sampleNo?.trim() || "this sample request"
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
        <Shirt className="size-5" />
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

/**
 * Each status allows its own steps: a sample is sent while OPEN / REJECTED, feedback recorded while SUBMITTED, any
 * request cancelled and a cancelled one reopened; only a request with no round is deleted.
 */
function RowActions({ record, access, onAction }: RowActionHandlers & { record: SampleRequestRecord }) {
  const cancelled = record.status === "CANCELLED"
  const editable = access.canUpdate && !cancelled
  const canSend = access.canCreate && canSendSample(record.status)
  const canFeedback = access.canUpdate && record.status === "SUBMITTED"
  const canCancel = access.canUpdate && !cancelled
  const canReopen = access.canUpdate && cancelled
  const canDelete = access.canDelete && record.roundCount === 0
  const hasSteps = canSend || canFeedback || canCancel || canReopen
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{editable ? "Edit sample request" : "View sample request"}</DropdownMenuItem>
        {hasSteps ? <DropdownMenuSeparator /> : null}
        {canSend ? <DropdownMenuItem onSelect={() => onAction(record, "send")}>Send sample</DropdownMenuItem> : null}
        {canFeedback ? <DropdownMenuItem onSelect={() => onAction(record, "feedback")}>Record feedback</DropdownMenuItem> : null}
        {canReopen ? <DropdownMenuItem onSelect={() => onAction(record, "reopen")}>Reopen request</DropdownMenuItem> : null}
        {canCancel ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "cancel")}>
            Cancel request
          </DropdownMenuItem>
        ) : null}
        {canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete request
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveSampleRequestsSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  access,
  loadBuyerOptions,
  loadStyleOptions,
  loadSupplierOptions,
  loadSampleTypeOptions,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onAction,
}: ActiveSampleRequestsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No sample requests found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<SampleRequestRecord>[]>(() => [
    {
      id: "sampleNo",
      header: "Sample No",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="whitespace-nowrap text-xs font-semibold text-slate-950 dark:text-slate-50">{sampleRequestLabel(row.original)}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.original.sampleTypeName || "-"}</p>
        </div>
      ),
    },
    {
      id: "buyerStyle",
      header: "Buyer / Style",
      cell: ({ row }) => (
        <div className="max-w-56">
          <p className="truncate text-xs font-medium text-slate-700 dark:text-slate-200" title={row.original.buyerName ?? undefined}>
            {row.original.buyerName || "-"}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={styleLabel(row.original)}>{styleLabel(row.original)}</p>
        </div>
      ),
    },
    {
      id: "jobPo",
      header: "Job / PO",
      cell: ({ row }) => (
        <div>
          <p className="whitespace-nowrap text-xs text-slate-700 dark:text-slate-200">{row.original.jobNo || "-"}</p>
          {row.original.poNo ? <p className="text-[11px] text-slate-500 dark:text-slate-400">PO: {row.original.poNo}</p> : null}
        </div>
      ),
    },
    {
      id: "supplier",
      header: "Supplier",
      cell: ({ row }) => (
        <span className="block max-w-44 truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.supplierName ?? undefined}>
          {row.original.supplierName || "-"}
        </span>
      ),
    },
    {
      id: "requiredDate",
      header: "Required",
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-0.5">
          <span className="whitespace-nowrap text-xs">{formatDay(row.original.requiredDate)}</span>
          {row.original.isOverdue ? <OverdueBadge /> : null}
        </div>
      ),
    },
    {
      id: "quantity",
      header: () => <span className="block text-right">Pcs</span>,
      cell: ({ row }) => <span className="block text-right text-xs tabular-nums">{formatPieces(row.original.totalQuantity)}</span>,
    },
    {
      id: "lastRound",
      header: "Last Round",
      cell: ({ row }) =>
        row.original.roundCount > 0 ? (
          <div>
            <p className="whitespace-nowrap text-xs text-slate-700 dark:text-slate-200">
              #{row.original.roundCount} · {formatDay(row.original.lastDispatchDate)}
            </p>
            <p className="max-w-44 truncate text-[11px] text-slate-500 dark:text-slate-400">
              {[row.original.lastCourierName, row.original.lastAwbNo].filter(Boolean).join(" · ") || "-"}
            </p>
          </div>
        ) : (
          <span className="text-xs text-slate-500 dark:text-slate-400">Not sent</span>
        ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <SampleStatusBadge status={row.original.status} />,
    },
    ...appAuditColumns<SampleRequestRecord>(),
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <RowActions record={row.original} access={access} onAction={onAction} />
        </div>
      ),
    },
  ], [access, onAction])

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
          title="No sample requests found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Create the first sample request with the New button."
                : "No sample requests are available for the selected organization."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["sampleNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        sampleNo: "h-8 py-1",
        buyerStyle: "h-8 py-1",
        jobPo: "h-8 py-1",
        supplier: "h-8 py-1",
        requiredDate: "h-8 py-1",
        quantity: "h-8 py-1",
        lastRound: "h-8 py-1",
        status: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <SampleRequestFilters
          idPrefix="filterSampleRequest-"
          filters={filters}
          loadBuyerOptions={loadBuyerOptions}
          loadStyleOptions={loadStyleOptions}
          loadSupplierOptions={loadSupplierOptions}
          loadSampleTypeOptions={loadSampleTypeOptions}
          onFilterChange={onFilterChange}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{sampleRequestLabel(record)}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                {record.buyerName || "-"} · {styleLabel(record)}
              </p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="outline" className="rounded-full px-3 py-1">{record.sampleTypeName || "-"}</Badge>
            <SampleStatusBadge status={record.status} className="px-3 py-1" />
            {record.isOverdue ? <OverdueBadge className="px-3 py-1" /> : null}
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Required: {formatDay(record.requiredDate)}</p>
            <p>Job: {record.jobNo || "-"}{record.poNo ? ` · PO: ${record.poNo}` : ""}</p>
            <p>Supplier: {record.supplierName || "-"}</p>
            <p>
              Pcs: {formatPieces(record.totalQuantity)} · Rounds: {record.roundCount}
              {record.lastAwbNo ? ` · AWB ${record.lastAwbNo}` : ""}
            </p>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
