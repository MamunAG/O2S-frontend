"use client"

import { useMemo } from "react"
import { Factory as CompanyIcon, MoreHorizontal } from "lucide-react"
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
import { OverdueBadge } from "@/features/merchandising/buyer-enquiries/component/active-buyer-enquiries-section"
import { cn } from "@/lib/utils"

import {
  EMPTY_FILTERS,
  formatDay,
  formatPrice,
  formatQty,
  quotationStatusLabel,
  type CompanyQuotationFilterValues,
  type CompanyQuotationRecord,
  type PaginationMeta,
} from "../company-quotation.types"
import { CompanyQuotationFilters, type CompanyQuotationFilterLoaders } from "./company-quotation-filters"

export type CompanyQuotationRowAction = "open" | "select" | "cancel" | "reopen" | "delete"

type QuotationState = Pick<CompanyQuotationRecord, "status" | "offerCount" | "orderPlacementCount">

/**
 * What may be done with a quotation now: an open one is edited, decided (an offer selected) or cancelled; a selected one
 * is reopened while no order placement uses it, a cancelled one always; anything but a selected one is deleted.
 */
export function quotationSteps(quotation: QuotationState | null | undefined, access: PaymentAccessRules) {
  const status = quotation?.status ?? "OPEN"
  const open = status === "OPEN"
  return {
    edit: open && access.canUpdate,
    select: open && access.canUpdate && (quotation?.offerCount ?? 0) > 0,
    cancel: open && access.canUpdate,
    reopen: access.canUpdate && (status === "CANCELLED" || (status === "SELECTED" && !(quotation?.orderPlacementCount ?? 0))),
    delete: status !== "SELECTED" && access.canDelete,
  }
}

const STATUS_BADGE_CLASS: Record<string, string> = {
  OPEN: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200",
  SELECTED: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  CANCELLED: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200",
}

export function QuotationStatusBadge({ status, className }: { status?: string | null; className?: string }) {
  return (
    <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", STATUS_BADGE_CLASS[status ?? "OPEN"], className)}>
      {quotationStatusLabel(status)}
    </Badge>
  )
}

type RowActionHandlers = {
  access: PaymentAccessRules
  onAction: (record: CompanyQuotationRecord, action: CompanyQuotationRowAction) => void
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: CompanyQuotationRecord }) {
  const steps = quotationSteps(record, access)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{steps.edit ? "Edit quotation" : "View quotation"}</DropdownMenuItem>
        {steps.select ? <DropdownMenuItem onSelect={() => onAction(record, "select")}>Select offer</DropdownMenuItem> : null}
        {steps.cancel ? <DropdownMenuItem onSelect={() => onAction(record, "cancel")}>Cancel quotation</DropdownMenuItem> : null}
        {steps.reopen ? <DropdownMenuItem onSelect={() => onAction(record, "reopen")}>Reopen quotation</DropdownMenuItem> : null}
        {steps.delete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete quotation
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** "FOB 4.20 · CM 9.50" (what is given). */
export function pricesText(fob?: number | null, cm?: number | null) {
  return [fob ? `FOB ${formatPrice(fob)}` : "", cm ? `CM ${formatPrice(cm)}` : ""].filter(Boolean).join(" · ")
}

export function ActiveCompanyQuotationsSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  loaders,
  access,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onAction,
}: RowActionHandlers & {
  data: CompanyQuotationRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: CompanyQuotationFilterValues
  loaders: CompanyQuotationFilterLoaders
  onFilterChange: (next: CompanyQuotationFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No company quotations found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<CompanyQuotationRecord>[]>(
    () => [
      {
        id: "quotationNo",
        header: "Quotation No",
        cell: ({ row }) => (
          <div className="max-w-40 pl-4">
            <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.quotationNo || "-"}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{formatDay(row.original.requestDate)}</p>
          </div>
        ),
      },
      {
        id: "style",
        header: "Buyer / Style / Job",
        cell: ({ row }) => (
          <div className="max-w-56">
            <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.styleName ?? undefined}>
              {row.original.styleNo || "-"}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {[row.original.buyerName, row.original.jobNo].filter(Boolean).join(" · ") || "-"}
            </p>
          </div>
        ),
      },
      {
        id: "quantity",
        header: () => <span className="block text-right">Qty / Target</span>,
        cell: ({ row }) => (
          <div className="text-right">
            <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">{formatQty(row.original.quantity)}</p>
            <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {pricesText(row.original.targetFob, row.original.targetCmPerDzn) || "-"}
            </p>
          </div>
        ),
      },
      {
        id: "offers",
        header: "Offers",
        cell: ({ row }) => (
          <div className="max-w-56">
            <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.supplierNames ?? undefined}>
              {row.original.offerCount} · {row.original.supplierNames || "no offer yet"}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {pricesText(row.original.lowestFob, row.original.lowestCmPerDzn) ? `Lowest ${pricesText(row.original.lowestFob, row.original.lowestCmPerDzn)}` : "-"}
            </p>
          </div>
        ),
      },
      {
        id: "selected",
        header: "Selected",
        cell: ({ row }) => (
          <div className="max-w-48">
            <p className="truncate text-xs text-slate-700 dark:text-slate-200">{row.original.selectedSupplierName || "-"}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {pricesText(row.original.selectedFob, row.original.selectedCmPerDzn) || (row.original.selectedSupplierName ? "" : "-")}
              {row.original.orderPlacementCount ? ` · ${row.original.orderPlacementCount} placement(s)` : ""}
            </p>
          </div>
        ),
      },
      {
        id: "due",
        header: "Response Due",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="text-xs text-slate-700 dark:text-slate-200">{formatDay(row.original.responseDueDate)}</p>
            {row.original.isOverdue ? <OverdueBadge /> : null}
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <QuotationStatusBadge status={row.original.status} />
            {row.original.cancelReason ? (
              <p className="max-w-36 truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.cancelReason}>
                {row.original.cancelReason}
              </p>
            ) : null}
          </div>
        ),
      },
      ...appAuditColumns<CompanyQuotationRecord>(),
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
          title="No company quotations found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Ask several companies to price a style with the New button."
                : "No company quotations are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["quotationNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        quotationNo: "h-8 py-1",
        style: "h-8 py-1",
        quantity: "h-8 py-1",
        offers: "h-8 py-1",
        selected: "h-8 py-1",
        due: "h-8 py-1",
        status: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<CompanyQuotationFilters idPrefix="filterCompanyQuotation-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.quotationNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                {[record.styleNo, record.buyerName].filter(Boolean).join(" · ") || "-"}
              </p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <QuotationStatusBadge status={record.status} className="px-3 py-1" />
            {record.isOverdue ? <OverdueBadge /> : null}
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>
              {formatDay(record.requestDate)} · Due {formatDay(record.responseDueDate)} · {formatQty(record.quantity)} pcs
            </p>
            <p className="truncate">
              {record.offerCount} offer(s){pricesText(record.lowestFob, record.lowestCmPerDzn) ? ` · Lowest ${pricesText(record.lowestFob, record.lowestCmPerDzn)}` : ""}
            </p>
            {record.selectedSupplierName ? (
              <p className="truncate">
                Selected: {record.selectedSupplierName} {pricesText(record.selectedFob, record.selectedCmPerDzn)}
              </p>
            ) : null}
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
