"use client"

import { useMemo } from "react"
import { ClipboardCheck, MoreHorizontal } from "lucide-react"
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
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import { PINNED_ACTIONS_CLASS } from "@/features/merchandising/payments/component/payment-common"
import type { PaymentAccessRules } from "@/features/merchandising/payments/use-payment-documents"
import { cn } from "@/lib/utils"

import {
  EMPTY_FILTERS,
  formatDay,
  formatQty,
  inspectionTypeLabel,
  resultLabel,
  statusLabel,
  type PaginationMeta,
  type QualityInspectionFilterValues,
  type QualityInspectionRecord,
} from "../quality-inspection.types"
import { QualityInspectionFilters, type QualityInspectionFilterLoaders } from "./quality-inspection-filters"

export type QualityInspectionRowAction = "open" | "pdf" | "complete" | "reopen" | "delete"

/** What may be done with an inspection now: a draft is edited, completed or deleted; a completed one reopened. */
export function inspectionSteps(status: string | null | undefined, access: PaymentAccessRules) {
  const draft = (status ?? "DRAFT") === "DRAFT"
  return {
    complete: draft && access.canUpdate,
    reopen: !draft && access.canUpdate,
    delete: draft && access.canDelete,
  }
}

const RESULT_BADGE_CLASS: Record<string, string> = {
  PASS: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  FAIL: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200",
}

/** Draft (grey), or the completed result: Passed (green) / Failed (red). */
export function InspectionStatusBadge({ status, result, className }: { status?: string | null; result?: string | null; className?: string }) {
  const completed = status === "COMPLETED"
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full px-2 py-0 text-[11px]",
        completed && result
          ? RESULT_BADGE_CLASS[result]
          : "border-slate-300 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200",
        className,
      )}
    >
      {completed && result ? resultLabel(result) : statusLabel(status)}
    </Badge>
  )
}

/** "C 0 · Ma 3 · Mi 5": the pieces found per severity. */
export const foundText = (record: Pick<QualityInspectionRecord, "criticalFound" | "majorFound" | "minorFound">) =>
  `C ${record.criticalFound ?? 0} · Ma ${record.majorFound ?? 0} · Mi ${record.minorFound ?? 0}`

type RowActionHandlers = {
  access: PaymentAccessRules
  downloadingId: string | null
  onAction: (record: QualityInspectionRecord, action: QualityInspectionRowAction) => void
}

function RowActions({ record, access, downloadingId, onAction }: RowActionHandlers & { record: QualityInspectionRecord }) {
  const steps = inspectionSteps(record.status, access)
  const editable = steps.complete
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{editable ? "Edit inspection" : "View inspection"}</DropdownMenuItem>
        <DropdownMenuItem disabled={downloadingId === record.id} onSelect={() => onAction(record, "pdf")}>
          Download report (PDF)
        </DropdownMenuItem>
        {steps.complete ? <DropdownMenuItem onSelect={() => onAction(record, "complete")}>Complete inspection</DropdownMenuItem> : null}
        {steps.reopen ? <DropdownMenuItem onSelect={() => onAction(record, "reopen")}>Reopen as draft</DropdownMenuItem> : null}
        {steps.delete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete inspection
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveQualityInspectionsSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  loaders,
  access,
  downloadingId,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onAction,
}: RowActionHandlers & {
  data: QualityInspectionRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: QualityInspectionFilterValues
  loaders: QualityInspectionFilterLoaders
  onFilterChange: (next: QualityInspectionFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No quality inspections found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<QualityInspectionRecord>[]>(() => [
    {
      id: "inspectionNo",
      header: "Inspection No",
      cell: ({ row }) => (
        <div className="max-w-44 pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.inspectionNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {inspectionTypeLabel(row.original.inspectionType)} · {formatDay(row.original.inspectionDate)}
          </p>
        </div>
      ),
    },
    {
      id: "order",
      header: "Buyer / Style",
      cell: ({ row }) => {
        const order = [row.original.jobNo, row.original.poNo, row.original.colorName].filter(Boolean).join(" · ")
        return (
          <div className="max-w-56">
            <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.buyerName ?? undefined}>
              {[row.original.buyerName, row.original.styleNo].filter(Boolean).join(" · ") || "-"}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={order}>{order || "-"}</p>
          </div>
        )
      },
    },
    {
      id: "inspector",
      header: "Inspector / Shipment",
      cell: ({ row }) => (
        <div className="max-w-48">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.inspectorName}>
            {[row.original.inspectorName, row.original.inspectionAgency].filter(Boolean).join(" · ") || "-"}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.shipmentNo || "-"}</p>
        </div>
      ),
    },
    {
      id: "sample",
      header: () => <span className="block text-right">Lot / Sample</span>,
      cell: ({ row }) => (
        <div className="text-right">
          <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">
            {formatQty(row.original.lotQuantity)} / {formatQty(row.original.sampleSize)}
          </p>
          <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            Accept {row.original.acceptCritical}/{row.original.acceptMajor}/{row.original.acceptMinor}
          </p>
        </div>
      ),
    },
    {
      id: "defects",
      header: () => <span className="block text-right">Defects Found</span>,
      cell: ({ row }) => (
        <div className="text-right">
          <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">{foundText(row.original)}</p>
          <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{row.original.defectRate ?? 0}% defect rate</p>
        </div>
      ),
    },
    {
      id: "status",
      header: "Result",
      cell: ({ row }) => (
        <div className="space-y-0.5">
          <InspectionStatusBadge status={row.original.status} result={row.original.result} />
          {row.original.status !== "COMPLETED" && row.original.aqlResult ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Counts: {resultLabel(row.original.aqlResult)}</p>
          ) : null}
        </div>
      ),
    },
    ...appAuditColumns<QualityInspectionRecord>(),
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <RowActions record={row.original} access={access} downloadingId={downloadingId} onAction={onAction} />
        </div>
      ),
    },
  ], [access, downloadingId, onAction])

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
        <LcEmptyState
          icon={<ClipboardCheck className="size-5" />}
          title="No quality inspections found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Record an inline, mid-line or final inspection of the selected factory's goods with the New button."
                : "No quality inspections are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["inspectionNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        inspectionNo: "h-8 py-1",
        order: "h-8 py-1",
        inspector: "h-8 py-1",
        sample: "h-8 py-1",
        defects: "h-8 py-1",
        status: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<QualityInspectionFilters idPrefix="filterQualityInspection-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.inspectionNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                {[record.buyerName, record.styleNo].filter(Boolean).join(" · ") || "-"}
              </p>
            </div>
            <RowActions record={record} access={access} downloadingId={downloadingId} onAction={onAction} />
          </div>
          <div className="mt-3">
            <InspectionStatusBadge status={record.status} result={record.result} className="px-3 py-1" />
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>
              {inspectionTypeLabel(record.inspectionType)} · {formatDay(record.inspectionDate)}
            </p>
            <p>Job: {[record.jobNo, record.poNo].filter(Boolean).join(" · ") || "-"}</p>
            <p>Inspector: {record.inspectorName || "-"}</p>
            <p>
              Sample {formatQty(record.sampleSize)} · {foundText(record)}
            </p>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
