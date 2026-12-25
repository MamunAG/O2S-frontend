"use client"

// Pieces the payment screens share (Buyer Receipts, Supplier Payments, Commission Receipts; backlog M-17): the editor's
// frame (R16 bars, R30 buttons, R21 save icon, R29 number format), the pick-what-is-open dialog, the deleted section, the
// recently-deleted banner and the delete / restore confirmations.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { FileText, Loader2, MoreHorizontal, Plus, Search, Trash2, Undo2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines, formatAuditDateTime } from "@/components/app-audit-columns"
import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { AppDataSection } from "@/components/app-data-section"
import { DocumentNumberFormatPopover } from "@/components/app-document-number-format"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { formatMoney, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"
import { cn } from "@/lib/utils"

import type { PaymentDeletedAction } from "../use-payment-documents"

export const FIELD_CLASS = "min-w-0 space-y-0.5"
export const FIELD_INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
export const CELL_INPUT_CLASS = "h-7 w-full min-w-0 rounded-sm px-1.5 text-xs"
export const TD_CLASS = "px-2 py-1.5 align-middle text-xs text-slate-700 dark:text-slate-200"
export const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")
export const NUM_CELL_CLASS = cn(TD_CLASS, "text-right tabular-nums")
export const READ_ONLY_FIELD_CLASS =
  "flex h-7 min-w-0 items-center truncate rounded-md border border-slate-200/70 bg-slate-50 px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200"
export const LINK_CLASS = "size-3.5 [&>svg]:size-3"
export const HEAD_CLASS = "bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400"
export const PINNED_HEAD_CLASS =
  "sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-slate-50 px-0.5 py-2 dark:border-white/10 dark:bg-[#0d1020]"
export const PINNED_CELL_CLASS =
  "sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-white px-0.5 py-1 text-center dark:border-white/10 dark:bg-slate-950"
// The list's row menu is pinned to the right at every width (R22).
export const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const PICKER_CANCEL_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const PICKER_MAIN_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

/** An amount with its currency code in front ("USD 1,250.00"). */
export const moneyIn = (code: string | null | undefined, value: number | null | undefined) =>
  `${code ? `${code} ` : ""}${formatMoney(value)}`

export function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

export function ReadOnlyField({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={cn(FIELD_CLASS, className)}>
      <FieldLabel>{label}</FieldLabel>
      <p className={READ_ONLY_FIELD_CLASS} title={typeof value === "string" ? value : undefined}>{value || "-"}</p>
    </div>
  )
}

export function PaymentPageSkeleton() {
  return (
    <>
      <Card className={CARD_CLASS}>
        <CardContent className="px-3 py-2 sm:px-4">
          <div className="space-y-2">
            <div className="h-6 w-56 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-full max-w-md rounded-full bg-slate-200 dark:bg-slate-800" />
          </div>
        </CardContent>
      </Card>
      <Card className={CARD_CLASS}>
        <CardContent className="p-6">
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
            <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-900" />
          </div>
        </CardContent>
      </Card>
    </>
  )
}

/** The amber banner after a soft delete: Restore / Delete permanently (R8). */
export function RecentlyDeletedBanner({
  title,
  label,
  onRestore,
  onPermanent,
}: {
  title: string
  label: string
  onRestore: () => void
  onPermanent: () => void
}) {
  return (
    <Card className="border-amber-200 bg-amber-50/80 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">{title}</p>
            <p className="text-sm text-amber-900/80 dark:text-amber-100/85">{label} মুছে ফেলা হয়েছে; এখনো ফিরিয়ে আনা যাবে।</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl border-amber-300 bg-white/70 text-amber-950 hover:bg-white dark:border-amber-400/40 dark:bg-transparent dark:text-amber-50"
              onClick={onRestore}
            >
              <Undo2 className="size-3.5" />
              Restore
            </Button>
            <Button type="button" variant="destructive" className="rounded-xl" onClick={onPermanent}>
              <Trash2 className="size-3.5" />
              Delete permanently
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

/** The soft delete, restore and permanent delete confirmations (descriptions in Bangla, R34). */
export function PaymentDeleteDialogs({
  noun,
  deleteLabel,
  deleteWorking,
  onDeleteOpenChange,
  onConfirmDelete,
  pendingLabel,
  pendingMode,
  pendingWorking,
  restoreNote,
  onPendingOpenChange,
  onConfirmPending,
}: {
  /** "buyer receipt" */
  noun: string
  /** The label of the one being deleted; null = closed. */
  deleteLabel: string | null
  deleteWorking: boolean
  onDeleteOpenChange: (open: boolean) => void
  onConfirmDelete: () => void
  pendingLabel: string | null
  pendingMode: PaymentDeletedAction | null
  pendingWorking: boolean
  /** What a restore checks again, in Bangla. */
  restoreNote: string
  onPendingOpenChange: (open: boolean) => void
  onConfirmPending: () => void
}) {
  return (
    <>
      <AppConfirmDialog
        open={deleteLabel != null}
        title={`Delete ${noun}`}
        description={`${deleteLabel ?? ""} মুছে ফেলা হবে; ডিলিটেড তালিকা থেকে ফিরিয়ে আনা যাবে। এর নম্বর আর কাউকে দেওয়া হবে না।`}
        confirmLabel="Delete"
        destructive
        working={deleteWorking}
        onOpenChange={onDeleteOpenChange}
        onConfirm={onConfirmDelete}
      />
      <AppConfirmDialog
        open={pendingLabel != null && pendingMode != null}
        title={pendingMode === "permanent" ? `Delete ${noun} permanently` : `Restore ${noun}`}
        description={
          pendingMode === "permanent"
            ? `${pendingLabel ?? ""} চিরতরে মুছে ফেলা হবে; এটি আর ফিরিয়ে আনা যাবে না।`
            : `${pendingLabel ?? ""} আবার সক্রিয় তালিকায় ফিরে আসবে। ${restoreNote}`
        }
        confirmLabel={pendingMode === "permanent" ? "Delete permanently" : "Restore"}
        destructive={pendingMode === "permanent"}
        working={pendingWorking}
        onOpenChange={onPendingOpenChange}
        onConfirm={onConfirmPending}
      />
    </>
  )
}

/**
 * The entry dialog's frame: a 95% dialog on mobile (R16) with the header bar (title, Bangla description, errors), the
 * scrolling body (R25's block viewport), and the footer: the number format Configuration on the left (R29), Cancel and
 * Save on the right (R21, R30).
 */
export function PaymentEditorShell({
  open,
  title,
  description,
  errors,
  loading,
  readOnly,
  submitting,
  isEdit,
  configuration,
  footerNote,
  onOpenChange,
  onSubmit,
  view,
  children,
}: {
  open: boolean
  title: string
  description: string
  errors: string[]
  loading: boolean
  /** Pass true in view mode too: the page then shows the record as text (R31). */
  readOnly: boolean
  submitting: boolean
  isEdit: boolean
  configuration?: { ctx: ApiContext; pageName: string; title: string; defaultFormat: string }
  /** Shown on the footer's left, after Configuration (totals). */
  footerNote?: ReactNode
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
  /** R32's view mode (after a save): Add New and Edit beside Close. */
  view?: { onAddNew?: () => void; onEdit: () => void; editBlockedReason?: string }
  children: ReactNode
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-xl border-slate-200/70 bg-slate-50 p-0 shadow-2xl sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-2rem)] sm:rounded-lg 2xl:w-[min(1400px,calc(100vw-4rem))] 2xl:max-w-[min(1400px,calc(100vw-4rem))] dark:border-white/10 dark:bg-[#080a14]">
        <form
          className="grid h-full max-h-[95dvh] min-h-0 w-full max-w-full min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-h-[calc(100vh-2rem)]"
          onSubmit={(event) => {
            event.preventDefault()
            if (!readOnly && !view) onSubmit()
          }}
        >
          {/* Header bar: stays put while the body scrolls (R16). */}
          <div className="border-b border-slate-200/70 bg-white/80 py-1 pr-10 pl-6 dark:border-white/10 dark:bg-[#0a0d19]/95">
            <DialogHeader className="gap-0.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <DialogTitle className="min-w-0">{title}</DialogTitle>
                {/* R29: the Configuration popover as an icon beside the title on mobile; the footer holds it from sm up. */}
                {configuration ? (
                  <DocumentNumberFormatPopover
                    placement="header"
                    ctx={configuration.ctx}
                    pageName={configuration.pageName}
                    title={configuration.title}
                    defaultFormat={configuration.defaultFormat}
                  />
                ) : null}
              </div>
              {/* R32: a view of a record that can be edited says it is saved; a locked one keeps its own reason. */}
              <DialogDescription>{view && !view.editBlockedReason ? APP_RECORD_VIEW_DESCRIPTION : description}</DialogDescription>
            </DialogHeader>
            {errors.length > 0 ? (
              <div className="mt-2 mb-1 max-h-28 overflow-y-auto rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                <p className="font-medium">Please fix the following:</p>
                <ul className="mt-1 space-y-1">
                  {errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <ScrollArea
            className="h-full min-h-0 w-full min-w-0 max-w-full overflow-hidden"
            viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
          >
            <div className="w-full max-w-full min-w-0 space-y-2.5 overflow-x-hidden p-2 sm:p-3">
              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-40 rounded-lg" />
                  <Skeleton className="h-56 rounded-lg" />
                </div>
              ) : (
                children
              )}
            </div>
          </ScrollArea>

          <div className="border-t border-slate-200/70 bg-white/80 px-6 py-2 dark:border-white/10 dark:bg-[#0a0d19]/95">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {configuration ? (
                  <DocumentNumberFormatPopover
                    ctx={configuration.ctx}
                    pageName={configuration.pageName}
                    title={configuration.title}
                    defaultFormat={configuration.defaultFormat}
                  />
                ) : null}
                {footerNote}
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className={CANCEL_BUTTON_CLASS}>
                  {readOnly || view ? "Close" : "Cancel"}
                </Button>
                {view ? (
                  <AppRecordViewActions
                    onAddNew={view.onAddNew}
                    onEdit={view.onEdit}
                    editBlockedReason={view.editBlockedReason}
                    disabled={loading}
                    addNewClassName={CANCEL_BUTTON_CLASS}
                    editClassName={SAVE_BUTTON_CLASS}
                  />
                ) : readOnly ? null : (
                  <Button type="submit" disabled={loading || submitting} className={SAVE_BUTTON_CLASS}>
                    {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                    {isEdit ? "Update" : "Save"}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export type PaymentPickerColumn<T> = {
  id: string
  header: string
  width: number
  align?: "right"
  title?: string
  render: (row: T) => ReactNode
}

/**
 * "Add ...": what is still open for the party in the currency (issued invoices, PIs, commission rows), each with what the
 * other live documents already took, ticked to add. Mounted only while open; the search goes to the API as typing pauses.
 * Rows already on the document are left out; a row with nothing left shows but cannot be ticked.
 */
export function PaymentPickerDialog<T>({
  title,
  description,
  searchLabel,
  searchPlaceholder,
  gridId,
  columns,
  rowKey,
  hasBalance,
  existingKeys,
  fetchRows,
  emptyText,
  addLabel,
  onOpenChange,
  onAdd,
}: {
  title: string
  description: string
  searchLabel: string
  searchPlaceholder: string
  gridId: string
  columns: PaymentPickerColumn<T>[]
  rowKey: (row: T) => string
  /** Whether something is left to take on this row. */
  hasBalance: (row: T) => boolean
  existingKeys: Set<string>
  fetchRows: (query: string) => Promise<T[]>
  emptyText: string
  addLabel: string
  onOpenChange: (open: boolean) => void
  onAdd: (rows: T[]) => void
}) {
  const [query, setQuery] = useState("")
  const [appliedQuery, setAppliedQuery] = useState("")
  const [loaded, setLoaded] = useState<{ query: string; rows: T[]; error: string } | null>(null)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchRows(appliedQuery)
      .then((rows) => {
        if (!cancelled) setLoaded({ query: appliedQuery, rows: rows ?? [], error: "" })
      })
      .catch((caught: unknown) => {
        if (!cancelled) setLoaded({ query: appliedQuery, rows: [], error: caught instanceof Error ? caught.message : "Unable to load the list." })
      })
    return () => {
      cancelled = true
    }
  }, [appliedQuery, fetchRows])

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  const loading = loaded?.query !== appliedQuery
  const rows = useMemo(() => (loaded?.rows ?? []).filter((row) => !existingKeys.has(rowKey(row))), [existingKeys, loaded, rowKey])
  const pickable = rows.filter(hasBalance)
  const picked = pickable.filter((row) => selected.has(rowKey(row)))
  const allPicked = pickable.length > 0 && picked.length === pickable.length
  const alreadyIn = (loaded?.rows.length ?? 0) - rows.length

  function toggle(key: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      if (checked) next.add(key)
      else next.delete(key)
      return next
    })
  }

  const gridColumns: AppGridColumn[] = [{ id: "pick", width: 40, resizable: false }, ...columns.map((column) => ({ id: column.id, width: column.width }))]

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden rounded-xl p-0 sm:max-w-5xl">
        <div className="grid max-h-[90dvh] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]">
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{description}</DialogDescription>
            </DialogHeader>
            {loaded?.error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {loaded.error}
              </p>
            ) : null}
          </div>

          <div className="min-h-0 space-y-2 overflow-y-auto px-4 py-3 sm:px-6">
            <div className={cn(FIELD_CLASS, "sm:max-w-sm")}>
              <FieldLabel>{searchLabel}</FieldLabel>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  value={query}
                  placeholder={searchPlaceholder}
                  onChange={(event) => {
                    const next = event.target.value
                    setQuery(next)
                    if (timerRef.current) clearTimeout(timerRef.current)
                    timerRef.current = setTimeout(() => setAppliedQuery(next.trim()), 400)
                  }}
                  className={cn(FIELD_INPUT_CLASS, "pl-7")}
                />
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 p-8 text-xs text-slate-500 dark:border-white/10">
                <Loader2 className="size-3.5 animate-spin" />
                Loading...
              </div>
            ) : rows.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                {emptyText}
              </p>
            ) : (
              <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                <AppGridTable gridId={gridId} columns={gridColumns} className="text-left text-xs">
                  <thead className={HEAD_CLASS}>
                    <tr>
                      <AppGridTh column="pick" className="px-2 py-2 text-center">
                        <Checkbox
                          checked={allPicked}
                          disabled={pickable.length === 0}
                          aria-label="Pick every row"
                          onCheckedChange={(checked) => setSelected(checked === true ? new Set(pickable.map(rowKey)) : new Set())}
                        />
                      </AppGridTh>
                      {columns.map((column) => (
                        <AppGridTh key={column.id} column={column.id} title={column.title} className={cn("px-2 py-2", column.align === "right" && "text-right")}>
                          {column.header}
                        </AppGridTh>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                    {rows.map((row) => {
                      const key = rowKey(row)
                      const open = hasBalance(row)
                      return (
                        <tr key={key} className={cn("bg-white dark:bg-transparent", !open && "text-slate-400")}>
                          <td className={cn(TD_CLASS, "text-center")}>
                            <Checkbox
                              checked={selected.has(key)}
                              disabled={!open}
                              aria-label="Pick this row"
                              title={open ? undefined : "Nothing is left on it"}
                              onCheckedChange={(checked) => toggle(key, checked === true)}
                            />
                          </td>
                          {columns.map((column) => (
                            <td key={column.id} className={column.align === "right" ? NUM_CELL_CLASS : TEXT_CELL_CLASS}>
                              {column.render(row)}
                            </td>
                          ))}
                        </tr>
                      )
                    })}
                  </tbody>
                </AppGridTable>
              </div>
            )}
            {alreadyIn > 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{alreadyIn}টি সারি আগে থেকেই এখানে আছে, তাই দেখানো হয়নি।</p>
            ) : null}
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">{picked.length} picked</p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-2">
                <Button type="button" variant="outline" className={PICKER_CANCEL_CLASS} onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={picked.length === 0}
                  className={PICKER_MAIN_CLASS}
                  onClick={() => {
                    onAdd(picked)
                    onOpenChange(false)
                  }}
                >
                  <Plus className="size-4 sm:size-3.5" />
                  {addLabel}
                </Button>
              </div>
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

type DeletedRecord = {
  id: string
  deletedDate?: string | null
  deletedByName?: string | null
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
}

/**
 * The deleted section (R14: collapsible, collapsed at first; R27 audit columns; Restore and Delete permanently both need
 * Delete, as the API's routes do). `identity` renders the first column, `date` and `amount` the next two.
 */
export function PaymentDeletedSection<T extends DeletedRecord>({
  title,
  noun,
  data,
  meta,
  page,
  limit,
  loading,
  canDelete,
  filtersActive,
  filters,
  identityHeader,
  identity,
  dateHeader,
  date,
  amountHeader = "Amount",
  amount,
  onPageChange,
  onLimitChange,
  onOpenAction,
}: {
  title: string
  noun: string
  data: T[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  canDelete: boolean
  filtersActive: boolean
  filters: ReactNode
  identityHeader: string
  identity: (record: T) => { title: string; subtitle: string }
  dateHeader: string
  date: (record: T) => string
  /** The third column's header (default "Amount"). */
  amountHeader?: string
  amount: (record: T) => string
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onOpenAction: (record: T, mode: PaymentDeletedAction) => void
}) {
  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return `No deleted ${noun}s found`
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta, noun])

  const deletedBy = (record: T) => (record.deletedByName?.trim() ? `Deleted by ${record.deletedByName.trim()}` : "Deleted item")

  const actions = (record: T) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open deleted {noun} actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onOpenAction(record, "restore")}>Restore</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(record, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const columns: ColumnDef<T>[] = [
    {
      id: "identity",
      header: identityHeader,
      cell: ({ row }) => {
        const shown = identity(row.original)
        return (
          <div className="max-w-56 pl-4">
            <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{shown.title || "-"}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{shown.subtitle || "-"}</p>
          </div>
        )
      },
    },
    {
      id: "date",
      header: dateHeader,
      cell: ({ row }) => <span className="text-xs text-slate-700 dark:text-slate-200">{date(row.original)}</span>,
    },
    {
      id: "amount",
      header: () => <span className="block text-right">{amountHeader}</span>,
      cell: ({ row }) => <span className="block whitespace-nowrap text-right text-xs tabular-nums text-slate-700 dark:text-slate-200">{amount(row.original)}</span>,
    },
    ...appAuditColumns<T>(),
    {
      id: "deleted",
      header: "Deleted At",
      cell: ({ row }) => (
        <div>
          <p className="text-xs text-slate-700 dark:text-slate-200">{formatAuditDateTime(row.original.deletedDate)}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{deletedBy(row.original)}</p>
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (canDelete ? <div className="flex justify-center">{actions(row.original)}</div> : null),
    },
  ]

  return (
    <AppDataSection
      title={title}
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
      leadingColumnIds={["identity"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        identity: "h-8 py-1",
        date: "h-8 py-1",
        amount: "h-8 py-1",
        deleted: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      emptyState={
        <LcEmptyState
          icon={<Trash2 className="size-5" />}
          title={`No deleted ${noun}s found`}
          description={filtersActive ? "Try clearing or relaxing the current filters." : `Deleted ${noun}s will appear here.`}
        />
      }
      filters={filters}
      renderMobileItem={(record) => {
        const shown = identity(record)
        return (
          <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{shown.title || "-"}</p>
                <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{shown.subtitle || "-"}</p>
              </div>
              {canDelete ? actions(record) : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
            </div>
            <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
              <p>
                {dateHeader}: {date(record)} · {amount(record)}
              </p>
              <AppAuditLines record={record} />
              <p>Deleted At: {formatAuditDateTime(record.deletedDate)}</p>
              <p>{deletedBy(record)}</p>
            </div>
          </article>
        )
      }}
    />
  )
}
