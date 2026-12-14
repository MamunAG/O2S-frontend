"use client"

import { useMemo } from "react"
import { MoreHorizontal, Ruler } from "lucide-react"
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
  unitLabel,
  type PaginationMeta,
  type TechPackFilterValues,
  type TechPackRecord,
} from "../tech-pack.types"
import { TechPackFilters } from "./tech-pack-filters"

export type TechPackRowAction = "open" | "approve" | "pdf" | "excel" | "delete"

const BADGE_CLASS = "rounded-full px-2 py-0 text-[11px]"

const STATUS_BADGE_CLASS: Record<string, string> = {
  DRAFT: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200",
  APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
}

/** "Draft", "Approved", or "Rev 2 · Draft" while a revision waits for the buyer's approval. */
export function techPackStatusText(status?: string | null, revisionNo = 0) {
  if (status === "APPROVED") return revisionNo > 0 ? `Approved · Rev ${revisionNo}` : "Approved"
  return revisionNo > 0 ? `Rev ${revisionNo} · Draft` : "Draft"
}

export function TechPackStatusBadge({ status, revisionNo = 0, className }: { status?: string | null; revisionNo?: number; className?: string }) {
  return (
    <Badge variant="outline" className={cn(BADGE_CLASS, STATUS_BADGE_CLASS[status === "APPROVED" ? "APPROVED" : "DRAFT"], className)}>
      {techPackStatusText(status, revisionNo)}
    </Badge>
  )
}

type RowActionHandlers = {
  access: PaymentAccessRules
  onAction: (record: TechPackRecord, action: TechPackRowAction) => void
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: TechPackRecord }) {
  const canApprove = access.canUpdate && record.status !== "APPROVED" && record.pomCount > 0
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{access.canUpdate ? "Edit tech pack" : "View tech pack"}</DropdownMenuItem>
        {canApprove ? <DropdownMenuItem onSelect={() => onAction(record, "approve")}>Buyer approved…</DropdownMenuItem> : null}
        {record.pomCount > 0 ? (
          <>
            <DropdownMenuItem onSelect={() => onAction(record, "pdf")}>Measurement spec PDF</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onAction(record, "excel")}>Measurement spec Excel</DropdownMenuItem>
          </>
        ) : null}
        {access.canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete tech pack
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function approvalText(record: TechPackRecord) {
  if (record.status === "APPROVED")
    return [record.approvedDate ? formatDay(record.approvedDate) : "", record.buyerApprovedByName].filter(Boolean).join(" · ") || "Approved"
  if (record.revisionNo > 0 && record.lastRevisionDate) return `Revised ${formatDay(record.lastRevisionDate)}`
  return "Awaiting approval"
}

export function ActiveTechPacksSection({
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
  onAction,
}: RowActionHandlers & {
  data: TechPackRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: TechPackFilterValues
  onFilterChange: (next: TechPackFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No tech packs found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<TechPackRecord>[]>(
    () => [
      {
        id: "style",
        header: "Style",
        cell: ({ row }) => (
          <div className="max-w-56 pl-4">
            <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.styleName ?? undefined}>
              {row.original.styleNo || "-"}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {[row.original.buyerName, row.original.styleName].filter(Boolean).join(" · ") || "-"}
            </p>
          </div>
        ),
      },
      {
        id: "spec",
        header: "Unit / Base Size",
        cell: ({ row }) => (
          <div className="max-w-52">
            <p className="truncate text-xs text-slate-700 dark:text-slate-200">
              {unitLabel(row.original.measurementUnit)} · base {row.original.baseSizeName || "-"}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.description ?? undefined}>
              {row.original.description || "-"}
            </p>
          </div>
        ),
      },
      {
        id: "counts",
        header: () => <span className="block text-right">POMs / Files</span>,
        cell: ({ row }) => (
          <div className="text-right">
            <p className="text-xs tabular-nums text-slate-700 dark:text-slate-200">{row.original.pomCount} point(s)</p>
            <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{row.original.fileCount} file(s)</p>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status / Approval",
        cell: ({ row }) => (
          <div className="max-w-56 space-y-0.5">
            <TechPackStatusBadge status={row.original.status} revisionNo={row.original.revisionNo} />
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{approvalText(row.original)}</p>
          </div>
        ),
      },
      ...appAuditColumns<TechPackRecord>(),
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="flex justify-center">
            <RowActions record={row.original} access={access} onAction={onAction} />
          </div>
        ),
      },
    ],
    [access, onAction],
  )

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
          icon={<Ruler className="size-5" />}
          title="No tech packs found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Start a style's measurement spec with the New button."
                : "No tech packs are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["style"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        style: "h-8 py-1",
        spec: "h-8 py-1",
        counts: "h-8 py-1",
        status: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<TechPackFilters idPrefix="filterTechPack-" filters={filters} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.styleNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                {[record.buyerName, record.styleName].filter(Boolean).join(" · ") || "-"}
              </p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <TechPackStatusBadge status={record.status} revisionNo={record.revisionNo} className="px-3 py-1" />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {record.pomCount} point(s) · {record.fileCount} file(s) · {unitLabel(record.measurementUnit)}
            </span>
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p className="truncate">{approvalText(record)}</p>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
