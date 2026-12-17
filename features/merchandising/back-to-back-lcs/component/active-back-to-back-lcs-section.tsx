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
import { LcEmptyState, LcStatusBadge } from "@/features/merchandising/export-lcs/component/lc-common"

import {
  EMPTY_FILTERS,
  formatDay,
  formatMoney,
  type BackToBackLcAccessRules,
  type BackToBackLcFilterValues,
  type BackToBackLcRecord,
  type PaginationMeta,
} from "../back-to-back-lc.types"
import { BackToBackLcFilters, type BackToBackLcFilterLoaders } from "./back-to-back-lc-filters"

export type BackToBackLcRowAction = "open" | "reminder" | "openLc" | "close" | "cancel" | "reopen" | "delete"

type RowActionHandlers = {
  access: BackToBackLcAccessRules
  onAction: (record: BackToBackLcRecord, action: BackToBackLcRowAction) => void
}

type ActiveBackToBackLcsSectionProps = RowActionHandlers & {
  data: BackToBackLcRecord[]
  /** The signed-in user's own reminders per row (pending / sent), from the Reminders column. */
  reminderCounts: Record<string, ReminderCount>
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: BackToBackLcFilterValues
  loaders: BackToBackLcFilterLoaders
  onFilterChange: (next: BackToBackLcFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

// The row menu is pinned to the right at every width, so it is always in reach.
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

/**
 * What the user may do with a back to back L/C in its status (the API refuses the rest with a 409). One whose PIs are
 * paid on is not cancelled.
 */
export function backToBackLcSteps(record: Pick<BackToBackLcRecord, "status" | "paidAmount">, access: BackToBackLcAccessRules) {
  const status = record.status || "DRAFT"
  return {
    edit: access.canUpdate && (status === "DRAFT" || status === "OPENED"),
    open: access.canUpdate && status === "DRAFT",
    close: access.canUpdate && status === "OPENED",
    cancel: access.canUpdate && (status === "DRAFT" || status === "OPENED") && !(record.paidAmount ?? 0),
    reopen: access.canUpdate && (status === "CLOSED" || status === "CANCELLED"),
    delete: access.canDelete && status === "DRAFT",
  }
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: BackToBackLcRecord }) {
  const steps = backToBackLcSteps(record, access)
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
          {steps.edit ? (record.status === "OPENED" ? "Amend L/C" : "Edit L/C") : "View L/C"}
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

export const btbMoney = (record: Pick<BackToBackLcRecord, "currencyCode">, value: number | null | undefined) =>
  `${record.currencyCode ? `${record.currencyCode} ` : ""}${formatMoney(value)}`

export function ActiveBackToBackLcsSection({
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
}: ActiveBackToBackLcsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No back to back L/Cs found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<BackToBackLcRecord>[]>(() => [
    {
      id: "lcNo",
      header: "L/C No",
      cell: ({ row }) => (
        <div className="max-w-48 pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.lcNo ?? undefined}>{row.original.lcNo || "Not given yet"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{[row.original.btbNo, formatDay(row.original.lcDate || row.original.applicationDate)].filter(Boolean).join(" · ")}</p>
        </div>
      ),
    },
    {
      id: "exportLc",
      header: "Export L/C / Buyer",
      cell: ({ row }) => (
        <div className="max-w-48">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.exportLcNo ?? undefined}>{row.original.exportLcNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.buyerName ?? undefined}>{row.original.buyerName || "-"}</p>
        </div>
      ),
    },
    {
      id: "supplier",
      header: "Supplier / PIs",
      cell: ({ row }) => (
        <div className="max-w-56">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.supplierName ?? undefined}>{row.original.supplierName || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.piNos ?? undefined}>{row.original.piNos || "-"}</p>
        </div>
      ),
    },
    {
      id: "expiry",
      header: "Expiry / Tenor",
      cell: ({ row }) => (
        <div>
          <p className="whitespace-nowrap text-xs text-slate-700 dark:text-slate-200">{formatDay(row.original.expiryDate)}</p>
          <p className="whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">{row.original.tenorDays ? `${row.original.tenorDays} days` : "At sight"}</p>
        </div>
      ),
    },
    {
      id: "value",
      header: () => <span className="block text-right">L/C Value / Paid</span>,
      cell: ({ row }) => (
        <div className="text-right">
          <p className="whitespace-nowrap text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100">{btbMoney(row.original, row.original.lcValue)}</p>
          <p className="whitespace-nowrap text-[11px] tabular-nums text-emerald-700 dark:text-emerald-300">Paid {formatMoney(row.original.paidAmount ?? 0)}</p>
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
          label={row.original.lcNo || row.original.btbNo || "the L/C"}
          onOpen={() => onAction(row.original, "reminder")}
        />
      ),
    },
    ...appAuditColumns<BackToBackLcRecord>(),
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
          title="No back to back L/Cs found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Open the first back to back L/C against an export L/C with the New button."
                : "No back to back L/Cs are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["lcNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        lcNo: "h-8 py-1",
        exportLc: "h-8 py-1",
        supplier: "h-8 py-1",
        expiry: "h-8 py-1",
        value: "h-8 py-1",
        status: "h-8 py-1",
        reminders: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<BackToBackLcFilters idPrefix="filterBackToBackLc-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.lcNo || "L/C no. not given yet"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                {record.btbNo || "-"} · {record.supplierName || "-"}
              </p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <LcStatusBadge status={record.status} className="px-3 py-1" />
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Export L/C: {record.exportLcNo || "-"} · {record.buyerName || "-"}</p>
            <p>PIs: {record.piNos || "-"}</p>
            <p>
              Value {btbMoney(record, record.lcValue)} · Paid {formatMoney(record.paidAmount ?? 0)} · Expiry {formatDay(record.expiryDate)}
            </p>
            <div className="flex items-center gap-2">
              <span>Reminders:</span>
              <ReminderCountCell count={reminderCounts[record.id]} label={record.lcNo || record.btbNo || "the L/C"} onOpen={() => onAction(record, "reminder")} />
            </div>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
