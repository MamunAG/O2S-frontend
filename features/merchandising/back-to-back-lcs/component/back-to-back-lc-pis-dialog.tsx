"use client"

import { useEffect, useMemo, useState } from "react"
import { Loader2, Plus } from "lucide-react"

import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import { formatDay, formatMoney, formatQty, type BackToBackLcPiOption } from "../back-to-back-lc.types"

const TD_CLASS = "px-2 py-1.5 align-middle text-xs text-slate-700 dark:text-slate-200"
const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")
const NUM_CELL_CLASS = cn(TD_CLASS, "text-right tabular-nums")
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"

const GRID_ID = "back-to-back-lc-pi-picker"
const COLUMNS: AppGridColumn[] = [
  { id: "pick", width: 40, resizable: false },
  { id: "pi", width: 160 },
  { id: "date", width: 100 },
  { id: "wo", width: 180 },
  { id: "job", width: 160 },
  { id: "qty", width: 90 },
  { id: "amount", width: 120 },
]

type Loaded = { key: string; rows: BackToBackLcPiOption[]; error: string }

/**
 * "Add PIs": the supplier's proforma invoices in the export L/C's currency that no other live back-to-back L/C holds;
 * tick the ones this L/C is opened for. PIs already on it are not offered again. Mounted only while open, keyed by the
 * supplier + export L/C, so it loads once per opening.
 */
export function BackToBackLcPisDialog({
  open,
  supplierName,
  currencyCode,
  requestKey,
  fetchOptions,
  existingKeys,
  onOpenChange,
  onAdd,
}: {
  open: boolean
  supplierName: string
  currencyCode: string
  /** Changes with the supplier and the export L/C. */
  requestKey: string
  fetchOptions: () => Promise<BackToBackLcPiOption[]>
  /** The L/C's own PIs (ids). */
  existingKeys: Set<string>
  onOpenChange: (open: boolean) => void
  onAdd: (pis: BackToBackLcPiOption[]) => void
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  // Unticked ones (by id): every offered PI starts ticked.
  const [unticked, setUnticked] = useState<Set<string>>(() => new Set())
  const loading = loaded?.key !== requestKey

  useEffect(() => {
    let cancelled = false
    fetchOptions()
      .then((rows) => {
        if (!cancelled) setLoaded({ key: requestKey, rows: rows ?? [], error: "" })
      })
      .catch((caught: unknown) => {
        if (!cancelled) setLoaded({ key: requestKey, rows: [], error: caught instanceof Error ? caught.message : "Unable to load the supplier's PIs." })
      })
    return () => {
      cancelled = true
    }
  }, [fetchOptions, requestKey])

  const rows = useMemo(() => (loading ? [] : (loaded?.rows ?? [])), [loaded, loading])
  const offered = useMemo(() => rows.filter((pi) => !existingKeys.has(pi.id)), [existingKeys, rows])
  const picked = offered.filter((pi) => !unticked.has(pi.id))
  const alreadyIn = rows.length - offered.length
  const error = loading ? "" : (loaded?.error ?? "")
  const pickedAmount = picked.reduce((sum, pi) => sum + pi.totalAmount, 0)

  function toggle(id: string, checked: boolean) {
    setUnticked((current) => {
      const next = new Set(current)
      if (checked) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden rounded-xl p-0 sm:max-w-4xl">
        <div className="grid max-h-[90dvh] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]">
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle className="flex items-center gap-1">
                Add PIs
                <AppListPageLink href="/merchandising/production/orders/proforma-invoices" label="proforma invoice" className="size-3.5 [&>svg]:size-3" />
              </DialogTitle>
              <DialogDescription>
                {supplierName ? `${supplierName}-এর ` : ""}যে প্রোফর্মা ইনভয়েসগুলো {currencyCode ? `${currencyCode}-এ ` : ""}আছে এবং অন্য কোনো চালু ব্যাক-টু-ব্যাক L/C-তে নেই, সেগুলো এখানে। যেগুলোর জন্য এই L/C খোলা হবে সেগুলোতে টিক দিন; L/C-র মূল্য = PI-গুলোর মোট।
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          <div className="min-h-0 space-y-2 overflow-y-auto px-4 py-3 sm:px-6">
            {loading ? (
              <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 p-8 text-xs text-slate-500 dark:border-white/10">
                <Loader2 className="size-3.5 animate-spin" />
                Loading the supplier&apos;s PIs...
              </div>
            ) : offered.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                {rows.length ? "Every free PI of the supplier is already on this L/C." : "The supplier has no free PI in this currency."}
              </p>
            ) : (
              <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                <AppGridTable gridId={GRID_ID} columns={COLUMNS} className="text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                    <tr>
                      <AppGridTh column="pick" className="px-2 py-2 text-center">
                        <Checkbox
                          checked={picked.length === offered.length}
                          aria-label="Pick every PI"
                          onCheckedChange={(checked) => setUnticked(checked === true ? new Set() : new Set(offered.map((pi) => pi.id)))}
                        />
                      </AppGridTh>
                      <AppGridTh column="pi" className="px-2 py-2">Supplier PI No</AppGridTh>
                      <AppGridTh column="date" className="px-2 py-2">PI Date</AppGridTh>
                      <AppGridTh column="wo" className="px-2 py-2">Work Orders</AppGridTh>
                      <AppGridTh column="job" className="px-2 py-2">Jobs</AppGridTh>
                      <AppGridTh column="qty" className="px-2 py-2 text-right">Qty</AppGridTh>
                      <AppGridTh column="amount" className="px-2 py-2 text-right">Amount</AppGridTh>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                    {offered.map((pi) => (
                      <tr key={pi.id} className="bg-white dark:bg-transparent">
                        <td className={cn(TD_CLASS, "text-center")}>
                          <Checkbox checked={!unticked.has(pi.id)} aria-label={`Pick ${pi.supplierPiNo}`} onCheckedChange={(checked) => toggle(pi.id, checked === true)} />
                        </td>
                        <td className={TEXT_CELL_CLASS} title={pi.piNo ?? undefined}>
                          <p className="truncate font-medium">{pi.supplierPiNo || "-"}</p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{pi.piNo || "-"}</p>
                        </td>
                        <td className={TEXT_CELL_CLASS}>{formatDay(pi.piDate)}</td>
                        <td className={TEXT_CELL_CLASS} title={pi.woNos ?? undefined}>{pi.woNos || "-"}</td>
                        <td className={TEXT_CELL_CLASS} title={pi.jobNos ?? undefined}>{pi.jobNos || "-"}</td>
                        <td className={NUM_CELL_CLASS}>{formatQty(pi.totalQuantity)}</td>
                        <td className={cn(NUM_CELL_CLASS, "font-semibold")}>{formatMoney(pi.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </AppGridTable>
              </div>
            )}
            {alreadyIn > 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{alreadyIn}টি PI আগে থেকেই এই L/C-তে আছে, তাই দেখানো হয়নি।</p>
            ) : null}
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {picked.length} PIs picked · {currencyCode ? `${currencyCode} ` : ""}
                {formatMoney(pickedAmount)}
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-2">
                <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={picked.length === 0}
                  className={MAIN_BUTTON_CLASS}
                  onClick={() => {
                    onAdd(picked)
                    onOpenChange(false)
                  }}
                >
                  <Plus className="size-4 sm:size-3.5" />
                  Add PIs
                </Button>
              </div>
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
