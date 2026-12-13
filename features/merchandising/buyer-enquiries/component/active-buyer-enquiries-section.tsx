"use client"

import { useMemo } from "react"
import { Inbox, MoreHorizontal } from "lucide-react"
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
import { moneyIn, PINNED_ACTIONS_CLASS } from "@/features/merchandising/payments/component/payment-common"
import type { PaymentAccessRules } from "@/features/merchandising/payments/use-payment-documents"
import { cn } from "@/lib/utils"

import {
  EMPTY_FILTERS,
  enquiryStatusLabel,
  formatDay,
  formatQty,
  isLiveEnquiry,
  type BuyerEnquiryFilterValues,
  type BuyerEnquiryRecord,
  type PaginationMeta,
} from "../buyer-enquiry.types"
import { BuyerEnquiryFilters, type BuyerEnquiryFilterLoaders } from "./buyer-enquiry-filters"

export type BuyerEnquiryRowAction = "open" | "quote" | "lost" | "cancel" | "reopen" | "delete"

type EnquiryState = Pick<BuyerEnquiryRecord, "status" | "quotationCount">

/**
 * What may be done with an enquiry now: a live one (open / quoted) is edited, quoted, lost or cancelled; a lost or
 * cancelled one is reopened; one without live quotations is deleted (the API's 409 otherwise). Making a quotation is
 * offered to everyone who sees the enquiry: the Price Quotation page applies its own permissions.
 */
export function enquirySteps(enquiry: EnquiryState | null | undefined, access: PaymentAccessRules) {
  const live = isLiveEnquiry(enquiry?.status)
  const closed = enquiry?.status === "LOST" || enquiry?.status === "CANCELLED"
  return {
    edit: live && access.canUpdate,
    quote: live,
    lost: live && access.canUpdate,
    cancel: live && access.canUpdate,
    reopen: closed && access.canUpdate,
    delete: !(enquiry?.quotationCount ?? 0) && access.canDelete,
  }
}

const STATUS_BADGE_CLASS: Record<string, string> = {
  OPEN: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200",
  QUOTED: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-200",
  WON: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  LOST: "border-slate-300 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200",
  CANCELLED: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200",
}

export function EnquiryStatusBadge({ status, className }: { status?: string | null; className?: string }) {
  return (
    <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", STATUS_BADGE_CLASS[status ?? "OPEN"], className)}>
      {enquiryStatusLabel(status)}
    </Badge>
  )
}

export function OverdueBadge() {
  return (
    <Badge variant="outline" className="rounded-full border-red-200 bg-red-50 px-2 py-0 text-[11px] text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200">
      Overdue
    </Badge>
  )
}

type RowActionHandlers = {
  access: PaymentAccessRules
  onAction: (record: BuyerEnquiryRecord, action: BuyerEnquiryRowAction) => void
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: BuyerEnquiryRecord }) {
  const steps = enquirySteps(record, access)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{steps.edit ? "Edit enquiry" : "View enquiry"}</DropdownMenuItem>
        {steps.quote ? <DropdownMenuItem onSelect={() => onAction(record, "quote")}>Make quotation</DropdownMenuItem> : null}
        {steps.lost ? <DropdownMenuItem onSelect={() => onAction(record, "lost")}>Mark lost</DropdownMenuItem> : null}
        {steps.cancel ? <DropdownMenuItem onSelect={() => onAction(record, "cancel")}>Cancel enquiry</DropdownMenuItem> : null}
        {steps.reopen ? <DropdownMenuItem onSelect={() => onAction(record, "reopen")}>Reopen enquiry</DropdownMenuItem> : null}
        {steps.delete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete enquiry
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveBuyerEnquiriesSection({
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
  data: BuyerEnquiryRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: BuyerEnquiryFilterValues
  loaders: BuyerEnquiryFilterLoaders
  onFilterChange: (next: BuyerEnquiryFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No buyer enquiries found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<BuyerEnquiryRecord>[]>(
    () => [
      {
        id: "enquiryNo",
        header: "Enquiry No",
        cell: ({ row }) => (
          <div className="max-w-44 pl-4">
            <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.enquiryNo || "-"}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{formatDay(row.original.enquiryDate)}</p>
          </div>
        ),
      },
      {
        id: "buyer",
        header: "Buyer / Season",
        cell: ({ row }) => (
          <div className="max-w-52">
            <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.buyerName ?? undefined}>{row.original.buyerName || "-"}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {[row.original.seasonName, row.original.buyerReference].filter(Boolean).join(" · ") || "-"}
            </p>
          </div>
        ),
      },
      {
        id: "styles",
        header: "Styles",
        cell: ({ row }) => (
          <div className="max-w-56">
            <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.styleNos ?? undefined}>{row.original.styleNos || "-"}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.lineCount} line(s)</p>
          </div>
        ),
      },
      {
        id: "quantity",
        header: () => <span className="block text-right">Qty / Target Value</span>,
        cell: ({ row }) => (
          <div className="text-right">
            <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">{formatQty(row.original.totalQuantity)}</p>
            <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {row.original.targetValue ? moneyIn(row.original.currencyCode, row.original.targetValue) : "-"}
            </p>
          </div>
        ),
      },
      {
        id: "quoteBy",
        header: "Quote By",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="text-xs text-slate-700 dark:text-slate-200">{formatDay(row.original.quoteByDate)}</p>
            {row.original.isOverdue ? <OverdueBadge /> : null}
          </div>
        ),
      },
      {
        id: "quotations",
        header: "Quotations",
        cell: ({ row }) => (
          <p className="max-w-44 truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.quotationNos ?? undefined}>
            {row.original.quotationNos || "-"}
          </p>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <EnquiryStatusBadge status={row.original.status} />
            {row.original.closeReason ? (
              <p className="max-w-36 truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.closeReason}>
                {row.original.closeReason}
              </p>
            ) : null}
          </div>
        ),
      },
      ...appAuditColumns<BuyerEnquiryRecord>(),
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
          icon={<Inbox className="size-5" />}
          title="No buyer enquiries found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Record a buyer's request for prices with the New button."
                : "No buyer enquiries are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["enquiryNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        enquiryNo: "h-8 py-1",
        buyer: "h-8 py-1",
        styles: "h-8 py-1",
        quantity: "h-8 py-1",
        quoteBy: "h-8 py-1",
        quotations: "h-8 py-1",
        status: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<BuyerEnquiryFilters idPrefix="filterEnquiry-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.enquiryNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{record.buyerName || "-"}</p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <EnquiryStatusBadge status={record.status} className="px-3 py-1" />
            {record.isOverdue ? <OverdueBadge /> : null}
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>
              {formatDay(record.enquiryDate)} · Quote by {formatDay(record.quoteByDate)}
            </p>
            <p className="truncate">{record.styleNos || "-"}</p>
            <p>
              {formatQty(record.totalQuantity)} pcs
              {record.targetValue ? ` · Target ${moneyIn(record.currencyCode, record.targetValue)}` : ""}
            </p>
            {record.quotationNos ? <p className="truncate">Quotations: {record.quotationNos}</p> : null}
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
