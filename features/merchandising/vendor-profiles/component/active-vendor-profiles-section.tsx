"use client"

import { useMemo } from "react"
import { Factory as CompanyIcon, MoreHorizontal, Star } from "lucide-react"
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
  approvalStatusLabel,
  complianceLabel,
  EMPTY_FILTERS,
  formatDay,
  formatQty,
  type PaginationMeta,
  type VendorProfileFilterValues,
  type VendorProfileRecord,
} from "../vendor-profile.types"
import { VendorProfileFilters } from "./vendor-profile-filters"

export type VendorProfileRowAction = "open" | "delete"

const BADGE_CLASS = "rounded-full px-2 py-0 text-[11px]"

const APPROVAL_BADGE_CLASS: Record<string, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200",
  APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  CONDITIONAL: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-200",
  SUSPENDED: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200",
}

const COMPLIANCE_BADGE_CLASS: Record<string, string> = {
  VALID: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  EXPIRING: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200",
  EXPIRED: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200",
  NONE: "border-slate-300 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-slate-300",
}

/** Approved / Conditional / Pending / Suspended (Company Quotations shows it on every offer too). */
export function VendorApprovalBadge({ status, className }: { status?: string | null; className?: string }) {
  return (
    <Badge variant="outline" className={cn(BADGE_CLASS, APPROVAL_BADGE_CLASS[status ?? "PENDING"], className)}>
      {approvalStatusLabel(status)}
    </Badge>
  )
}

/** Valid / Expiring / Expired / No expiry: the audits and certificates in force. */
export function ComplianceBadge({ status, className }: { status?: string | null; className?: string }) {
  return (
    <Badge variant="outline" className={cn(BADGE_CLASS, COMPLIANCE_BADGE_CLASS[status ?? "NONE"], className)}>
      {complianceLabel(status)}
    </Badge>
  )
}

/** "4.3 ★", or "-" with no rating. */
export function RatingText({ value, className }: { value?: number | null; className?: string }) {
  if (value == null) return <span className={cn("text-xs text-slate-400", className)}>-</span>
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200", className)}>
      {value.toFixed(1)}
      <Star className="size-3 fill-amber-400 text-amber-400" />
    </span>
  )
}

type RowActionHandlers = {
  access: PaymentAccessRules
  onAction: (record: VendorProfileRecord, action: VendorProfileRowAction) => void
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: VendorProfileRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{access.canUpdate ? "Edit profile" : "View profile"}</DropdownMenuItem>
        {access.canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete profile
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function capacityText(record: VendorProfileRecord) {
  return [
    record.monthlyCapacity ? `${formatQty(record.monthlyCapacity)} pcs/month` : "",
    record.sewingLines ? `${record.sewingLines} lines` : "",
    record.workerCount ? `${formatQty(record.workerCount)} workers` : "",
  ]
    .filter(Boolean)
    .join(" · ")
}

export function ActiveVendorProfilesSection({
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
  data: VendorProfileRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: VendorProfileFilterValues
  onFilterChange: (next: VendorProfileFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No vendor profiles found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<VendorProfileRecord>[]>(
    () => [
      {
        id: "vendor",
        header: "Vendor",
        cell: ({ row }) => (
          <div className="max-w-52 pl-4">
            <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.supplierName ?? undefined}>
              {row.original.supplierName || "-"}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {[row.original.supplierCode, row.original.supplierContact].filter(Boolean).join(" · ") || "-"}
            </p>
          </div>
        ),
      },
      {
        id: "capacity",
        header: "Categories / Capacity",
        cell: ({ row }) => (
          <div className="max-w-60">
            <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.productCategories ?? undefined}>
              {row.original.productCategories || "-"}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{capacityText(row.original) || "-"}</p>
          </div>
        ),
      },
      {
        id: "leadTime",
        header: () => <span className="block text-right">Lead Time / MOQ</span>,
        cell: ({ row }) => (
          <div className="text-right">
            <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">
              {row.original.leadTimeDays != null ? `${row.original.leadTimeDays} days` : "-"}
            </p>
            <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {row.original.minOrderQty ? `MOQ ${formatQty(row.original.minOrderQty)}` : "-"}
            </p>
          </div>
        ),
      },
      {
        id: "approval",
        header: "Approval / Rating",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <VendorApprovalBadge status={row.original.approvalStatus} />
            <div>
              <RatingText value={row.original.overallRating} />
            </div>
          </div>
        ),
      },
      {
        id: "compliance",
        header: "Compliance",
        cell: ({ row }) => (
          <div className="max-w-52 space-y-0.5">
            <ComplianceBadge status={row.original.complianceStatus} />
            {row.original.nextExpiryDate ? (
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.nextExpiryItem ?? undefined}>
                {row.original.nextExpiryItem} · {formatDay(row.original.nextExpiryDate)}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "audits",
        header: "Audits / Certificates",
        cell: ({ row }) => (
          <div className="max-w-60">
            <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.auditSummary ?? undefined}>
              {row.original.auditSummary || "-"}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {row.original.auditCount} audit(s) · {row.original.certificateCount} certificate(s)
            </p>
          </div>
        ),
      },
      ...appAuditColumns<VendorProfileRecord>(),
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
          icon={<CompanyIcon className="size-5" />}
          title="No vendor profiles found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Record a company's capacity, audits and certificates with the New button."
                : "No vendor profiles are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["vendor"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        vendor: "h-8 py-1",
        capacity: "h-8 py-1",
        leadTime: "h-8 py-1",
        approval: "h-8 py-1",
        compliance: "h-8 py-1",
        audits: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<VendorProfileFilters idPrefix="filterVendor-" filters={filters} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.supplierName || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{record.productCategories || "-"}</p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <VendorApprovalBadge status={record.approvalStatus} className="px-3 py-1" />
            <ComplianceBadge status={record.complianceStatus} className="px-3 py-1" />
            <RatingText value={record.overallRating} />
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            {capacityText(record) ? <p>{capacityText(record)}</p> : null}
            {record.auditSummary ? <p className="truncate">{record.auditSummary}</p> : null}
            {record.nextExpiryDate ? (
              <p className="truncate">
                Next expiry: {record.nextExpiryItem} · {formatDay(record.nextExpiryDate)}
              </p>
            ) : null}
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
