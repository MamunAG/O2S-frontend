"use client"

import { useMemo } from "react"
import { Percent, MoreHorizontal } from "lucide-react"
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

import {
  EMPTY_RECEIPT_FILTERS,
  formatDay,
  payerLabel,
  type PaginationMeta,
  type CommissionReceiptFilterValues,
  type CommissionReceiptRecord,
} from "../commission.types"
import { CommissionReceiptFilters, type CommissionReceiptFilterLoaders } from "./commission-receipt-filters"

export type CommissionReceiptRowAction = "open" | "delete"

type RowActionHandlers = {
  access: PaymentAccessRules
  onAction: (record: CommissionReceiptRecord, action: CommissionReceiptRowAction) => void
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: CommissionReceiptRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{access.canUpdate ? "Edit receipt" : "View receipt"}</DropdownMenuItem>
        {access.canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete receipt
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Who paid: the buyer, or the factory with its supplier name. */
export function PayerCell({ record }: { record: CommissionReceiptRecord }) {
  return (
    <div className="max-w-52">
      <Badge variant={record.payerType === "FACTORY" ? "secondary" : "outline"} className="rounded-full px-2 py-0 text-[11px]">
        {payerLabel(record.payerType)}
      </Badge>
      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400" title={record.payerName ?? undefined}>
        {record.payerName || record.buyerName || record.supplierName || "-"}
      </p>
    </div>
  )
}

export function ActiveCommissionReceiptsSection({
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
  data: CommissionReceiptRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: CommissionReceiptFilterValues
  loaders: CommissionReceiptFilterLoaders
  onFilterChange: (next: CommissionReceiptFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No commission receipts found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<CommissionReceiptRecord>[]>(() => [
    {
      id: "receiptNo",
      header: "Receipt No",
      cell: ({ row }) => (
        <div className="max-w-48 pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.receiptNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{formatDay(row.original.receiptDate)}</p>
        </div>
      ),
    },
    {
      id: "payer",
      header: "Paid By",
      cell: ({ row }) => <PayerCell record={row.original} />,
    },
    {
      id: "bank",
      header: "Bank / Reference",
      cell: ({ row }) => (
        <div className="max-w-52">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.bankName ?? undefined}>{row.original.bankName || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.reference ?? undefined}>{row.original.reference || "-"}</p>
        </div>
      ),
    },
    {
      id: "jobs",
      header: "Jobs / POs",
      cell: ({ row }) => (
        <div className="max-w-56">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.jobNos ?? undefined}>{row.original.jobNos || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.poNos ?? undefined}>{row.original.poNos || "-"}</p>
        </div>
      ),
    },
    {
      id: "amount",
      header: () => <span className="block text-right">Amount</span>,
      cell: ({ row }) => (
        <p className="whitespace-nowrap text-right text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100">{moneyIn(row.original.currencyCode, row.original.totalAmount)}</p>
      ),
    },
    ...appAuditColumns<CommissionReceiptRecord>(),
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
    onFilterChange(EMPTY_RECEIPT_FILTERS)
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
          icon={<Percent className="size-5" />}
          title="No commission receipts found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Record commission received from a buyer or a factory against the statement's rows with the New button."
                : "No commission receipts are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["receiptNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        receiptNo: "h-8 py-1",
        payer: "h-8 py-1",
        bank: "h-8 py-1",
        jobs: "h-8 py-1",
        amount: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<CommissionReceiptFilters idPrefix="filterCommissionReceipt-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.receiptNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{record.payerName || "-"}</p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>
          <div className="mt-3">
            <PayerCell record={record} />
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Receipt Date: {formatDay(record.receiptDate)}</p>
            <p>Jobs: {record.jobNos || "-"}</p>
            <p>{moneyIn(record.currencyCode, record.totalAmount)}</p>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
