"use client"

import { useMemo, useRef, useState } from "react"
import { Loader2, Plus } from "lucide-react"

import { AppCombobox, type AppComboboxOption } from "@/components/app-combobox"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { workOrderTypeLabel } from "@/features/merchandising/work-orders/work-order.const"
import { cn } from "@/lib/utils"

import { formatDay, formatPrice, formatQty, type ProformaInvoiceWoLine } from "../proforma-invoice.types"
import type { ProformaInvoiceOptionLoader } from "./proforma-invoice-filters"

const FIELD_CLASS = "min-w-0 space-y-0.5"
const INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const TD_CLASS = "px-2 py-1.5 align-middle text-xs text-slate-700 dark:text-slate-200"
const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")
const NUM_CELL_CLASS = cn(TD_CLASS, "text-right tabular-nums")
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"

const GRID_ID = "proforma-invoice-wo-lines-picker"
const COLUMNS: AppGridColumn[] = [
  { id: "pick", width: 40, resizable: false },
  { id: "job", width: 150 },
  { id: "item", width: 220 },
  { id: "delivery", width: 100 },
  { id: "woQty", width: 90 },
  { id: "price", width: 90 },
  { id: "other", width: 90 },
  { id: "balance", width: 90 },
]

/**
 * "Add work order lines": pick one of the supplier's issued / acknowledged work orders, then tick its lines. Each comes
 * with what other live PIs already take of it; the quantity starts at the balance and the price at the work order's, both
 * changed in the PI's grid. Lines already in the PI are not offered again.
 */
export function ProformaInvoiceLinesDialog({
  open,
  supplierName,
  loadWorkOrders,
  fetchLines,
  existingKeys,
  onOpenChange,
  onAdd,
}: {
  open: boolean
  supplierName: string
  /** The supplier's issued / acknowledged work orders. */
  loadWorkOrders: ProformaInvoiceOptionLoader
  fetchLines: (workOrderId: string) => Promise<ProformaInvoiceWoLine[]>
  /** The PI's own lines (work order line ids). */
  existingKeys: Set<string>
  onOpenChange: (open: boolean) => void
  onAdd: (lines: ProformaInvoiceWoLine[]) => void
}) {
  const [workOrder, setWorkOrder] = useState<AppComboboxOption | null>(null)
  const [lines, setLines] = useState<ProformaInvoiceWoLine[]>([])
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  // A newer work order drops the answer of the older one.
  const requestRef = useRef(0)

  const offered = useMemo(() => lines.filter((line) => !existingKeys.has(line.workOrderDetailId)), [existingKeys, lines])
  const alreadyIn = lines.length - offered.length
  const allPicked = offered.length > 0 && offered.every((line) => selected.has(line.workOrderDetailId))
  const first = lines[0]

  function reset() {
    requestRef.current += 1
    setWorkOrder(null)
    setLines([])
    setSelected(new Set())
    setLoading(false)
    setError("")
  }

  async function load(workOrderId: string) {
    const request = ++requestRef.current
    setLines([])
    setSelected(new Set())
    setError("")
    if (!workOrderId) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const rows = (await fetchLines(workOrderId)) ?? []
      if (requestRef.current !== request) return
      setLines(rows)
      // Ticked from the start: every line with something left to put on a PI.
      setSelected(new Set(rows.filter((line) => line.balanceQuantity > 0 && !existingKeys.has(line.workOrderDetailId)).map((line) => line.workOrderDetailId)))
    } catch (caught) {
      if (requestRef.current !== request) return
      setError(caught instanceof Error ? caught.message : "Unable to load the work order's lines.")
    } finally {
      if (requestRef.current === request) setLoading(false)
    }
  }

  function toggle(key: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      if (checked) next.add(key)
      else next.delete(key)
      return next
    })
  }

  function close(nextOpen: boolean) {
    if (!nextOpen) reset()
    onOpenChange(nextOpen)
  }

  const picked = offered.filter((line) => selected.has(line.workOrderDetailId))

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden rounded-xl p-0 sm:max-w-5xl">
        <div className="grid max-h-[90dvh] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]">
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>Add work order lines</DialogTitle>
              <DialogDescription>
                {supplierName ? `${supplierName}-এর ` : ""}Issued বা Acknowledged ওয়ার্ক অর্ডার বাছাই করুন, তারপর যে লাইনগুলো এই PI-তে আছে সেগুলোতে টিক দিন। পরিমাণ শুরুতে balance-এর সমান, দাম ওয়ার্ক অর্ডারের; PI-র গ্রিডে বদলানো যাবে।
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          <div className="min-h-0 space-y-2 overflow-y-auto px-4 py-3 sm:px-6">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className={FIELD_CLASS}>
                <div className="flex items-center gap-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Work Order <span className="text-red-500">*</span>
                  </label>
                  <AppListPageLink href="/merchandising/production/orders/work-orders" label="work order" className="size-3.5 [&>svg]:size-3" />
                </div>
                <AppCombobox
                  value={workOrder}
                  onValueChange={(next) => {
                    setWorkOrder(next)
                    void load(next?.value ?? "")
                  }}
                  loadItems={loadWorkOrders}
                  initialLimit={20}
                  searchLimit={20}
                  placeholder="Search the supplier's work order"
                  showClear={Boolean(workOrder)}
                  inputClassName={INPUT_CLASS}
                />
              </div>
              {first ? (
                <p className="self-end pb-1 text-xs text-slate-500 dark:text-slate-400">
                  {workOrderTypeLabel(first.woType)} · {first.currencyCode || "-"}
                </p>
              ) : null}
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 p-8 text-xs text-slate-500 dark:border-white/10">
                <Loader2 className="size-3.5 animate-spin" />
                Loading the work order&apos;s lines...
              </div>
            ) : !workOrder ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                Pick a work order to see its lines.
              </p>
            ) : offered.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                {lines.length ? "Every line of this work order is already in the PI." : "This work order has no lines."}
              </p>
            ) : (
              <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                <AppGridTable gridId={GRID_ID} columns={COLUMNS} className="text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                    <tr>
                      <AppGridTh column="pick" className="px-2 py-2 text-center">
                        <Checkbox
                          checked={allPicked}
                          aria-label="Pick every line"
                          onCheckedChange={(checked) => setSelected(checked === true ? new Set(offered.map((line) => line.workOrderDetailId)) : new Set())}
                        />
                      </AppGridTh>
                      <AppGridTh column="job" className="px-2 py-2">Job / PO / Style</AppGridTh>
                      <AppGridTh column="item" className="px-2 py-2">Item</AppGridTh>
                      <AppGridTh column="delivery" className="px-2 py-2">Delivery</AppGridTh>
                      <AppGridTh column="woQty" className="px-2 py-2 text-right">WO Qty</AppGridTh>
                      <AppGridTh column="price" className="px-2 py-2 text-right">Rate</AppGridTh>
                      <AppGridTh column="other" className="px-2 py-2 text-right" title="Quantity on the other live PIs">Other PI</AppGridTh>
                      <AppGridTh column="balance" className="px-2 py-2 text-right" title="Balance = WO Qty - Other PI">Balance</AppGridTh>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                    {offered.map((line) => {
                      const key = line.workOrderDetailId
                      const jobText = [line.jobNo, line.poNo, line.styleNo].filter(Boolean).join(" / ")
                      return (
                        <tr key={key} className="bg-white dark:bg-transparent">
                          <td className={cn(TD_CLASS, "text-center")}>
                            <Checkbox checked={selected.has(key)} aria-label={`Pick ${line.itemDescription}`} onCheckedChange={(checked) => toggle(key, checked === true)} />
                          </td>
                          <td className={TEXT_CELL_CLASS} title={jobText}>{jobText || "-"}</td>
                          <td className={TEXT_CELL_CLASS} title={line.itemDescription ?? undefined}>
                            {line.itemDescription || "-"}
                            {line.uomName ? <span className="text-slate-500"> ({line.uomName})</span> : null}
                          </td>
                          <td className={TEXT_CELL_CLASS}>{formatDay(line.deliveryDate)}</td>
                          <td className={NUM_CELL_CLASS}>{formatQty(line.woQuantity)}</td>
                          <td className={NUM_CELL_CLASS}>{formatPrice(line.unitPrice)}</td>
                          <td className={NUM_CELL_CLASS}>{formatQty(line.otherPiQuantity)}</td>
                          <td className={cn(NUM_CELL_CLASS, "font-semibold", line.balanceQuantity <= 0 && "text-amber-700 dark:text-amber-300")}>
                            {formatQty(line.balanceQuantity)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </AppGridTable>
              </div>
            )}
            {alreadyIn > 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{alreadyIn}টি লাইন আগে থেকেই এই PI-তে আছে, তাই দেখানো হয়নি।</p>
            ) : null}
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">{picked.length} lines picked</p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-2">
                <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => close(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={picked.length === 0}
                  className={MAIN_BUTTON_CLASS}
                  onClick={() => {
                    onAdd(picked)
                    close(false)
                  }}
                >
                  <Plus className="size-4 sm:size-3.5" />
                  Add lines
                </Button>
              </div>
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
