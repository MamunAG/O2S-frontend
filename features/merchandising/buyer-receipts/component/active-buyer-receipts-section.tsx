"use client"

import { useMemo } from "react"
import { HandCoins, MoreHorizontal } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines } from "@/components/app-audit-columns"
import { AppDataSection } from "@/components/app-data-section"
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

import { EMPTY_FILTERS, formatDay, type BuyerReceiptFilterValues, type BuyerReceiptRecord, type PaginationMeta } from "../buyer-receipt.types"
import { BuyerReceiptFilters, type BuyerReceiptFilterLoaders } from "./buyer-receipt-filters"

export type BuyerReceiptRowAction = "open" | "delete"

type RowActionHandlers = {
  access: PaymentAccessRules
  onAction: (record: BuyerReceiptRecord, action: BuyerReceiptRowAction) => void
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: BuyerReceiptRecord }) {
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

export function ActiveBuyerReceiptsSection({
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
  data: BuyerReceiptRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: BuyerReceiptFilterValues
  loaders: BuyerReceiptFilterLoaders
  onFilterChange: (next: BuyerReceiptFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No buyer receipts found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<BuyerReceiptRecord>[]>(() => [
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
      id: "buyer",
      header: "Buyer / Bank",
      cell: ({ row }) => (
        <div className="max-w-52">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.buyerName ?? undefined}>{row.original.buyerName || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.reference ?? undefined}>
            {[row.original.bankName, row.original.reference].filter(Boolean).join(" · ") || "-"}
          </p>
        </div>
      ),
    },
    {
      id: "invoices",
      header: "Invoices / L/C",
      cell: ({ row }) => (
        <div className="max-w-56">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.invoiceNos ?? undefined}>{row.original.invoiceNos || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.lcNos ?? undefined}>{row.original.lcNos || "-"}</p>
        </div>
      ),
    },
    {
      id: "received",
      header: () => <span className="block text-right">Received</span>,
      cell: ({ row }) => (
        <div className="text-right">
          <p className="whitespace-nowrap text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100">{moneyIn(row.original.currencyCode, row.original.totalReceived)}</p>
          {row.original.totalDeduction ? (
            <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">Deducted {moneyIn(null, row.original.totalDeduction)}</p>
          ) : null}
        </div>
      ),
    },
    {
      id: "net",
      header: () => <span className="block text-right">Net Credited</span>,
      cell: ({ row }) => (
        <div className="text-right">
          <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">{moneyIn(row.original.currencyCode, row.original.netCredited)}</p>
          {row.original.bankCharges ? (
            <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">Charges {moneyIn(null, row.original.bankCharges)}</p>
          ) : null}
        </div>
      ),
    },
    ...appAuditColumns<BuyerReceiptRecord>(),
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
        <LcEmptyState
          icon={<HandCoins className="size-5" />}
          title="No buyer receipts found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Record a buyer's remittance against its issued commercial invoices with the New button."
                : "No buyer receipts are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["receiptNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        receiptNo: "h-8 py-1",
        buyer: "h-8 py-1",
        invoices: "h-8 py-1",
        received: "h-8 py-1",
        net: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<BuyerReceiptFilters idPrefix="filterBuyerReceipt-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.receiptNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{record.buyerName || "-"}</p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>
          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Receipt Date: {formatDay(record.receiptDate)}</p>
            <p>Invoices: {record.invoiceNos || "-"}</p>
            <p>
              Received {moneyIn(record.currencyCode, record.totalReceived)} · Net {moneyIn(record.currencyCode, record.netCredited)}
            </p>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
