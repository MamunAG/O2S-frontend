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
import { cn } from "@/lib/utils"

import {
  buyerLabel,
  EMPTY_FILTERS,
  supplierLabel,
  formatDay,
  formatMoney,
  formatQty,
  statusLabel,
  type PaginationMeta,
  type WorkOrderAccessRules,
  type WorkOrderFilterValues,
  type WorkOrderRecord,
  type WorkOrderStatus,
} from "../work-order.types"
import { workOrderTypeLabel, type WorkOrderType } from "../work-order.const"
import { WorkOrderFilters, type WorkOrderOptionLoader } from "./work-order-filters"

export type WorkOrderRowAction = "open" | "issue" | "acknowledge" | "cancel" | "pdf" | "excel" | "delete"

type RowActionHandlers = {
  access: WorkOrderAccessRules
  onAction: (record: WorkOrderRecord, action: WorkOrderRowAction) => void
}

type ActiveWorkOrdersSectionProps = RowActionHandlers & {
  data: WorkOrderRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: WorkOrderFilterValues
  loadBuyerOptions: WorkOrderOptionLoader
  loadJobOptions: WorkOrderOptionLoader
  loadSupplierOptions: WorkOrderOptionLoader
  onFilterChange: (next: WorkOrderFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

// The row menu is pinned to the right at every width, so it is always in reach (R22).
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

const STATUS_BADGE_CLASS: Record<WorkOrderStatus, string> = {
  DRAFT: "border-slate-300 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200",
  ISSUED: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-200",
  ACKNOWLEDGED:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  CANCELLED: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200",
}

export function WorkOrderStatusBadge({ record, className }: { record: Pick<WorkOrderRecord, "status" | "revisionNo">; className?: string }) {
  return (
    <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", STATUS_BADGE_CLASS[record.status], className)}>
      {statusLabel(record.status)}
      {record.revisionNo > 0 ? ` · Rev. ${record.revisionNo}` : ""}
    </Badge>
  )
}

const TYPE_BADGE_CLASS: Record<WorkOrderType, string> = {
  ACCESSORIES: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-400/30 dark:bg-violet-500/10 dark:text-violet-200",
  FABRIC_PURCHASE: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-200",
  YARN: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200",
  EMBELLISHMENT: "border-pink-200 bg-pink-50 text-pink-700 dark:border-pink-400/30 dark:bg-pink-500/10 dark:text-pink-200",
}

export function WorkOrderTypeBadge({ type, className }: { type: WorkOrderType; className?: string }) {
  return (
    <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", TYPE_BADGE_CLASS[type], className)}>
      {workOrderTypeLabel(type)}
    </Badge>
  )
}

export function workOrderLabel(record?: Pick<WorkOrderRecord, "woNo"> | null) {
  return record?.woNo?.trim() || "this work order"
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
        <FileSignature className="size-5" />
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

/** Each status allows its own steps: a draft is edited, issued or deleted; an issued one acknowledged or cancelled. */
function RowActions({ record, access, onAction }: RowActionHandlers & { record: WorkOrderRecord }) {
  const editable = access.canUpdate && record.status !== "CANCELLED"
  const canIssue = access.canUpdate && record.status === "DRAFT"
  const canAcknowledge = access.canUpdate && record.status === "ISSUED"
  const canCancel = access.canUpdate && (record.status === "ISSUED" || record.status === "ACKNOWLEDGED")
  const canDelete = access.canDelete && record.status === "DRAFT"
  const hasSteps = canIssue || canAcknowledge || canCancel
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{editable ? "Edit work order" : "View work order"}</DropdownMenuItem>
        {hasSteps ? <DropdownMenuSeparator /> : null}
        {canIssue ? <DropdownMenuItem onSelect={() => onAction(record, "issue")}>Issue to supplier</DropdownMenuItem> : null}
        {canAcknowledge ? (
          <DropdownMenuItem onSelect={() => onAction(record, "acknowledge")}>Record acknowledgement</DropdownMenuItem>
        ) : null}
        {canCancel ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "cancel")}>
            Cancel work order
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => onAction(record, "pdf")}>Export PDF</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onAction(record, "excel")}>Export Excel</DropdownMenuItem>
        {canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete draft
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveWorkOrdersSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  access,
  loadBuyerOptions,
  loadJobOptions,
  loadSupplierOptions,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onAction,
}: ActiveWorkOrdersSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No work orders found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<WorkOrderRecord>[]>(() => [
    {
      id: "woType",
      header: "WO Type",
      cell: ({ row }) => (
        <div className="pl-4">
          <WorkOrderTypeBadge type={row.original.woType} />
        </div>
      ),
    },
    {
      id: "woNo",
      header: "WO No",
      cell: ({ row }) => (
        <div>
          <p className="whitespace-nowrap text-xs font-semibold text-slate-950 dark:text-slate-50">{workOrderLabel(row.original)}</p>
          <p className="max-w-56 truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.jobNos ?? undefined}>Job: {row.original.jobNos || "-"}</p>
          {row.original.poNos ? (
            <p className="max-w-56 truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.poNos}>PO: {row.original.poNos}</p>
          ) : null}
        </div>
      ),
    },
    {
      id: "woDate",
      header: "WO Date",
      cell: ({ row }) => <span className="text-xs">{formatDay(row.original.woDate)}</span>,
    },
    {
      id: "supplier",
      header: "Supplier",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{supplierLabel(row.original)}</span>,
    },
    {
      id: "buyer",
      header: "Buyer",
      cell: ({ row }) => (
        <span className="block max-w-48 truncate text-xs text-slate-700 dark:text-slate-200" title={buyerLabel(row.original)}>
          {buyerLabel(row.original)}
        </span>
      ),
    },
    {
      id: "quantity",
      header: () => <span className="block text-right">Qty</span>,
      cell: ({ row }) => <span className="block text-right text-xs tabular-nums">{formatQty(row.original.totalQuantity)}</span>,
    },
    {
      id: "amount",
      header: () => <span className="block text-right">Amount</span>,
      cell: ({ row }) => (
        <span className="block text-right text-xs tabular-nums">
          {formatMoney(row.original.totalAmount)} {row.original.currencies?.currencyCode ?? ""}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <WorkOrderStatusBadge record={row.original} />,
    },
    ...appAuditColumns<WorkOrderRecord>(),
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
          title="No work orders found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Create the first work order with the New button."
                : "No work orders are available for the selected factory."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["woType"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        woType: "h-8 py-1",
        woNo: "h-8 py-1",
        woDate: "h-8 py-1",
        supplier: "h-8 py-1",
        buyer: "h-8 py-1",
        quantity: "h-8 py-1",
        amount: "h-8 py-1",
        status: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <WorkOrderFilters
          idPrefix="filterWorkOrder-"
          filters={filters}
          loadBuyerOptions={loadBuyerOptions}
          loadJobOptions={loadJobOptions}
          loadSupplierOptions={loadSupplierOptions}
          onFilterChange={onFilterChange}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{workOrderLabel(record)}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{supplierLabel(record)}</p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <WorkOrderTypeBadge type={record.woType} className="px-3 py-1" />
            <WorkOrderStatusBadge record={record} className="px-3 py-1" />
            <Badge variant="outline" className="max-w-full truncate rounded-full px-3 py-1" title={buyerLabel(record)}>{buyerLabel(record)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>WO Date: {formatDay(record.woDate)}</p>
            <p>Job: {record.jobNos || "-"}</p>
            {record.poNos ? <p>PO: {record.poNos}</p> : null}
            <p>
              Qty: {formatQty(record.totalQuantity)} · Amount: {formatMoney(record.totalAmount)} {record.currencies?.currencyCode ?? ""}
            </p>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
