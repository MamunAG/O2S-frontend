"use client"

import { useMemo } from "react"
import { Banknote, MoreHorizontal } from "lucide-react"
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
  btbLabel,
  EMPTY_FILTERS,
  formatDay,
  methodLabel,
  type PaginationMeta,
  type SupplierPaymentFilterValues,
  type SupplierPaymentRecord,
} from "../supplier-payment.types"
import { SupplierPaymentFilters, type SupplierPaymentFilterLoaders } from "./supplier-payment-filters"

export type SupplierPaymentRowAction = "open" | "delete"

type RowActionHandlers = {
  access: PaymentAccessRules
  onAction: (record: SupplierPaymentRecord, action: SupplierPaymentRowAction) => void
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: SupplierPaymentRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{access.canUpdate ? "Edit payment" : "View payment"}</DropdownMenuItem>
        {access.canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete payment
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The method, with the back-to-back L/C for a maturity payment. */
export function MethodCell({ record }: { record: SupplierPaymentRecord }) {
  return (
    <div className="max-w-48">
      <Badge variant={record.paymentMethod === "BTB_LC_MATURITY" ? "secondary" : "outline"} className="rounded-full px-2 py-0 text-[11px]">
        {methodLabel(record.paymentMethod)}
      </Badge>
      {record.backToBackLcNo ? (
        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{btbLabel(record.backToBackLcNo, record.backToBackLcBankNo)}</p>
      ) : null}
    </div>
  )
}

export function ActiveSupplierPaymentsSection({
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
  data: SupplierPaymentRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: SupplierPaymentFilterValues
  loaders: SupplierPaymentFilterLoaders
  onFilterChange: (next: SupplierPaymentFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No supplier payments found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<SupplierPaymentRecord>[]>(() => [
    {
      id: "paymentNo",
      header: "Payment No",
      cell: ({ row }) => (
        <div className="max-w-48 pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.paymentNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{formatDay(row.original.paymentDate)}</p>
        </div>
      ),
    },
    {
      id: "supplier",
      header: "Supplier / Bank",
      cell: ({ row }) => (
        <div className="max-w-52">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.supplierName ?? undefined}>{row.original.supplierName || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.reference ?? undefined}>
            {[row.original.bankName, row.original.reference].filter(Boolean).join(" · ") || "-"}
          </p>
        </div>
      ),
    },
    {
      id: "method",
      header: "Method",
      cell: ({ row }) => <MethodCell record={row.original} />,
    },
    {
      id: "pis",
      header: "Supplier PI / PI No",
      cell: ({ row }) => (
        <div className="max-w-56">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.supplierPiNos ?? undefined}>{row.original.supplierPiNos || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.piNos ?? undefined}>{row.original.piNos || "-"}</p>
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
    ...appAuditColumns<SupplierPaymentRecord>(),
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
          icon={<Banknote className="size-5" />}
          title="No supplier payments found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Record a payment to a supplier against its proforma invoices with the New button."
                : "No supplier payments are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["paymentNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        paymentNo: "h-8 py-1",
        supplier: "h-8 py-1",
        method: "h-8 py-1",
        pis: "h-8 py-1",
        amount: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<SupplierPaymentFilters idPrefix="filterSupplierPayment-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.paymentNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{record.supplierName || "-"}</p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>
          <div className="mt-3">
            <MethodCell record={record} />
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Payment Date: {formatDay(record.paymentDate)}</p>
            <p>PIs: {record.supplierPiNos || "-"}</p>
            <p>{moneyIn(record.currencyCode, record.totalAmount)}</p>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
