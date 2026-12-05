"use client"

import { useMemo, type ReactNode } from "react"
import { ClipboardList, MoreHorizontal } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { AppDataSection } from "@/components/app-data-section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

import {
  formatDay,
  formatQty,
  percentOf,
  rowId,
  STATUS_BADGE_CLASS,
  STATUS_LABELS,
  type OrderStatusAccessRules,
  type OrderStatusRow,
  type PaginationMeta,
} from "../order-status.types"

// R22: the row menu column is as narrow as its button and pinned to the right at every width.
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 print:hidden dark:border-white/10 dark:bg-slate-950"
const CELL_CLASS = "h-8 py-1"
const NUMBER_CELL_CLASS = "h-8 py-1 text-right"

const STAGES = [
  { id: "cut", label: "Cut", value: (row: OrderStatusRow) => row.cutQty },
  { id: "sewn", label: "Sewn", value: (row: OrderStatusRow) => row.sewnQty },
  { id: "packed", label: "Packed", value: (row: OrderStatusRow) => row.packedQty },
  { id: "shipped", label: "Shipped", value: (row: OrderStatusRow) => row.shippedQty },
] as const

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <ClipboardList className="size-5" />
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

export function StatusBadge({ row }: { row: Pick<OrderStatusRow, "status" | "statusReason"> }) {
  return (
    <Badge variant="outline" className={cn("rounded-full px-2 py-0", STATUS_BADGE_CLASS[row.status])} title={row.statusReason}>
      {STATUS_LABELS[row.status] ?? row.status}
    </Badge>
  )
}

/** A stage's pieces against the order, with a thin bar. */
export function StageProgress({ value, order, compact = false }: { value: number; order: number; compact?: boolean }) {
  const percent = percentOf(value, order)
  return (
    <div className="min-w-0 space-y-0.5">
      <div className={cn("flex items-baseline justify-end gap-1 tabular-nums", compact ? "text-[11px]" : "text-xs")}>
        <span className="font-medium text-slate-900 dark:text-slate-100">{formatQty(value)}</span>
        <span className="text-[10px] text-slate-500 dark:text-slate-400">{percent}%</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
        <div
          className={cn("h-full rounded-full", percent >= 100 ? "bg-emerald-500" : "bg-blue-500")}
          style={{ width: `${Math.min(100, percent)}%` }}
        />
      </div>
    </div>
  )
}

/** "12 days left", "Today", "3 days late". */
export function daysLeftText(daysLeft?: number | null) {
  if (daysLeft == null) return "No ship date"
  if (daysLeft === 0) return "Today"
  if (daysLeft > 0) return `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`
  return `${-daysLeft} day${daysLeft === -1 ? "" : "s"} late`
}

function ShipCell({ row }: { row: OrderStatusRow }) {
  const shipped = row.status === "SHIPPED"
  return (
    <div className="min-w-0">
      <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">{formatDay(row.shipDate)}</p>
      <p
        className={cn(
          "truncate text-[11px]",
          !shipped && row.daysLeft != null && row.daysLeft < 0 ? "text-red-600 dark:text-red-300" : "text-slate-500 dark:text-slate-400",
        )}
      >
        {shipped ? `Shipped ${formatDay(row.lastShippedDate)}` : daysLeftText(row.daysLeft)}
      </p>
    </div>
  )
}

function NextTaskCell({ row }: { row: OrderStatusRow }) {
  if (!row.nextTaskName) return <span className="text-xs text-slate-400">-</span>
  return (
    <div className="min-w-0">
      <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100" title={row.nextTaskName}>
        {row.nextTaskName}
      </p>
      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
        {formatDay(row.nextTaskDate)}
        {row.overdueTasks > 0 ? <span className="ml-1 text-red-600 dark:text-red-300">· {row.overdueTasks} overdue</span> : null}
      </p>
    </div>
  )
}

function RowActions({
  row,
  canEnter,
  onOpen,
  onUpdateProgress,
}: {
  row: OrderStatusRow
  canEnter: boolean
  onOpen: (row: OrderStatusRow) => void
  onUpdateProgress: (row: OrderStatusRow) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onOpen(row)}>Open details</DropdownMenuItem>
        {canEnter ? <DropdownMenuItem onSelect={() => onUpdateProgress(row)}>Update progress</DropdownMenuItem> : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function MobileLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      {children}
    </div>
  )
}

/**
 * The Order Status rows: one per job + PO + style, worked out by the API (no audit columns: a row is not a stored
 * record). The table is the page's printable part.
 */
export function OrderStatusSection({
  data,
  meta,
  page,
  limit,
  loading,
  filtersActive,
  filters,
  access,
  onPageChange,
  onLimitChange,
  onOpen,
  onUpdateProgress,
  onResetFilters,
}: {
  data: OrderStatusRow[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filtersActive: boolean
  filters: ReactNode
  access: OrderStatusAccessRules
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onOpen: (row: OrderStatusRow) => void
  onUpdateProgress: (row: OrderStatusRow) => void
  onResetFilters: () => void
}) {
  const canEnter = access.canCreate || access.canUpdate

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No orders found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<OrderStatusRow>[]>(() => [
    {
      id: "order",
      header: "PO / Style",
      cell: ({ row }) => (
        <button
          type="button"
          className="block w-full min-w-0 pl-2 text-left"
          onClick={() => onOpen(row.original)}
          title={`${row.original.poNo} · ${row.original.styleNo}${row.original.styleName ? ` (${row.original.styleName})` : ""}`}
        >
          <p className="truncate text-xs font-semibold text-slate-950 hover:underline dark:text-slate-50">
            {row.original.poNo} · {row.original.styleNo}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.jobNo}</p>
        </button>
      ),
    },
    {
      id: "buyer",
      header: "Buyer",
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate text-xs text-slate-900 dark:text-slate-100">{row.original.buyerName || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.placedWith ?? undefined}>
            {row.original.placedWith || "Not placed"}
          </p>
        </div>
      ),
    },
    {
      id: "orderQty",
      header: () => <span className="block text-right">Order</span>,
      cell: ({ row }) => <p className="text-right text-xs font-medium tabular-nums">{formatQty(row.original.orderQty)}</p>,
    },
    ...STAGES.map((stage) => ({
      id: stage.id,
      header: () => <span className="block text-right">{stage.label}</span>,
      cell: ({ row }) => <StageProgress value={stage.value(row.original)} order={row.original.orderQty} />,
    } satisfies ColumnDef<OrderStatusRow>)),
    {
      id: "ship",
      header: "Ship date",
      cell: ({ row }) => <ShipCell row={row.original} />,
    },
    {
      id: "nextTask",
      header: "Next TNA task",
      cell: ({ row }) => <NextTaskCell row={row.original} />,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <div className="min-w-0 space-y-0.5">
          <StatusBadge row={row.original} />
          <p className="truncate text-[10px] text-slate-500 dark:text-slate-400" title={row.original.statusReason}>
            {row.original.statusReason}
          </p>
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <RowActions row={row.original} canEnter={canEnter} onOpen={onOpen} onUpdateProgress={onUpdateProgress} />
        </div>
      ),
    },
  ], [canEnter, onOpen, onUpdateProgress])

  const emptyState = (
    <EmptyState
      title="No orders found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : "No job of the selected factory has PO lines yet. Add them in Job Entry."
      }
      actionLabel="Reset"
      onAction={filtersActive ? onResetFilters : undefined}
    />
  )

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
      getRowId={rowId}
      emptyState={emptyState}
      // Fixed widths: the table scrolls sideways inside its card instead of widening the page (R25).
      columnClassNames={{
        order: `${CELL_CLASS} w-44`,
        buyer: `${CELL_CLASS} w-36`,
        orderQty: `${NUMBER_CELL_CLASS} w-20`,
        cut: `${NUMBER_CELL_CLASS} w-24`,
        sewn: `${NUMBER_CELL_CLASS} w-24`,
        packed: `${NUMBER_CELL_CLASS} w-24`,
        shipped: `${NUMBER_CELL_CLASS} w-24`,
        ship: `${CELL_CLASS} w-28`,
        nextTask: `${CELL_CLASS} w-36`,
        status: `${CELL_CLASS} w-44`,
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={filters}
      renderMobileItem={(row) => (
        <article className="space-y-3 rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen(row)}>
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">
                {row.poNo} · {row.styleNo}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {row.jobNo} · {row.buyerName || "-"}
              </p>
            </button>
            <div className="flex shrink-0 items-center gap-1">
              <StatusBadge row={row} />
              <RowActions row={row} canEnter={canEnter} onOpen={onOpen} onUpdateProgress={onUpdateProgress} />
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.statusReason}</p>
          <div className="grid grid-cols-2 gap-3">
            <MobileLine label="Order">
              <p className="text-xs font-medium tabular-nums">{formatQty(row.orderQty)}</p>
            </MobileLine>
            <MobileLine label="Ship date">
              <ShipCell row={row} />
            </MobileLine>
            {STAGES.map((stage) => (
              <MobileLine key={stage.id} label={stage.label}>
                <StageProgress value={stage.value(row)} order={row.orderQty} compact />
              </MobileLine>
            ))}
          </div>
          <MobileLine label="Next TNA task">
            <NextTaskCell row={row} />
          </MobileLine>
        </article>
      )}
    />
  )
}
