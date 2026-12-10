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

import { formatDay, formatMoney, formatPrice, formatQty, lineKey, type ExportLcPoLine } from "../export-lc.types"
import type { ExportLcOptionLoader } from "./export-lc-filters"

const FIELD_CLASS = "min-w-0 space-y-0.5"
const INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const TD_CLASS = "px-2 py-1.5 align-middle text-xs text-slate-700 dark:text-slate-200"
const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")
const NUM_CELL_CLASS = cn(TD_CLASS, "text-right tabular-nums")
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"

const GRID_ID = "export-lc-po-lines-picker"
const COLUMNS: AppGridColumn[] = [
  { id: "pick", width: 40, resizable: false },
  { id: "po", width: 130 },
  { id: "style", width: 160 },
  { id: "delivery", width: 110 },
  { id: "order", width: 90 },
  { id: "price", width: 90 },
  { id: "amount", width: 110 },
  { id: "lc", width: 150 },
]

/**
 * "Add PO lines": pick a job of the L/C's buyer, then tick its PO + style lines. Each comes with its order quantity and
 * the FOB weighted by the job lines; a line on another live export L/C is shown but cannot be picked. Lines already in
 * the L/C are not offered again.
 */
export function ExportLcLinesDialog({
  open,
  buyerName,
  loadJobs,
  fetchLines,
  existingKeys,
  onOpenChange,
  onAdd,
}: {
  open: boolean
  buyerName: string
  /** The buyer's jobs. */
  loadJobs: ExportLcOptionLoader
  fetchLines: (jobId: string) => Promise<ExportLcPoLine[]>
  /** The L/C's own lines (lineKey). */
  existingKeys: Set<string>
  onOpenChange: (open: boolean) => void
  onAdd: (lines: ExportLcPoLine[]) => void
}) {
  const [job, setJob] = useState<AppComboboxOption | null>(null)
  const [lines, setLines] = useState<ExportLcPoLine[]>([])
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  // A newer job drops the answer of the older one.
  const requestRef = useRef(0)

  const offered = useMemo(() => lines.filter((line) => !existingKeys.has(lineKey(line))), [existingKeys, lines])
  const free = useMemo(() => offered.filter((line) => !line.otherExportLcId), [offered])
  const alreadyIn = lines.length - offered.length
  const allPicked = free.length > 0 && free.every((line) => selected.has(lineKey(line)))

  function reset() {
    requestRef.current += 1
    setJob(null)
    setLines([])
    setSelected(new Set())
    setLoading(false)
    setError("")
  }

  async function load(nextJobId: string) {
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
      const rows = (await fetchLines(nextJobId)) ?? []
      if (requestRef.current !== request) return
      setLines(rows)
      // Ticked from the start: every line no other L/C holds.
      setSelected(new Set(rows.filter((line) => !line.otherExportLcId && !existingKeys.has(lineKey(line))).map(lineKey)))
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

  const picked = free.filter((line) => selected.has(lineKey(line)))

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden rounded-xl p-0 sm:max-w-4xl">
        <div className="grid max-h-[90dvh] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]">
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>Add PO lines</DialogTitle>
              <DialogDescription>
                {buyerName ? `${buyerName}-এর ` : ""}জব বাছাই করুন, তারপর যে PO + Style লাইনগুলো এই L/C-তে যাবে সেগুলোতে টিক দিন। পরিমাণ শুরুতে অর্ডারের সমান, দাম জব লাইনের FOB; L/C-র গ্রিডে বদলানো যাবে। অন্য L/C-তে থাকা লাইন বাছাই করা যায় না।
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
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 p-8 text-xs text-slate-500 dark:border-white/10">
                <Loader2 className="size-3.5 animate-spin" />
                Loading the job&apos;s lines...
              </div>
            ) : !job ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                Pick a job to see its PO + style lines.
              </p>
            ) : offered.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                {lines.length ? "Every line of this job is already in the L/C." : "This job has no lines."}
              </p>
            ) : (
              <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                <AppGridTable gridId={GRID_ID} columns={COLUMNS} className="text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                    <tr>
                      <AppGridTh column="pick" className="px-2 py-2 text-center">
                        <Checkbox
                          checked={allPicked}
                          disabled={free.length === 0}
                          aria-label="Pick every free line"
                          onCheckedChange={(checked) => setSelected(checked === true ? new Set(free.map(lineKey)) : new Set())}
                        />
                      </AppGridTh>
                      <AppGridTh column="po" className="px-2 py-2">PO</AppGridTh>
                      <AppGridTh column="style" className="px-2 py-2">Style</AppGridTh>
                      <AppGridTh column="delivery" className="px-2 py-2">Delivery</AppGridTh>
                      <AppGridTh column="order" className="px-2 py-2 text-right">Order Qty</AppGridTh>
                      <AppGridTh column="price" className="px-2 py-2 text-right" title="The job lines' FOB, weighted by their quantities">FOB</AppGridTh>
                      <AppGridTh column="amount" className="px-2 py-2 text-right">Order Value</AppGridTh>
                      <AppGridTh column="lc" className="px-2 py-2">On L/C</AppGridTh>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                    {offered.map((line) => {
                      const key = lineKey(line)
                      const taken = Boolean(line.otherExportLcId)
                      return (
                        <tr key={key} className={cn("bg-white dark:bg-transparent", taken && "opacity-60")}>
                          <td className={cn(TD_CLASS, "text-center")}>
                            <Checkbox
                              checked={!taken && selected.has(key)}
                              disabled={taken}
                              aria-label={`Pick ${line.poNo} ${line.styleNo}`}
                              onCheckedChange={(checked) => toggle(key, checked === true)}
                            />
                          </td>
                          <td className={TEXT_CELL_CLASS} title={line.poNo ?? undefined}>{line.poNo || "-"}</td>
                          <td className={TEXT_CELL_CLASS} title={line.styleName ?? undefined}>{line.styleNo || "-"}</td>
                          <td className={TEXT_CELL_CLASS}>{formatDay(line.deliveryDate)}</td>
                          <td className={NUM_CELL_CLASS}>{formatQty(line.orderQty)}</td>
                          <td className={NUM_CELL_CLASS}>{formatPrice(line.unitPrice)}</td>
                          <td className={NUM_CELL_CLASS}>{formatMoney(line.orderAmount)}</td>
                          <td className={cn(TEXT_CELL_CLASS, taken && "text-amber-700 dark:text-amber-300")}>{line.otherLcNo || "-"}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </AppGridTable>
              </div>
            )}
            {alreadyIn > 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{alreadyIn}টি লাইন আগে থেকেই এই L/C-তে আছে, তাই দেখানো হয়নি।</p>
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
