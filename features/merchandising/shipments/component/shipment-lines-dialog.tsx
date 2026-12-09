"use client"

import { useMemo, useRef, useState } from "react"
import { Loader2, Plus } from "lucide-react"

import { AppCombobox, type AppComboboxOption } from "@/components/app-combobox"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import { formatDay, formatQty, lineKey, type ShipmentPoLine } from "../shipment.types"
import type { ShipmentOptionLoader } from "./shipment-filters"

const FIELD_CLASS = "min-w-0 space-y-0.5"
const INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const TD_CLASS = "px-2 py-1.5 align-middle text-xs text-slate-700 dark:text-slate-200"
const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")
const NUM_CELL_CLASS = cn(TD_CLASS, "text-right tabular-nums")
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"

const GRID_ID = "shipment-po-lines-picker"
const COLUMNS: AppGridColumn[] = [
  { id: "pick", width: 40, resizable: false },
  { id: "po", width: 120 },
  { id: "style", width: 130 },
  { id: "color", width: 120 },
  { id: "size", width: 80 },
  { id: "delivery", width: 110 },
  { id: "order", width: 90 },
  { id: "other", width: 100 },
  { id: "balance", width: 90 },
]

const NO_ITEMS: ShipmentOptionLoader = () => Promise.resolve({ items: [], hasNextPage: false })

/**
 * "Add PO lines": pick a job of the shipment's buyer (in the selected factory), optionally one of its POs, then tick the
 * job lines (PO + style + colour + size) to ship. Each comes with what is left of its order (order − the other live
 * shipments); the quantity starts at that balance and is changed in the shipment's grid. Lines already in the shipment
 * are not offered again.
 */
export function ShipmentLinesDialog({
  open,
  buyerName,
  loadJobs,
  loadPos,
  fetchLines,
  existingKeys,
  onOpenChange,
  onAdd,
}: {
  open: boolean
  buyerName: string
  /** The buyer's jobs in the selected factory. */
  loadJobs: ShipmentOptionLoader
  loadPos: (jobId: string) => ShipmentOptionLoader
  fetchLines: (jobId: string, poId?: string) => Promise<ShipmentPoLine[]>
  /** The shipment's own lines (lineKey). */
  existingKeys: Set<string>
  onOpenChange: (open: boolean) => void
  onAdd: (lines: ShipmentPoLine[]) => void
}) {
  const [job, setJob] = useState<AppComboboxOption | null>(null)
  const [po, setPo] = useState<AppComboboxOption | null>(null)
  const [lines, setLines] = useState<ShipmentPoLine[]>([])
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  // A newer job / PO drops the answer of the older one.
  const requestRef = useRef(0)

  const jobId = job?.value ?? ""
  const poLoader = useMemo(() => (jobId ? loadPos(jobId) : NO_ITEMS), [jobId, loadPos])
  const offered = useMemo(() => lines.filter((line) => !existingKeys.has(lineKey(line))), [existingKeys, lines])
  const alreadyIn = lines.length - offered.length
  const allPicked = offered.length > 0 && offered.every((line) => selected.has(lineKey(line)))

  function reset() {
    requestRef.current += 1
    setJob(null)
    setPo(null)
    setLines([])
    setSelected(new Set())
    setLoading(false)
    setError("")
  }

  async function load(nextJobId: string, nextPoId?: string) {
    const request = ++requestRef.current
    setLines([])
    setSelected(new Set())
    setError("")
    if (!nextJobId) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const rows = await fetchLines(nextJobId, nextPoId)
      if (requestRef.current !== request) return
      setLines(rows ?? [])
      // Ticked from the start: every line with something left to ship.
      setSelected(new Set((rows ?? []).filter((line) => line.balanceQty > 0 && !existingKeys.has(lineKey(line))).map(lineKey)))
    } catch (caught) {
      if (requestRef.current !== request) return
      setError(caught instanceof Error ? caught.message : "Unable to load the job's lines.")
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

  const picked = offered.filter((line) => selected.has(lineKey(line)))

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden rounded-xl p-0 sm:max-w-5xl">
        <div className="grid max-h-[90dvh] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]">
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>Add PO lines</DialogTitle>
              <DialogDescription>
                {buyerName ? `${buyerName}-এর ` : ""}জব বাছাই করুন (চাইলে একটি PO), তারপর যে লাইনগুলো (PO + Style + Colour + Size) এই শিপমেন্টে যাবে সেগুলোতে টিক দিন। পরিমাণ শুরুতে balance-এর সমান থাকে; শিপমেন্টের গ্রিডে বদলানো যাবে।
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
                    Job <span className="text-red-500">*</span>
                  </label>
                  <AppListPageLink href="/merchandising/production/orders/purchase-order" label="job" className="size-3.5 [&>svg]:size-3" />
                </div>
                <AppCombobox
                  value={job}
                  onValueChange={(next) => {
                    setJob(next)
                    setPo(null)
                    void load(next?.value ?? "")
                  }}
                  loadItems={loadJobs}
                  initialLimit={20}
                  searchLimit={20}
                  placeholder="Search the buyer's job"
                  showClear={Boolean(job)}
                  inputClassName={INPUT_CLASS}
                />
              </div>
              <div className={FIELD_CLASS}>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">PO</label>
                <AppCombobox
                  value={po}
                  onValueChange={(next) => {
                    setPo(next)
                    void load(jobId, next?.value || undefined)
                  }}
                  loadItems={poLoader}
                  initialLimit={20}
                  searchLimit={20}
                  placeholder={job ? "All POs of the job" : "Pick the job first"}
                  showClear={Boolean(po)}
                  inputClassName={INPUT_CLASS}
                />
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 p-8 text-xs text-slate-500 dark:border-white/10">
                <Loader2 className="size-3.5 animate-spin" />
                Loading the job&apos;s lines...
              </div>
            ) : !job ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                Pick a job to see its lines.
              </p>
            ) : offered.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                {lines.length ? "Every line of this job is already in the shipment." : "This job has no lines."}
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
                          onCheckedChange={(checked) =>
                            setSelected(checked === true ? new Set(offered.map(lineKey)) : new Set())
                          }
                        />
                      </AppGridTh>
                      <AppGridTh column="po" className="px-2 py-2">PO</AppGridTh>
                      <AppGridTh column="style" className="px-2 py-2">Style</AppGridTh>
                      <AppGridTh column="color" className="px-2 py-2">Colour</AppGridTh>
                      <AppGridTh column="size" className="px-2 py-2">Size</AppGridTh>
                      <AppGridTh column="delivery" className="px-2 py-2">Delivery</AppGridTh>
                      <AppGridTh column="order" className="px-2 py-2 text-right">Order</AppGridTh>
                      <AppGridTh column="other" className="px-2 py-2 text-right" title="Quantity in the other live shipments">Other Ship.</AppGridTh>
                      <AppGridTh column="balance" className="px-2 py-2 text-right" title="Balance = Order - Other Ship.">Balance</AppGridTh>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                    {offered.map((line) => {
                      const key = lineKey(line)
                      return (
                        <tr key={key} className="bg-white dark:bg-transparent">
                          <td className={cn(TD_CLASS, "text-center")}>
                            <Checkbox
                              checked={selected.has(key)}
                              aria-label={`Pick ${line.poNo} ${line.colorName} ${line.sizeName}`}
                              onCheckedChange={(checked) => toggle(key, checked === true)}
                            />
                          </td>
                          <td className={TEXT_CELL_CLASS} title={line.poNo ?? undefined}>{line.poNo || "-"}</td>
                          <td className={TEXT_CELL_CLASS} title={line.styleNo ?? undefined}>{line.styleNo || "-"}</td>
                          <td className={TEXT_CELL_CLASS} title={line.colorName ?? undefined}>{line.colorName || "-"}</td>
                          <td className={TEXT_CELL_CLASS}>{line.sizeName || "-"}</td>
                          <td className={TEXT_CELL_CLASS}>{formatDay(line.deliveryDate)}</td>
                          <td className={NUM_CELL_CLASS}>{formatQty(line.orderQty)}</td>
                          <td className={NUM_CELL_CLASS}>{formatQty(line.otherShipmentsQty)}</td>
                          <td className={cn(NUM_CELL_CLASS, "font-semibold", line.balanceQty <= 0 && "text-amber-700 dark:text-amber-300")}>
                            {formatQty(line.balanceQty)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </AppGridTable>
              </div>
            )}
            {alreadyIn > 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{alreadyIn}টি লাইন আগে থেকেই এই শিপমেন্টে আছে, তাই দেখানো হয়নি।</p>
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
