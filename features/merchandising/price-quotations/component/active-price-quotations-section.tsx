"use client"

import { useMemo } from "react"
import { FileSignature, MoreHorizontal } from "lucide-react"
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
  formatDay,
  formatQty,
  isOpenQuotation,
  quotationStatusLabel,
  type PaginationMeta,
  type PriceQuotationFilterValues,
  type PriceQuotationRecord,
} from "../price-quotation.types"
import { PriceQuotationFilters, type PriceQuotationFilterLoaders } from "./price-quotation-filters"

export type PriceQuotationRowAction = "open" | "send" | "counter" | "offer" | "accept" | "reject" | "reopen" | "createJob" | "delete"

type QuotationState = Pick<PriceQuotationRecord, "status" | "jobNos">

/**
 * What may be done with a quotation now: a draft is edited, sent and deleted; one with the buyer (sent / countered) gets
 * the buyer's counter, a new offer, the decision, and its header edited; a decided one is reopened (an accepted one only
 * while no job refers to it). Create job is offered on an accepted quotation to everyone who sees it: Job Entry applies
 * its own permissions.
 */
export function quotationSteps(quotation: QuotationState | null | undefined, access: PaymentAccessRules) {
  const status = quotation?.status ?? "DRAFT"
  const draft = status === "DRAFT"
  const open = isOpenQuotation(status)
  const decided = status === "ACCEPTED" || status === "REJECTED"
  return {
    edit: (draft || open) && access.canUpdate,
    send: draft && access.canUpdate,
    counter: open && access.canUpdate,
    offer: open && access.canUpdate,
    takeBackRound: status === "SENT" && access.canUpdate,
    takeBackCounter: status === "COUNTERED" && access.canUpdate,
    accept: open && access.canUpdate,
    reject: open && access.canUpdate,
    reopen: decided && access.canUpdate && !(status === "ACCEPTED" && quotation?.jobNos),
    createJob: status === "ACCEPTED",
    delete: draft && access.canDelete,
  }
}

const STATUS_BADGE_CLASS: Record<string, string> = {
  DRAFT: "border-slate-300 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200",
  SENT: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-200",
  COUNTERED: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200",
  ACCEPTED: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  REJECTED: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200",
}

export function QuotationStatusBadge({ status, className }: { status?: string | null; className?: string }) {
  return (
    <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", STATUS_BADGE_CLASS[status ?? "DRAFT"], className)}>
      {quotationStatusLabel(status)}
    </Badge>
  )
}

export function ExpiredBadge() {
  return (
    <Badge variant="outline" className="rounded-full border-red-200 bg-red-50 px-2 py-0 text-[11px] text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200">
      Expired
    </Badge>
  )
}

type RowActionHandlers = {
  access: PaymentAccessRules
  onAction: (record: PriceQuotationRecord, action: PriceQuotationRowAction) => void
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: PriceQuotationRecord }) {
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
        {steps.send ? <DropdownMenuItem onSelect={() => onAction(record, "send")}>Send to buyer</DropdownMenuItem> : null}
        {steps.counter ? (
          <DropdownMenuItem onSelect={() => onAction(record, "counter")}>{record.status === "COUNTERED" ? "Correct counter" : "Record counter"}</DropdownMenuItem>
        ) : null}
        {steps.offer ? <DropdownMenuItem onSelect={() => onAction(record, "offer")}>New offer</DropdownMenuItem> : null}
        {steps.accept ? <DropdownMenuItem onSelect={() => onAction(record, "accept")}>Accept</DropdownMenuItem> : null}
        {steps.reject ? <DropdownMenuItem onSelect={() => onAction(record, "reject")}>Reject</DropdownMenuItem> : null}
        {steps.createJob ? (
          <DropdownMenuItem onSelect={() => onAction(record, "createJob")}>
            <FileSignature className="size-3.5" />
            Create job
          </DropdownMenuItem>
        ) : null}
        {steps.reopen ? <DropdownMenuItem onSelect={() => onAction(record, "reopen")}>Reopen</DropdownMenuItem> : null}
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

export function ActivePriceQuotationsSection({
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
  data: PriceQuotationRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: PriceQuotationFilterValues
  loaders: PriceQuotationFilterLoaders
  onFilterChange: (next: PriceQuotationFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No price quotations found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<PriceQuotationRecord>[]>(
    () => [
      {
        id: "quotationNo",
        header: "Quotation No",
        cell: ({ row }) => (
          <div className="max-w-44 pl-4">
            <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.quotationNo || "-"}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{formatDay(row.original.quotationDate)}</p>
          </div>
        ),
      },
      {
        id: "buyer",
        header: "Buyer / Enquiry",
        cell: ({ row }) => (
          <div className="max-w-52">
            <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.buyerName ?? undefined}>{row.original.buyerName || "-"}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {[row.original.buyerEnquiryNo, row.original.buyerReference].filter(Boolean).join(" · ") || "-"}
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
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {row.original.lineCount} line(s) · {formatQty(row.original.totalQuantity)} pcs
            </p>
          </div>
        ),
      },
      {
        id: "value",
        header: () => <span className="block text-right">Quoted / Agreed</span>,
        cell: ({ row }) => (
          <div className="text-right">
            <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">{moneyIn(row.original.currencyCode, row.original.quotedValue)}</p>
            <p className="whitespace-nowrap text-[11px] tabular-nums text-emerald-700 dark:text-emerald-300">
              {row.original.agreedValue != null ? moneyIn(row.original.currencyCode, row.original.agreedValue) : "-"}
            </p>
          </div>
        ),
      },
      {
        id: "rounds",
        header: "Rounds",
        cell: ({ row }) => (
          <div className="max-w-40">
            <p className="text-xs text-slate-700 dark:text-slate-200">{row.original.roundCount ? `Round ${row.original.roundCount}` : "Not sent"}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {row.original.lastCounterDate
                ? `Counter ${formatDay(row.original.lastCounterDate)}`
                : row.original.lastOfferDate
                  ? `Offer ${formatDay(row.original.lastOfferDate)}`
                  : "-"}
            </p>
          </div>
        ),
      },
      {
        id: "validUntil",
        header: "Valid Until",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="text-xs text-slate-700 dark:text-slate-200">{formatDay(row.original.validUntil)}</p>
            {row.original.isExpired ? <ExpiredBadge /> : null}
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <QuotationStatusBadge status={row.original.status} />
            {row.original.jobNos ? (
              <p className="max-w-36 truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.jobNos}>
                Job {row.original.jobNos}
              </p>
            ) : row.original.decisionNote ? (
              <p className="max-w-36 truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.decisionNote}>
                {row.original.decisionNote}
              </p>
            ) : null}
          </div>
        ),
      },
      ...appAuditColumns<PriceQuotationRecord>(),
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
          icon={<FileSignature className="size-5" />}
          title="No price quotations found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Make a quotation with the New button, or from a buyer enquiry's Make quotation."
                : "No price quotations are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["quotationNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        quotationNo: "h-8 py-1",
        buyer: "h-8 py-1",
        styles: "h-8 py-1",
        value: "h-8 py-1",
        rounds: "h-8 py-1",
        validUntil: "h-8 py-1",
        status: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<PriceQuotationFilters idPrefix="filterQuotation-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.quotationNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{record.buyerName || "-"}</p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <QuotationStatusBadge status={record.status} className="px-3 py-1" />
            {record.isExpired ? <ExpiredBadge /> : null}
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>
              {formatDay(record.quotationDate)}
              {record.buyerEnquiryNo ? ` · ${record.buyerEnquiryNo}` : ""}
              {record.validUntil ? ` · Valid until ${formatDay(record.validUntil)}` : ""}
            </p>
            <p className="truncate">{record.styleNos || "-"}</p>
            <p>
              {formatQty(record.totalQuantity)} pcs · Quoted {moneyIn(record.currencyCode, record.quotedValue)}
              {record.agreedValue != null ? ` · Agreed ${moneyIn(record.currencyCode, record.agreedValue)}` : ""}
            </p>
            {record.roundCount ? <p>Round {record.roundCount}</p> : null}
            {record.jobNos ? <p className="truncate">Job: {record.jobNos}</p> : null}
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
