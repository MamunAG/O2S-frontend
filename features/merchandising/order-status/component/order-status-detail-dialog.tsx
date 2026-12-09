"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { ClipboardPen, ExternalLink, Loader2 } from "lucide-react"
import { toast } from "sonner"
import type { ColumnDef } from "@tanstack/react-table"

import { AppDataSection } from "@/components/app-data-section"
import { AppDatePicker } from "@/components/app-date-picker"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { formatAuditDateTime } from "@/components/app-audit-columns"
import { ShipmentStatusBadge } from "@/features/merchandising/shipments/component/active-shipments-section"
import { cn } from "@/lib/utils"

import { fetchOrderStatusDetail, setTnaActualDate, type ApiContext } from "../order-status.api"
import {
  formatDay,
  formatQty,
  TASK_STATE_BADGE_CLASS,
  TASK_STATE_LABELS,
  todayValue,
  type OrderKey,
  type OrderProgressLine,
  type OrderStatusAccessRules,
  type OrderStatusColor,
  type OrderStatusDetail,
  type OrderStatusRow,
  type OrderStatusShipment,
  type OrderStatusTask,
} from "../order-status.types"
import { daysLeftText, StageProgress, StatusBadge } from "./order-status-section"

type Tab = "tna" | "progress" | "colors" | "shipments"

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "tna", label: "TNA" },
  { id: "progress", label: "Progress log" },
  { id: "colors", label: "Colour / size" },
  { id: "shipments", label: "Shipments" },
]

const CELL = "h-8 py-1"
const NUM_CELL = "h-8 py-1 text-right"
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-24 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

function Num({ value }: { value: number }) {
  return <p className="text-right text-xs tabular-nums">{formatQty(value)}</p>
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200/70 bg-slate-50/70 px-3 py-1.5 dark:border-white/10 dark:bg-white/5">
      <p className="truncate text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className="truncate text-sm font-semibold tabular-nums text-slate-950 dark:text-white">{value}</p>
      {hint ? <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">{hint}</p> : null}
    </div>
  )
}

// The TNA screen (lib/module-navigation.ts, Merchandising › TNA).
const TNA_PAGE_HREF = "/merchandising/production/tna"
const SHIPMENTS_PAGE_HREF = "/merchandising/production/orders/shipments"

/** A TNA task's actual date: a date picker for a user who may update, else the day as text. */
function ActualDateCell({
  task,
  canUpdate,
  saving,
  onChange,
}: {
  task: OrderStatusTask
  canUpdate: boolean
  saving: boolean
  onChange: (task: OrderStatusTask, value: string) => void
}) {
  if (!canUpdate) {
    return <p className="truncate text-xs">{formatDay(task.actualDate)}</p>
  }
  return (
    <div className="flex min-w-0 items-center gap-1">
      <AppDatePicker
        value={task.actualDate ?? ""}
        max={todayValue()}
        placeholder="Not done"
        onValueChange={(value) => onChange(task, value)}
        disabled={saving}
        className="h-7 w-full min-w-0 text-xs"
        aria-label={`${task.taskName} actual date`}
      />
      {saving ? <Loader2 className="size-3.5 shrink-0 animate-spin text-slate-400" /> : null}
    </div>
  )
}

type DetailProps = {
  ctx: ApiContext
  orderKey: OrderKey
  access: OrderStatusAccessRules
  refreshVersion: number
  onClose: () => void
  onChanged: () => void
  onUpdateProgress: (row: OrderStatusRow, progressDate?: string) => void
  onAuthFailure: (message: string) => boolean
}

/** Mounted only while open (keyed by the row), so each opening starts on the TNA tab and loads afresh. */
function OrderStatusDetailBody({ ctx, orderKey, access, refreshVersion, onClose, onChanged, onUpdateProgress, onAuthFailure }: DetailProps) {
  const [tab, setTab] = useState<Tab>("tna")
  const [localVersion, setLocalVersion] = useState(0)
  const requestKey = JSON.stringify([refreshVersion, localVersion])
  const [loaded, setLoaded] = useState<{ key: string; detail: OrderStatusDetail | null; error: string } | null>(null)
  const [savingTaskId, setSavingTaskId] = useState<string | null>(null)
  const loading = loaded?.key !== requestKey
  // The last answer stays on screen while a newer one loads (after a save), so nothing jumps.
  const detail = loaded?.detail ?? null
  const error = loading ? "" : loaded?.error ?? ""
  const { jobId, poId, styleId } = orderKey
  const canEnter = access.canCreate || access.canUpdate

  useEffect(() => {
    let cancelled = false
    fetchOrderStatusDetail(ctx, { jobId, poId, styleId })
      .then((answer) => {
        if (!cancelled) setLoaded({ key: requestKey, detail: answer, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load the order.")
        if (onAuthFailure(message)) return
        setLoaded((current) => ({ key: requestKey, detail: current?.detail ?? null, error: message }))
      })
    return () => {
      cancelled = true
    }
  }, [ctx, jobId, onAuthFailure, poId, requestKey, styleId])

  const changeActualDate = useCallback(async (task: OrderStatusTask, value: string) => {
    if ((task.actualDate ?? "") === value) return
    setSavingTaskId(task.tnaDetailId)
    try {
      await setTnaActualDate(ctx, task.tnaDetailId, value)
      toast.success(value ? `${task.taskName} marked done on ${formatDay(value)}.` : `${task.taskName} marked not done.`)
      setLocalVersion((current) => current + 1)
      onChanged()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to save the task's actual date.")
      if (!onAuthFailure(message)) toast.error(message)
    } finally {
      setSavingTaskId(null)
    }
  }, [ctx, onAuthFailure, onChanged])

  const taskColumns = useMemo<ColumnDef<OrderStatusTask>[]>(() => [
    {
      id: "task",
      header: "Task",
      cell: ({ row }) => <p className="truncate pl-2 text-xs font-medium" title={row.original.taskName}>{row.original.taskName}</p>,
    },
    { id: "planned", header: "Planned", cell: ({ row }) => <p className="text-xs">{formatDay(row.original.plannedDate)}</p> },
    {
      id: "actual",
      header: "Actual",
      cell: ({ row }) => (
        <ActualDateCell
          task={row.original}
          canUpdate={access.canUpdate}
          saving={savingTaskId === row.original.tnaDetailId}
          onChange={(task, value) => void changeActualDate(task, value)}
        />
      ),
    },
    {
      id: "state",
      header: "State",
      cell: ({ row }) => (
        <Badge variant="outline" className={cn("rounded-full px-2 py-0", TASK_STATE_BADGE_CLASS[row.original.state])}>
          {TASK_STATE_LABELS[row.original.state] ?? row.original.state}
        </Badge>
      ),
    },
    {
      id: "daysLate",
      header: () => <span className="block text-right">Days late</span>,
      cell: ({ row }) => <p className="text-right text-xs tabular-nums">{row.original.daysLate || "-"}</p>,
    },
    { id: "doneBy", header: "Done by", cell: ({ row }) => <p className="truncate text-xs">{row.original.actualByName || "-"}</p> },
  ], [access.canUpdate, changeActualDate, savingTaskId])

  const row = detail?.row ?? null

  const progressColumns = useMemo<ColumnDef<OrderProgressLine>[]>(() => [
    { id: "date", header: "Date", cell: ({ row: r }) => <p className="pl-2 text-xs font-medium">{formatDay(r.original.progressDate)}</p> },
    { id: "color", header: "Colour", cell: ({ row: r }) => <p className="truncate text-xs">{r.original.colorName || "-"}</p> },
    { id: "cut", header: () => <span className="block text-right">Cut</span>, cell: ({ row: r }) => <Num value={r.original.cutQty} /> },
    { id: "sewn", header: () => <span className="block text-right">Sewn</span>, cell: ({ row: r }) => <Num value={r.original.sewnQty} /> },
    { id: "finished", header: () => <span className="block text-right">Finished</span>, cell: ({ row: r }) => <Num value={r.original.finishedQty} /> },
    { id: "packed", header: () => <span className="block text-right">Packed</span>, cell: ({ row: r }) => <Num value={r.original.packedQty} /> },
    {
      id: "remarks",
      header: "Remarks",
      cell: ({ row: r }) => <p className="truncate text-xs" title={r.original.remarks ?? undefined}>{r.original.remarks || "-"}</p>,
    },
    {
      id: "entered",
      header: "Entered",
      cell: ({ row: r }) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-medium">{r.original.updatedByName || r.original.createdByName || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {formatAuditDateTime(r.original.updatedDate || r.original.createdDate)}
          </p>
        </div>
      ),
    },
    ...(canEnter && row
      ? [
          {
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row: r }) => (
              <div className="flex justify-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 rounded-lg px-2 text-xs"
                  onClick={() => onUpdateProgress(row, r.original.progressDate)}
                >
                  Edit day
                </Button>
              </div>
            ),
          } satisfies ColumnDef<OrderProgressLine>,
        ]
      : []),
  ], [canEnter, onUpdateProgress, row])

  const colorColumns = useMemo<ColumnDef<OrderStatusColor>[]>(() => [
    { id: "color", header: "Colour", cell: ({ row: r }) => <p className="truncate pl-2 text-xs font-medium">{r.original.colorName || "-"}</p> },
    {
      id: "sizes",
      header: "Sizes",
      cell: ({ row: r }) => {
        const text = r.original.sizes.map((size) => `${size.sizeName} ${formatQty(size.orderQty)}`).join(" · ")
        return <p className="truncate text-xs" title={text}>{text || "-"}</p>
      },
    },
    { id: "orderQty", header: () => <span className="block text-right">Order</span>, cell: ({ row: r }) => <Num value={r.original.orderQty} /> },
    { id: "cut", header: () => <span className="block text-right">Cut</span>, cell: ({ row: r }) => <StageProgress value={r.original.cutQty} order={r.original.orderQty} /> },
    { id: "sewn", header: () => <span className="block text-right">Sewn</span>, cell: ({ row: r }) => <StageProgress value={r.original.sewnQty} order={r.original.orderQty} /> },
    { id: "finished", header: () => <span className="block text-right">Finished</span>, cell: ({ row: r }) => <StageProgress value={r.original.finishedQty} order={r.original.orderQty} /> },
    { id: "packed", header: () => <span className="block text-right">Packed</span>, cell: ({ row: r }) => <StageProgress value={r.original.packedQty} order={r.original.orderQty} /> },
    { id: "shipped", header: () => <span className="block text-right">Shipped</span>, cell: ({ row: r }) => <StageProgress value={r.original.shippedQty} order={r.original.orderQty} /> },
    {
      id: "balance",
      header: () => <span className="block text-right">To ship</span>,
      cell: ({ row: r }) => <Num value={Math.max(0, r.original.orderQty - r.original.shippedQty)} />,
    },
  ], [])

  const shipmentColumns = useMemo<ColumnDef<OrderStatusShipment>[]>(() => [
    { id: "shipmentNo", header: "Shipment No", cell: ({ row: r }) => <p className="truncate pl-2 text-xs font-medium">{r.original.shipmentNo || "-"}</p> },
    { id: "status", header: "Status", cell: ({ row: r }) => <ShipmentStatusBadge status={r.original.status} /> },
    { id: "planned", header: "Planned Ex-Factory", cell: ({ row: r }) => <p className="text-xs">{formatDay(r.original.plannedExFactoryDate)}</p> },
    { id: "actual", header: "Actual Ex-Factory", cell: ({ row: r }) => <p className="text-xs">{formatDay(r.original.actualExFactoryDate)}</p> },
    { id: "shipMode", header: "Ship Mode", cell: ({ row: r }) => <p className="truncate text-xs">{r.original.shipModeName || "-"}</p> },
    { id: "quantity", header: () => <span className="block text-right">Qty</span>, cell: ({ row: r }) => <Num value={r.original.quantity} /> },
  ], [])

  return (
    <div className="flex max-h-[90dvh] min-w-0 flex-col sm:max-h-[calc(100vh-2rem)]">
      <div className="border-b border-slate-200/70 py-1 pl-6 pr-10 dark:border-white/10">
        <DialogHeader className="gap-0.5">
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {row ? `${row.poNo} · ${row.styleNo}` : "Order"}
            {row ? <StatusBadge row={row} /> : null}
          </DialogTitle>
          <DialogDescription className="truncate">
            {row
              ? `${row.jobNo} · ${row.buyerName || "-"}${row.styleName ? ` · ${row.styleName}` : ""} — ${row.statusReason}`
              : "অর্ডারের TNA, দৈনিক অগ্রগতি ও রঙ-সাইজ অনুযায়ী হিসাব।"}
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
            {error}
          </div>
        ) : null}
      </div>

      <ScrollArea
        className="min-h-0 w-full min-w-0 max-w-full flex-1"
        viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
      >
        <div className="space-y-3 px-4 py-3 sm:px-6">
          {!detail ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-48 w-full rounded-2xl" />
            </div>
          ) : (
            <>
              {row ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  <Stat label="Order" value={formatQty(row.orderQty)} hint={row.placedWith || "Not placed"} />
                  <Stat label="Sewn" value={formatQty(row.sewnQty)} hint={`${formatQty(row.sewnPerDay)} pcs/day (7 days)`} />
                  <Stat label="Packed" value={formatQty(row.packedQty)} />
                  <Stat label="Shipped" value={formatQty(row.shippedQty)} hint={`To ship ${formatQty(Math.max(0, row.orderQty - row.shippedQty))}`} />
                  <Stat label="Ship date" value={formatDay(row.shipDate)} hint={row.status === "SHIPPED" ? "Shipped" : daysLeftText(row.daysLeft)} />
                  <Stat label="Last progress" value={formatDay(row.lastProgressDate)} />
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div role="tablist" aria-label="Order details" className="flex flex-wrap gap-1">
                  {TABS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={tab === item.id}
                      onClick={() => setTab(item.id)}
                      className={cn(
                        "rounded-lg border px-3 py-1 text-xs font-medium transition-colors",
                        tab === item.id
                          ? "border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                          : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10",
                      )}
                    >
                      {item.label}
                      {item.id === "tna" && row && row.overdueTasks > 0 ? (
                        <span className="ml-1 text-red-600 dark:text-red-300">({row.overdueTasks})</span>
                      ) : null}
                    </button>
                  ))}
                </div>
                {/* The screen where this tab's records are made (TNA, or Shipment on the Shipments tab), in a new tab. */}
                <a
                  href={tab === "shipments" ? SHIPMENTS_PAGE_HREF : TNA_PAGE_HREF}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={tab === "shipments" ? "Open the Shipments page in a new tab" : "Open the TNA page in a new tab"}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 underline-offset-2 hover:underline dark:text-blue-300"
                >
                  {tab === "shipments" ? "Shipments page" : "TNA page"}
                  <ExternalLink className="size-3" />
                </a>
              </div>

              {tab === "tna" ? (
                <div className="space-y-1">
                  <AppDataSection
                    data={detail.tasks}
                    columns={taskColumns}
                    getRowId={(task) => task.tnaDetailId}
                    columnResizeStorageKey="order-status-tna"
                    columnClassNames={{ task: `${CELL} w-48`, planned: `${CELL} w-28`, actual: `${CELL} w-40`, state: `${CELL} w-24`, daysLate: `${NUM_CELL} w-20`, doneBy: `${CELL} w-32` }}
                    emptyState={<p className="p-6 text-center text-xs text-slate-500">এই জবের কোনো TNA নেই। TNA page লিংক থেকে TNA তৈরি করুন।</p>}
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Actual-এ কাজ শেষের দিনটি বেছে নিন; আবার একই দিনে ক্লিক করলে মুছে যায় (কাজ বাকি)। ভবিষ্যতের দিন দেওয়া যায় না।
                  </p>
                </div>
              ) : tab === "progress" ? (
                <AppDataSection
                  data={detail.progress}
                  columns={progressColumns}
                  getRowId={(line, index) => line.id || String(index)}
                  columnResizeStorageKey="order-status-progress"
                  columnClassNames={{
                    date: `${CELL} w-28`,
                    color: `${CELL} w-32`,
                    cut: `${NUM_CELL} w-20`,
                    sewn: `${NUM_CELL} w-20`,
                    finished: `${NUM_CELL} w-20`,
                    packed: `${NUM_CELL} w-20`,
                    remarks: `${CELL} w-40`,
                    entered: `${CELL} w-40`,
                    actions: PINNED_ACTIONS_CLASS,
                  }}
                  emptyState={<p className="p-6 text-center text-xs text-slate-500">No progress entered yet.</p>}
                />
              ) : tab === "colors" ? (
                <AppDataSection
                  data={detail.colors}
                  columns={colorColumns}
                  getRowId={(color) => color.colorId}
                  columnResizeStorageKey="order-status-colors"
                  columnClassNames={{
                    color: `${CELL} w-32`,
                    sizes: `${CELL} w-56`,
                    orderQty: `${NUM_CELL} w-20`,
                    cut: `${NUM_CELL} w-24`,
                    sewn: `${NUM_CELL} w-24`,
                    finished: `${NUM_CELL} w-24`,
                    packed: `${NUM_CELL} w-24`,
                    shipped: `${NUM_CELL} w-24`,
                    balance: `${NUM_CELL} w-20`,
                  }}
                  emptyState={<p className="p-6 text-center text-xs text-slate-500">No colours on the job lines.</p>}
                />
              ) : (
                <div className="space-y-1">
                  <AppDataSection
                    data={detail.shipments ?? []}
                    columns={shipmentColumns}
                    getRowId={(shipment) => shipment.id}
                    columnResizeStorageKey="order-status-shipments"
                    columnClassNames={{
                      shipmentNo: `${CELL} w-32`,
                      status: `${CELL} w-24`,
                      planned: `${CELL} w-32`,
                      actual: `${CELL} w-32`,
                      shipMode: `${CELL} w-28`,
                      quantity: `${NUM_CELL} w-24`,
                    }}
                    emptyState={<p className="p-6 text-center text-xs text-slate-500">No shipment carries this PO and style yet.</p>}
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Shipped ও Arrived শিপমেন্টের পরিমাণই এখানে Shipped হিসেবে গোনা হয়; Planned / Booked শিপমেন্ট এখনো ফ্যাক্টরিতে। শিপমেন্ট তৈরি ও বুক করুন Shipments page থেকে।
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </ScrollArea>

      <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
          >
            Close
          </Button>
          {canEnter && row ? (
            <Button
              type="button"
              onClick={() => onUpdateProgress(row)}
              className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
            >
              <ClipboardPen className="size-4 sm:size-3.5" />
              Update progress
            </Button>
          ) : null}
        </DialogFooter>
      </div>
    </div>
  )
}

/** One row opened (90% dialog): its TNA tasks with actual dates, the daily progress and the colour / size breakdown. */
export function OrderStatusDetailDialog({ open, orderKey, ...body }: Omit<DetailProps, "orderKey"> & { open: boolean; orderKey: OrderKey | null }) {
  return (
    <Dialog
      open={open && Boolean(orderKey)}
      onOpenChange={(next) => {
        if (!next) body.onClose()
      }}
    >
      <DialogContent className="grid-cols-[minmax(0,1fr)] overflow-hidden p-0 sm:max-w-5xl">
        {orderKey ? <OrderStatusDetailBody key={`${orderKey.jobId}:${orderKey.poId}:${orderKey.styleId}`} orderKey={orderKey} {...body} /> : null}
      </DialogContent>
    </Dialog>
  )
}
