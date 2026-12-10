"use client"

import { useMemo } from "react"
import { MoreHorizontal, Trash2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines, formatAuditDateTime } from "@/components/app-audit-columns"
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

import {
  EMPTY_FILTERS,
  formatDay,
  type PaginationMeta,
  type ProformaInvoiceAccessRules,
  type ProformaInvoiceFilterValues,
  type ProformaInvoiceRecord,
} from "../proforma-invoice.types"
import { piMoney } from "./active-proforma-invoices-section"
import { ProformaInvoiceFilters, type ProformaInvoiceFilterLoaders } from "./proforma-invoice-filters"

export type DeletedProformaInvoiceActionMode = "restore" | "permanent"

type DeletedProformaInvoicesSectionProps = {
  data: ProformaInvoiceRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: ProformaInvoiceFilterValues
  loaders: ProformaInvoiceFilterLoaders
  access: ProformaInvoiceAccessRules
  onFilterChange: (next: ProformaInvoiceFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (record: ProformaInvoiceRecord, mode: DeletedProformaInvoiceActionMode) => void
}

const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

function getDeletedByLabel(record: ProformaInvoiceRecord) {
  const user = record.deletedByName?.trim() || ""
  return user ? `Deleted by ${user}` : "Deleted item"
}

// Restore and Delete permanently both need Delete, as the API's restore / permanent routes do.
function RowActions({ record, onOpenAction }: { record: ProformaInvoiceRecord; onOpenAction: DeletedProformaInvoicesSectionProps["onOpenAction"] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open deleted proforma invoice actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onOpenAction(record, "restore")}>Restore PI</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(record, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedProformaInvoicesSection({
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
  onOpenAction,
}: DeletedProformaInvoicesSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  const hasActions = access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted proforma invoices found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<ProformaInvoiceRecord>[]>(() => [
    {
      id: "piNo",
      header: "Supplier PI No",
      cell: ({ row }) => (
        <div className="max-w-56 pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.supplierPiNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{[row.original.piNo, row.original.supplierName].filter(Boolean).join(" · ") || "-"}</p>
        </div>
      ),
    },
    {
      id: "piDate",
      header: "PI Date",
      cell: ({ row }) => <span className="text-xs text-slate-700 dark:text-slate-200">{formatDay(row.original.piDate)}</span>,
    },
    {
      id: "amount",
      header: () => <span className="block text-right">Amount</span>,
      cell: ({ row }) => (
        <span className="block whitespace-nowrap text-right text-xs tabular-nums text-slate-700 dark:text-slate-200">{piMoney(row.original, row.original.totalAmount)}</span>
      ),
    },
    ...appAuditColumns<ProformaInvoiceRecord>(),
    {
      id: "deleted",
      header: "Deleted At",
      cell: ({ row }) => (
        <div>
          <p className="text-xs text-slate-700 dark:text-slate-200">{formatAuditDateTime(row.original.deletedDate)}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{getDeletedByLabel(row.original)}</p>
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) =>
        hasActions ? (
          <div className="flex justify-center">
            <RowActions record={row.original} onOpenAction={onOpenAction} />
          </div>
        ) : null,
    },
  ], [hasActions, onOpenAction])

  return (
    <AppDataSection
      title="Deleted proforma invoices"
      collapsible
      defaultCollapsed
      headerBadges={
        <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-[11px]">
          {meta?.total ?? data.length} deleted
        </Badge>
      }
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
      leadingColumnIds={["piNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        piNo: "h-8 py-1",
        piDate: "h-8 py-1",
        amount: "h-8 py-1",
        deleted: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      emptyState={
        <LcEmptyState
          icon={<Trash2 className="size-5" />}
          title="No deleted proforma invoices found"
          description={filtersActive ? "Try clearing or relaxing the current filters." : "Deleted proforma invoices will appear here."}
        />
      }
      filters={
        <ProformaInvoiceFilters
          idPrefix="deletedProformaInvoice-"
          filters={filters}
          loaders={loaders}
          onFilterChange={onFilterChange}
          onReset={() => {
            onFilterChange(EMPTY_FILTERS)
            onPageChange(1)
          }}
        />
      }
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.supplierPiNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{[record.piNo, record.supplierName].filter(Boolean).join(" · ") || "-"}</p>
            </div>
            {hasActions ? <RowActions record={record} onOpenAction={onOpenAction} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>PI Date: {formatDay(record.piDate)} · {piMoney(record, record.totalAmount)}</p>
            <AppAuditLines record={record} />
            <p>Deleted At: {formatAuditDateTime(record.deletedDate)}</p>
            <p>{getDeletedByLabel(record)}</p>
          </div>
        </article>
      )}
    />
  )
}
