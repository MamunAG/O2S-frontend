"use client"

import { useMemo } from "react"
import { Bell, FileSignature, MoreHorizontal } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines } from "@/components/app-audit-columns"
import { AppDataSection } from "@/components/app-data-section"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ReminderCountCell } from "@/features/reminders/component/record-reminders-dialog"
import type { ReminderCount } from "@/features/reminders/reminders.types"
import { LcEmptyState, LcStatusBadge } from "@/features/merchandising/export-lcs/component/lc-common"

import {
  EMPTY_FILTERS,
  formatDay,
  formatMoney,
  formatQty,
  isLocked,
  type PaginationMeta,
  type ProformaInvoiceAccessRules,
  type ProformaInvoiceFilterValues,
  type ProformaInvoiceRecord,
} from "../proforma-invoice.types"
import { ProformaInvoiceFilters, type ProformaInvoiceFilterLoaders } from "./proforma-invoice-filters"

export type ProformaInvoiceRowAction = "open" | "reminder" | "delete"

type RowActionHandlers = {
  access: ProformaInvoiceAccessRules
  onAction: (record: ProformaInvoiceRecord, action: ProformaInvoiceRowAction) => void
}

type ActiveProformaInvoicesSectionProps = RowActionHandlers & {
  data: ProformaInvoiceRecord[]
  /** The signed-in user's own reminders per row (pending / sent), from the Reminders column. */
  reminderCounts: Record<string, ReminderCount>
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: ProformaInvoiceFilterValues
  loaders: ProformaInvoiceFilterLoaders
  onFilterChange: (next: ProformaInvoiceFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

// The row menu is pinned to the right at every width, so it is always in reach.
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

export const piMoney = (record: Pick<ProformaInvoiceRecord, "currencyCode">, value: number | null | undefined) =>
  `${record.currencyCode ? `${record.currencyCode} ` : ""}${formatMoney(value)}`

/** The back-to-back L/C a PI is on, or "-". */
export function PiBtbCell({ record }: { record: Pick<ProformaInvoiceRecord, "backToBackLcNo" | "backToBackLcStatus"> }) {
  if (!record.backToBackLcNo && !record.backToBackLcStatus) return <span className="text-xs text-slate-400">-</span>
  return (
    <div className="flex min-w-0 items-center gap-1">
      <span className="truncate text-xs text-slate-700 dark:text-slate-200">{record.backToBackLcNo || "No L/C no. yet"}</span>
      <LcStatusBadge status={record.backToBackLcStatus} />
    </div>
  )
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: ProformaInvoiceRecord }) {
  const locked = isLocked(record)
  const canDelete = access.canDelete && !locked
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{access.canUpdate && !locked ? "Edit PI" : "View PI"}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onAction(record, "reminder")}>
          <Bell className="size-3.5" />
          Set reminder
        </DropdownMenuItem>
        {canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete PI
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveProformaInvoicesSection({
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
  reminderCounts,
}: ActiveProformaInvoicesSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No proforma invoices found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<ProformaInvoiceRecord>[]>(() => [
    {
      id: "piNo",
      header: "Supplier PI No",
      cell: ({ row }) => (
        <div className="max-w-48 pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.supplierPiNo}>{row.original.supplierPiNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{[row.original.piNo, formatDay(row.original.piDate)].filter(Boolean).join(" · ")}</p>
        </div>
      ),
    },
    {
      id: "supplier",
      header: "Supplier",
      cell: ({ row }) => (
        <p className="max-w-48 truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.supplierName ?? undefined}>{row.original.supplierName || "-"}</p>
      ),
    },
    {
      id: "workOrders",
      header: "WO / Job",
      cell: ({ row }) => (
        <div className="max-w-56">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.woNos ?? undefined}>{row.original.woNos || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.jobNos ?? undefined}>{row.original.jobNos || "-"}</p>
        </div>
      ),
    },
    {
      id: "validity",
      header: "Valid Until",
      cell: ({ row }) => <span className="whitespace-nowrap text-xs text-slate-700 dark:text-slate-200">{formatDay(row.original.validityDate)}</span>,
    },
    {
      id: "amount",
      header: () => <span className="block text-right">Amount</span>,
      cell: ({ row }) => (
        <div className="text-right">
          <p className="whitespace-nowrap text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100">{piMoney(row.original, row.original.totalAmount)}</p>
          <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{formatQty(row.original.totalQuantity)} qty</p>
        </div>
      ),
    },
    {
      id: "payment",
      header: () => <span className="block text-right">Paid / Payable</span>,
      cell: ({ row }) => {
        const record = row.original
        const payable = record.payableAmount ?? 0
        return (
          <div className="text-right" title={record.paymentNos ? `Payments: ${record.paymentNos}` : "No supplier payment yet"}>
            <p className="whitespace-nowrap text-xs tabular-nums text-emerald-700 dark:text-emerald-300">{piMoney(record, record.paidAmount ?? 0)}</p>
            <p className={cn("whitespace-nowrap text-[11px] tabular-nums", payable > 0 ? "text-amber-700 dark:text-amber-300" : "text-slate-500 dark:text-slate-400")}>
              {payable > 0 ? `Due ${piMoney(record, payable)}` : "Paid"}
            </p>
          </div>
        )
      },
    },
    {
      id: "btb",
      header: "Back to Back L/C",
      cell: ({ row }) => <PiBtbCell record={row.original} />,
    },
    {
      // the signed-in user's own reminders on the row: pending count, a click lists them and sets new ones
      id: "reminders",
      header: "Reminders",
      cell: ({ row }) => (
        <ReminderCountCell
          count={reminderCounts[row.original.id]}
          label={row.original.supplierPiNo || row.original.piNo || "the PI"}
          onOpen={() => onAction(row.original, "reminder")}
        />
      ),
    },
    ...appAuditColumns<ProformaInvoiceRecord>(),
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <RowActions record={row.original} access={access} onAction={onAction} />
        </div>
      ),
    },
  ], [access, onAction, reminderCounts])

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
          title="No proforma invoices found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Enter a supplier's PI against your issued work orders with the New button."
                : "No proforma invoices are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["piNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        piNo: "h-8 py-1",
        supplier: "h-8 py-1",
        workOrders: "h-8 py-1",
        validity: "h-8 py-1",
        amount: "h-8 py-1",
        btb: "h-8 py-1",
        reminders: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<ProformaInvoiceFilters idPrefix="filterProformaInvoice-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.supplierPiNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                {record.piNo || "-"} · {record.supplierName || "-"}
              </p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>PI Date: {formatDay(record.piDate)} · Valid until {formatDay(record.validityDate)}</p>
            <p>WO: {record.woNos || "-"} · Job: {record.jobNos || "-"}</p>
            <p>
              {formatQty(record.totalQuantity)} qty · {piMoney(record, record.totalAmount)}
            </p>
            <p>
              Paid {piMoney(record, record.paidAmount ?? 0)} · {(record.payableAmount ?? 0) > 0 ? `Due ${piMoney(record, record.payableAmount ?? 0)}` : "Paid in full"}
            </p>
            <div className="flex items-center gap-1">
              <span>Back to Back L/C:</span>
              <PiBtbCell record={record} />
            </div>
            <div className="flex items-center gap-2">
              <span>Reminders:</span>
              <ReminderCountCell count={reminderCounts[record.id]} label={record.supplierPiNo || record.piNo || "the PI"} onOpen={() => onAction(record, "reminder")} />
            </div>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
