"use client"

import { useMemo } from "react"
import { MoreHorizontal, ReceiptText } from "lucide-react"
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
import { cn } from "@/lib/utils"

import {
  EMPTY_FILTERS,
  formatDay,
  formatMoney,
  formatQty,
  INVOICE_STATUS_LABELS,
  invoiceLabel,
  type CommercialInvoiceAccessRules,
  type CommercialInvoiceFilterValues,
  type CommercialInvoiceRecord,
  type PaginationMeta,
} from "../commercial-invoice.types"
import { CommercialInvoiceFilters, type CommercialInvoiceFilterLoaders } from "./commercial-invoice-filters"

export type CommercialInvoiceRowAction = "open" | "issue" | "reopen" | "pdf" | "excel" | "delete"

type RowActionHandlers = {
  access: CommercialInvoiceAccessRules
  onAction: (record: CommercialInvoiceRecord, action: CommercialInvoiceRowAction) => void
}

type ActiveCommercialInvoicesSectionProps = RowActionHandlers & {
  data: CommercialInvoiceRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: CommercialInvoiceFilterValues
  loaders: CommercialInvoiceFilterLoaders
  onFilterChange: (next: CommercialInvoiceFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

// The row menu is pinned to the right at every width, so it is always in reach (R22).
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

const STATUS_CLASS: Record<string, string> = {
  DRAFT: "border-slate-200 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200",
  ISSUED: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
}

export function InvoiceStatusBadge({ status, className }: { status?: string | null; className?: string }) {
  const value = status || "DRAFT"
  return (
    <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", STATUS_CLASS[value] ?? STATUS_CLASS.DRAFT, className)}>
      {INVOICE_STATUS_LABELS[value] ?? value}
    </Badge>
  )
}

/**
 * What the user may do with an invoice: a draft is edited, issued and deleted; an issued one only reopened, and not
 * while a buyer receipt settles it (the API's 409).
 */
export function invoiceSteps(record: Pick<CommercialInvoiceRecord, "status" | "shipmentStatus" | "receiptNos">, access: CommercialInvoiceAccessRules) {
  const draft = record.status !== "ISSUED"
  const shipmentLive = record.shipmentStatus !== "CANCELLED"
  return {
    edit: access.canUpdate && draft && shipmentLive,
    issue: access.canUpdate && draft && shipmentLive,
    reopen: access.canUpdate && !draft && !record.receiptNos,
    delete: access.canDelete && draft,
  }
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
        <ReceiptText className="size-5" />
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

function RowActions({ record, access, onAction }: RowActionHandlers & { record: CommercialInvoiceRecord }) {
  const steps = invoiceSteps(record, access)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{steps.edit ? "Edit invoice" : "View invoice"}</DropdownMenuItem>
        {steps.issue ? <DropdownMenuItem onSelect={() => onAction(record, "issue")}>Issue invoice</DropdownMenuItem> : null}
        {steps.reopen ? <DropdownMenuItem onSelect={() => onAction(record, "reopen")}>Reopen as draft</DropdownMenuItem> : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => onAction(record, "pdf")}>Export PDF</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onAction(record, "excel")}>Export Excel</DropdownMenuItem>
        {steps.delete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete invoice
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const money = (record: Pick<CommercialInvoiceRecord, "currencyCode">, value: number | null | undefined) =>
  `${record.currencyCode ? `${record.currencyCode} ` : ""}${formatMoney(value)}`

export function ActiveCommercialInvoicesSection({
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
}: ActiveCommercialInvoicesSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No commercial invoices found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<CommercialInvoiceRecord>[]>(() => [
    {
      id: "invoiceNo",
      header: "Invoice No",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="whitespace-nowrap text-xs font-semibold text-slate-950 dark:text-slate-50">{invoiceLabel(row.original)}</p>
          <p className="whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">{formatDay(row.original.invoiceDate)}</p>
        </div>
      ),
    },
    {
      id: "shipment",
      header: "Shipment / Buyer",
      cell: ({ row }) => (
        <div className="max-w-48">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200">{row.original.shipmentNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.buyerName ?? undefined}>{row.original.buyerName || "-"}</p>
        </div>
      ),
    },
    {
      id: "poStyle",
      header: "PO / Style",
      cell: ({ row }) => (
        <div className="max-w-56">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.poNos ?? undefined}>{row.original.poNos || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.styleNos ?? undefined}>{row.original.styleNos || "-"}</p>
        </div>
      ),
    },
    {
      id: "lc",
      header: "L/C · EXP",
      cell: ({ row }) => (
        <div className="max-w-40">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200">{row.original.lcNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.expNo || "-"}</p>
        </div>
      ),
    },
    {
      id: "quantity",
      header: () => <span className="block text-right">Qty (Pcs)</span>,
      cell: ({ row }) => <span className="block text-right text-xs tabular-nums text-slate-700 dark:text-slate-200">{formatQty(row.original.totalQuantity)}</span>,
    },
    {
      id: "amount",
      header: () => <span className="block text-right">Net Amount</span>,
      cell: ({ row }) => (
        <span className="block whitespace-nowrap text-right text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100">{money(row.original, row.original.netAmount)}</span>
      ),
    },
    {
      id: "payment",
      header: () => <span className="block text-right">Received / Outstanding</span>,
      cell: ({ row }) => {
        const record = row.original
        if (record.status !== "ISSUED") return <span className="block text-right text-xs text-slate-400">-</span>
        const outstanding = record.outstandingAmount ?? 0
        return (
          <div className="text-right" title={record.receiptNos ? `Receipts: ${record.receiptNos}` : "No buyer receipt yet"}>
            <p className="whitespace-nowrap text-xs tabular-nums text-emerald-700 dark:text-emerald-300">{money(record, record.receivedAmount ?? 0)}</p>
            <p className={cn("whitespace-nowrap text-[11px] tabular-nums", outstanding > 0 ? "text-amber-700 dark:text-amber-300" : "text-slate-500 dark:text-slate-400")}>
              {outstanding > 0 ? `Due ${money(record, outstanding)}` : "Settled"}
            </p>
          </div>
        )
      },
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <InvoiceStatusBadge status={row.original.status} />,
    },
    ...appAuditColumns<CommercialInvoiceRecord>(),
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
          title="No commercial invoices found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Make the first commercial invoice of a shipment with the New button."
                : "No commercial invoices are available for the selected factory."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["invoiceNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        invoiceNo: "h-8 py-1",
        shipment: "h-8 py-1",
        poStyle: "h-8 py-1",
        lc: "h-8 py-1",
        quantity: "h-8 py-1",
        amount: "h-8 py-1",
        status: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <CommercialInvoiceFilters idPrefix="filterCommercialInvoice-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />
      }
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{invoiceLabel(record)}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                {record.shipmentNo || "-"} · {record.buyerName || "-"}
              </p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <InvoiceStatusBadge status={record.status} className="px-3 py-1" />
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Date: {formatDay(record.invoiceDate)}</p>
            <p>PO: {record.poNos || "-"} · Style: {record.styleNos || "-"}</p>
            <p>L/C: {record.lcNo || "-"} · EXP: {record.expNo || "-"}</p>
            <p>
              {formatQty(record.totalQuantity)} pcs · Net {money(record, record.netAmount)}
            </p>
            {record.status === "ISSUED" ? (
              <p>
                Received {money(record, record.receivedAmount ?? 0)} · {(record.outstandingAmount ?? 0) > 0 ? `Due ${money(record, record.outstandingAmount ?? 0)}` : "Settled"}
              </p>
            ) : null}
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
