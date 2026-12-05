"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { FileText, Loader2, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { AppDatePicker } from "@/components/app-date-picker"
import { appGridCell } from "@/components/app-grid-keyboard"
import { APP_GRID_HEADER_CELL_CLASS, useAppGridColumnWidths, type AppGridColumn } from "@/components/app-grid-column-resize"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import {
  createProgressDay,
  deleteProgressDay,
  fetchProgressDay,
  updateProgressDay,
  type ApiContext,
} from "../order-status.api"
import {
  formatDay,
  formatQty,
  todayValue,
  type OrderKey,
  type OrderProgressDay,
  type OrderStatusAccessRules,
} from "../order-status.types"

/** What the dialog is opened on: the row's keys and the names its header shows. */
export type OrderProgressTarget = OrderKey & { jobNo: string; poNo: string; styleNo: string; progressDate?: string }

type QtyField = "cutQty" | "sewnQty" | "finishedQty" | "packedQty" | "shippedQty"

/** One colour as typed: quantities are text while editing ("" = 0). */
type DraftLine = { colorId: string; colorName: string; orderQty: number; remarks: string } & Record<QtyField, string>

const QTY_FIELDS: Array<{ field: QtyField; label: string }> = [
  { field: "cutQty", label: "Cut" },
  { field: "sewnQty", label: "Sewn" },
  { field: "finishedQty", label: "Finished" },
  { field: "packedQty", label: "Packed" },
  { field: "shippedQty", label: "Shipped" },
]

const GRID_ID = "order-progress-day"
const COLUMNS: AppGridColumn[] = [
  { id: "color", width: 160 },
  { id: "orderQty", width: 90 },
  ...QTY_FIELDS.map(({ field }) => ({ id: field, width: 96 })),
  { id: "remarks", width: 220 },
]

const MAX_QTY = 10_000_000
const REMARKS_MAX_LENGTH = 500

// R16 footer buttons; R30: Cancel and the main button one fixed width on desktop (Save carries an icon, so 80px).
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const TH_CLASS = "border-b border-slate-200 px-1.5 py-1.5 text-left font-medium whitespace-nowrap dark:border-white/10"
const TD_CLASS = "border-b border-slate-100 px-1.5 py-1 align-middle dark:border-white/5"
const INPUT_CLASS = "h-7 rounded-md px-2 text-right text-xs tabular-nums"

function qtyText(value: number) {
  return value ? String(value) : ""
}

function toDraft(day: OrderProgressDay): DraftLine[] {
  return day.lines.map((line) => ({
    colorId: line.colorId,
    colorName: line.colorName || "-",
    orderQty: Number(line.orderQty ?? 0),
    cutQty: qtyText(line.cutQty),
    sewnQty: qtyText(line.sewnQty),
    finishedQty: qtyText(line.finishedQty),
    packedQty: qtyText(line.packedQty),
    shippedQty: qtyText(line.shippedQty),
    remarks: line.remarks ?? "",
  }))
}

/** The first problem of the typed lines, or "". */
function problemOf(lines: DraftLine[], progressDate: string, exists: boolean) {
  if (!progressDate) return "Choose the date."
  if (progressDate > todayValue()) return "Progress cannot be entered for a future date."
  for (const line of lines) {
    for (const { field, label } of QTY_FIELDS) {
      const text = line[field].trim()
      if (!text) continue
      const value = Number(text)
      if (!Number.isFinite(value) || value < 0 || value > MAX_QTY) {
        return `${line.colorName}: ${label} must be a number from 0 to 10,000,000.`
      }
    }
    if (line.remarks.trim().length > REMARKS_MAX_LENGTH) return `${line.colorName}: remarks must be 500 characters or fewer.`
  }
  const hasData = lines.some((line) => QTY_FIELDS.some(({ field }) => Number(line[field] || 0) !== 0) || line.remarks.trim())
  if (!exists && !hasData) return "Enter a quantity for at least one colour."
  return ""
}

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

type OrderProgressFormProps = {
  ctx: ApiContext
  target: OrderProgressTarget
  access: OrderStatusAccessRules
  onClose: () => void
  onSaved: () => void
  onAuthFailure: (message: string) => boolean
}

/** Mounted only while open, so each opening starts on the target's day with nothing typed. */
function OrderProgressForm({ ctx, target, access, onClose, onSaved, onAuthFailure }: OrderProgressFormProps) {
  const [progressDate, setProgressDate] = useState(target.progressDate || todayValue())
  const [reloadVersion, setReloadVersion] = useState(0)
  const requestKey = JSON.stringify([progressDate, reloadVersion])
  // The day as the API last answered it, and the lines as typed, both for one request key: "loading" is derived.
  const [loaded, setLoaded] = useState<{ key: string; day: OrderProgressDay | null; error: string } | null>(null)
  const [draft, setDraft] = useState<{ key: string; lines: DraftLine[] } | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState("")
  const [saveTried, setSaveTried] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const grid = useAppGridColumnWidths(GRID_ID, COLUMNS)

  const loading = loaded?.key !== requestKey
  const day = loading ? null : loaded?.day ?? null
  const lines = draft?.key === requestKey ? draft.lines : []
  const exists = Boolean(day?.exists)
  const loadError = loading ? "" : loaded?.error ?? ""
  const { jobId, poId, styleId } = target

  useEffect(() => {
    if (!progressDate) return
    let cancelled = false
    fetchProgressDay(ctx, { jobId, poId, styleId }, progressDate)
      .then((answer) => {
        if (cancelled) return
        setLoaded({ key: requestKey, day: answer, error: "" })
        setDraft({ key: requestKey, lines: toDraft(answer) })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load the day's progress.")
        if (onAuthFailure(message)) return
        setLoaded({ key: requestKey, day: null, error: message })
        setDraft({ key: requestKey, lines: [] })
      })
    return () => {
      cancelled = true
    }
  }, [ctx, jobId, onAuthFailure, poId, progressDate, requestKey, styleId])

  const updateLine = useCallback((index: number, patch: Partial<DraftLine>) => {
    setDraft((current) =>
      current ? { ...current, lines: current.lines.map((line, i) => (i === index ? { ...line, ...patch } : line)) } : current,
    )
  }, [])

  const canSave = exists ? access.canUpdate : access.canCreate
  const problem = saveTried && !loading ? problemOf(lines, progressDate, exists) : ""
  const disabled = loading || saving || deleting

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled || !canSave || !day) return
    const firstProblem = problemOf(lines, progressDate, exists)
    if (firstProblem) {
      setSaveTried(true)
      return
    }

    setSaving(true)
    setSaveError("")
    try {
      const body = {
        progressDate,
        jobId,
        poId,
        styleId,
        lines: lines.map((line) => ({
          colorId: line.colorId,
          cutQty: Number(line.cutQty || 0),
          sewnQty: Number(line.sewnQty || 0),
          finishedQty: Number(line.finishedQty || 0),
          packedQty: Number(line.packedQty || 0),
          shippedQty: Number(line.shippedQty || 0),
          remarks: line.remarks.trim() || null,
        })),
      }
      const saved = exists ? await updateProgressDay(ctx, body) : await createProgressDay(ctx, body)
      toast.success(exists ? `Progress for ${formatDay(progressDate)} updated.` : `Progress for ${formatDay(progressDate)} saved.`)
      onSaved()
      // R32: the dialog stays open and shows the day as the API stored it.
      setLoaded({ key: requestKey, day: saved, error: "" })
      setDraft({ key: requestKey, lines: toDraft(saved) })
      setSaveTried(false)
    } catch (caught) {
      const message = errorMessage(caught, "Unable to save the progress.")
      if (!onAuthFailure(message)) {
        setSaveError(message)
        toast.error(message)
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await deleteProgressDay(ctx, { jobId, poId, styleId }, progressDate)
      toast.success(`Progress for ${formatDay(progressDate)} deleted.`)
      setConfirmDelete(false)
      onSaved()
      setReloadVersion((current) => current + 1)
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the day's progress.")
      if (!onAuthFailure(message)) toast.error(message)
    } finally {
      setDeleting(false)
    }
  }

  const error = saveError || loadError || problem

  return (
    <form className="flex max-h-[95dvh] min-w-0 flex-col sm:max-h-[calc(100vh-2rem)]" noValidate onSubmit={handleSubmit}>
      <div className="border-b border-slate-200/70 py-1 pl-6 pr-10 dark:border-white/10">
        <DialogHeader className="gap-0.5">
          <DialogTitle>Update progress</DialogTitle>
          <DialogDescription>
            {`${target.poNo} · ${target.styleNo} (${target.jobNo}) — দিনের কাটিং, সেলাই, ফিনিশিং, প্যাকিং ও শিপমেন্টের পরিমাণ রঙ অনুযায়ী লিখুন (মোট নয়, শুধু সেই দিনের)।`}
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
        <div className="space-y-3 px-6 py-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 space-y-0.5">
              <label htmlFor="orderProgressDate" className="block text-sm font-medium">
                Date<span className="text-destructive"> *</span>
              </label>
              <AppDatePicker
                id="orderProgressDate"
                value={progressDate}
                max={todayValue()}
                required
                onValueChange={(value) => {
                  setProgressDate(value)
                  setSaveError("")
                  setSaveTried(false)
                }}
                disabled={saving || deleting}
                className="h-7 w-44 text-xs"
              />
            </div>
            {!loading && day ? (
              <p className="pb-1 text-[11px] text-slate-500 dark:text-slate-400">
                {exists ? "এই দিনের হিসাব আগে লেখা হয়েছে: বদলালে পুরো দিনটি নতুন করে সেভ হবে।" : "এই দিনের জন্য এখনো কিছু লেখা হয়নি।"}
              </p>
            ) : null}
          </div>

          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-full rounded-lg" />
              <Skeleton className="h-8 w-full rounded-lg" />
              <Skeleton className="h-8 w-full rounded-lg" />
            </div>
          ) : lines.length > 0 ? (
            <div className="min-w-0 overflow-x-auto rounded-md border border-slate-200 [contain:inline-size] dark:border-white/10">
              <table className="table-fixed border-collapse text-xs" style={grid.tableStyle}>
                {grid.colGroup}
                <thead className="bg-slate-50 dark:bg-white/5">
                  <tr>
                    <th className={cn(TH_CLASS, APP_GRID_HEADER_CELL_CLASS)}>Colour{grid.handle("color")}</th>
                    <th className={cn(TH_CLASS, APP_GRID_HEADER_CELL_CLASS, "text-right")}>Order{grid.handle("orderQty")}</th>
                    {QTY_FIELDS.map(({ field, label }) => (
                      <th key={field} className={cn(TH_CLASS, APP_GRID_HEADER_CELL_CLASS, "text-right")}>
                        {label}
                        {grid.handle(field)}
                      </th>
                    ))}
                    <th className={cn(TH_CLASS, APP_GRID_HEADER_CELL_CLASS)}>Remarks{grid.handle("remarks")}</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, rowIndex) => (
                    <tr key={line.colorId}>
                      <td className={cn(TD_CLASS, "truncate font-medium")} title={line.colorName}>{line.colorName}</td>
                      <td className={cn(TD_CLASS, "text-right tabular-nums")}>{formatQty(line.orderQty)}</td>
                      {QTY_FIELDS.map(({ field, label }, columnIndex) => (
                        <td key={field} className={TD_CLASS}>
                          <Input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step="any"
                            value={line[field]}
                            onChange={(event) => updateLine(rowIndex, { [field]: event.target.value })}
                            placeholder="0"
                            aria-label={`${line.colorName} ${label}`}
                            disabled={disabled || !canSave}
                            className={INPUT_CLASS}
                            {...appGridCell(GRID_ID, rowIndex, columnIndex)}
                          />
                        </td>
                      ))}
                      <td className={TD_CLASS}>
                        <Input
                          value={line.remarks}
                          onChange={(event) => updateLine(rowIndex, { remarks: event.target.value })}
                          maxLength={REMARKS_MAX_LENGTH}
                          placeholder="Remarks"
                          aria-label={`${line.colorName} remarks`}
                          disabled={disabled || !canSave}
                          className="h-7 rounded-md px-2 text-xs"
                          {...appGridCell(GRID_ID, rowIndex, QTY_FIELDS.length)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : !loadError ? (
            <p className="rounded-md border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-white/10">
              No colours on the job lines.
            </p>
          ) : null}

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Enter / Shift+Enter দিয়ে উপরে-নিচে, Tab দিয়ে পরের ঘরে যান। শূন্য ও মন্তব্যহীন রঙ সেভ হয় না।
          </p>
        </div>
      </ScrollArea>

      <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
        <DialogFooter className="sm:justify-between">
          <div className="flex">
            {exists && access.canDelete ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDelete(true)}
                disabled={disabled}
                className="h-9 w-full rounded-xl px-4 text-sm text-red-600 sm:h-7 sm:w-auto sm:px-2 sm:text-xs/relaxed dark:text-red-300"
              >
                <Trash2 className="size-4 sm:size-3.5" />
                Delete day
              </Button>
            ) : null}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={onClose} className={CANCEL_BUTTON_CLASS}>
              Cancel
            </Button>
            <Button type="submit" disabled={disabled || !canSave || !day} className={SAVE_BUTTON_CLASS}>
              {saving ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
              {exists ? "Update" : "Save"}
            </Button>
          </div>
        </DialogFooter>
      </div>

      <AppConfirmDialog
        open={confirmDelete}
        title="Delete day"
        description={`${formatDay(progressDate)}-এর সব রঙের হিসাব মুছে যাবে, আর ফেরত আনা যাবে না।`}
        confirmLabel="Delete"
        working={deleting}
        destructive
        onOpenChange={(open) => {
          if (!open) setConfirmDelete(false)
        }}
        onConfirm={() => void handleDelete()}
      />
    </form>
  )
}

export function OrderProgressDialog({
  open,
  target,
  ...form
}: Omit<OrderProgressFormProps, "target"> & { open: boolean; target: OrderProgressTarget | null }) {
  return (
    <Dialog
      open={open && Boolean(target)}
      onOpenChange={(next) => {
        if (!next) form.onClose()
      }}
    >
      <DialogContent className="grid-cols-[minmax(0,1fr)] overflow-hidden p-0 sm:max-w-4xl">
        {target ? <OrderProgressForm key={`${target.jobId}:${target.poId}:${target.styleId}:${target.progressDate ?? ""}`} target={target} {...form} /> : null}
      </DialogContent>
    </Dialog>
  )
}
