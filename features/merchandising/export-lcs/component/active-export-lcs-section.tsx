"use client"

import { useMemo } from "react"
import { Bell, MoreHorizontal } from "lucide-react"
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
import { ReminderCountCell } from "@/features/reminders/component/record-reminders-dialog"
import type { ReminderCount } from "@/features/reminders/reminders.types"

import {
  CONTRACT_TYPE_LABELS,
  EMPTY_FILTERS,
  formatDay,
  formatMoney,
  formatQty,
  type ExportLcAccessRules,
  type ExportLcFilterValues,
  type ExportLcRecord,
  type PaginationMeta,
} from "../export-lc.types"
import { ExportLcFilters, type ExportLcFilterLoaders } from "./export-lc-filters"
import { LcEmptyState, LcStatusBadge } from "./lc-common"

export type ExportLcRowAction = "open" | "reminder" | "openLc" | "close" | "cancel" | "reopen" | "delete"

type RowActionHandlers = {
  access: ExportLcAccessRules
  onAction: (record: ExportLcRecord, action: ExportLcRowAction) => void
}

type ActiveExportLcsSectionProps = RowActionHandlers & {
  data: ExportLcRecord[]
  /** The signed-in user's own reminders per row (pending / sent), from the Reminders column. */
  reminderCounts: Record<string, ReminderCount>
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: ExportLcFilterValues
  loaders: ExportLcFilterLoaders
  onFilterChange: (next: ExportLcFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

// The row menu is pinned to the right at every width, so it is always in reach.
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

/** What the user may do with an export L/C in its status (the API refuses the rest with a 409). */
export function exportLcSteps(record: Pick<ExportLcRecord, "status">, access: ExportLcAccessRules) {
  const status = record.status || "DRAFT"
  return {
    edit: access.canUpdate && (status === "DRAFT" || status === "OPEN"),
    open: access.canUpdate && status === "DRAFT",
    close: access.canUpdate && status === "OPEN",
    cancel: access.canUpdate && (status === "DRAFT" || status === "OPEN"),
    reopen: access.canUpdate && (status === "CLOSED" || status === "CANCELLED"),
    delete: access.canDelete && status === "DRAFT",
  }
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: ExportLcRecord }) {
  const steps = exportLcSteps(record, access)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>
          {steps.edit ? (record.status === "OPEN" ? "Amend L/C" : "Edit L/C") : "View L/C"}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onAction(record, "reminder")}>
          <Bell className="size-3.5" />
          Set reminder
        </DropdownMenuItem>
        {steps.open ? <DropdownMenuItem onSelect={() => onAction(record, "openLc")}>Open L/C</DropdownMenuItem> : null}
        {steps.close ? <DropdownMenuItem onSelect={() => onAction(record, "close")}>Close L/C</DropdownMenuItem> : null}
        {steps.reopen ? <DropdownMenuItem onSelect={() => onAction(record, "reopen")}>Reopen L/C</DropdownMenuItem> : null}
        {steps.cancel || steps.delete ? <DropdownMenuSeparator /> : null}
        {steps.cancel ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "cancel")}>
            Cancel L/C
          </DropdownMenuItem>
        ) : null}
        {steps.delete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
            Delete L/C
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export const lcMoney = (record: Pick<ExportLcRecord, "currencyCode">, value: number | null | undefined) =>
  `${record.currencyCode ? `${record.currencyCode} ` : ""}${formatMoney(value)}`

export function ActiveExportLcsSection({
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
}: ActiveExportLcsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No export L/Cs found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<ExportLcRecord>[]>(() => [
    {
      id: "lcNo",
      header: "L/C No",
      cell: ({ row }) => (
        <div className="max-w-48 pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.lcNo}>{row.original.lcNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {[row.original.elcNo, CONTRACT_TYPE_LABELS[row.original.contractType]].filter(Boolean).join(" · ")}
          </p>
        </div>
      ),
    },
    {
      id: "buyer",
      header: "Buyer / L/C Date",
      cell: ({ row }) => (
        <div className="max-w-48">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.buyerName ?? undefined}>{row.original.buyerName || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{formatDay(row.original.lcDate)}</p>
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
      id: "expiry",
      header: "Last Ship / Expiry",
      cell: ({ row }) => (
        <div>
          <p className="whitespace-nowrap text-xs text-slate-700 dark:text-slate-200">{formatDay(row.original.lastShipmentDate)}</p>
          <p className="whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">{formatDay(row.original.expiryDate)}</p>
        </div>
      ),
    },
    {
      id: "value",
      header: () => <span className="block text-right">L/C Value</span>,
      cell: ({ row }) => (
        <div className="text-right">
          <p className="whitespace-nowrap text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100">{lcMoney(row.original, row.original.lcValue)}</p>
          <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{formatQty(row.original.totalQuantity)} pcs</p>
        </div>
      ),
    },
    {
      id: "usage",
      header: () => <span className="block text-right">BTB / Invoiced · Realised</span>,
      cell: ({ row }) => (
        <div className="text-right">
          <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">{formatMoney(row.original.btbUsedAmount)}</p>
          <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {formatMoney(row.original.invoicedAmount)} · <span className="text-emerald-700 dark:text-emerald-300">{formatMoney(row.original.receivedAmount ?? 0)}</span>
          </p>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <LcStatusBadge status={row.original.status} />
          {row.original.amendmentNo > 0 ? <span className="text-[11px] text-slate-500 dark:text-slate-400">Amd {row.original.amendmentNo}</span> : null}
        </div>
      ),
    },
    {
      // the signed-in user's own reminders on the row: pending count, a click lists them and sets new ones
      id: "reminders",
      header: "Reminders",
      cell: ({ row }) => (
        <ReminderCountCell
          count={reminderCounts[row.original.id]}
          label={row.original.lcNo || row.original.elcNo || "the L/C"}
          onOpen={() => onAction(row.original, "reminder")}
        />
      ),
    },
    ...appAuditColumns<ExportLcRecord>(),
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
          title="No export L/Cs found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Enter the buyer's first L/C or sales contract with the New button."
                : "No export L/Cs are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["lcNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        lcNo: "h-8 py-1",
        buyer: "h-8 py-1",
        poStyle: "h-8 py-1",
        expiry: "h-8 py-1",
        value: "h-8 py-1",
        usage: "h-8 py-1",
        status: "h-8 py-1",
        reminders: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<ExportLcFilters idPrefix="filterExportLc-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.lcNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                {record.elcNo || "-"} · {record.buyerName || "-"}
              </p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <LcStatusBadge status={record.status} className="px-3 py-1" />
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>
              {CONTRACT_TYPE_LABELS[record.contractType]} · {formatDay(record.lcDate)} · Expiry {formatDay(record.expiryDate)}
            </p>
            <p>PO: {record.poNos || "-"} · Style: {record.styleNos || "-"}</p>
            <p>
              Value {lcMoney(record, record.lcValue)} · BTB {formatMoney(record.btbUsedAmount)} · Invoiced {formatMoney(record.invoicedAmount)} · Realised {formatMoney(record.receivedAmount ?? 0)}
            </p>
            <div className="flex items-center gap-2">
              <span>Reminders:</span>
              <ReminderCountCell count={reminderCounts[record.id]} label={record.lcNo || record.elcNo || "the L/C"} onOpen={() => onAction(record, "reminder")} />
            </div>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
