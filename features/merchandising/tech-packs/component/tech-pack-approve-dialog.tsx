"use client"

import { CheckCircle2, Loader2 } from "lucide-react"

import { AppDatePicker } from "@/components/app-date-picker"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import { todayValue } from "../tech-pack.types"

// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const LABEL_CLASS = "block text-xs font-semibold text-slate-700 dark:text-slate-300"

export type TechPackApproveTarget = { id: string; styleNo?: string | null }

export type TechPackApproveValues = { date: string; buyerApprovedByName: string; note: string }

export const emptyApproveValues = (): TechPackApproveValues => ({ date: todayValue(), buyerApprovedByName: "", note: "" })

/**
 * Records the buyer's approval of the saved measurement spec: the day (not in the future nor before the latest revision),
 * who approved it at the buyer and a note. The API needs a point with a value; a later save is a revision.
 */
export function TechPackApproveDialog({
  target,
  values,
  working,
  error,
  unsavedNote,
  onValuesChange,
  onOpenChange,
  onConfirm,
}: {
  target: TechPackApproveTarget | null
  values: TechPackApproveValues
  working: boolean
  error: string
  /** Said when the form open on this tech pack may hold unsaved changes. */
  unsavedNote?: string
  onValuesChange: (values: TechPackApproveValues) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={target != null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-y-auto rounded-xl p-0 sm:max-w-lg">
        <form
          className="flex flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            if (!working) onConfirm()
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>Buyer approved {target?.styleNo || "the tech pack"}</DialogTitle>
              <DialogDescription>
                সেভ করা মেজারমেন্ট স্পেক বায়ার অনুমোদন করেছে বলে রাখা হবে। এরপর কিছু বদলালে সেটা রিভিশন হিসেবে সেভ হবে (কারণ লিখতে হবে) এবং আবার অনুমোদন লাগবে।
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          <div className="grid gap-x-3 gap-y-1.5 px-6 py-3 text-xs sm:grid-cols-2">
            <div className="min-w-0 space-y-0.5">
              <label className={LABEL_CLASS}>Approval Date</label>
              <AppDatePicker
                value={values.date}
                max={todayValue()}
                required
                onValueChange={(date) => onValuesChange({ ...values, date })}
                className="h-7 w-full min-w-0 rounded-md text-xs"
              />
            </div>
            <div className="min-w-0 space-y-0.5">
              <label className={LABEL_CLASS}>Approved By (buyer)</label>
              <Input
                value={values.buyerApprovedByName}
                maxLength={100}
                placeholder="Buyer's technologist"
                onChange={(event) => onValuesChange({ ...values, buyerApprovedByName: event.target.value })}
                className="h-7 w-full min-w-0 rounded-md text-xs"
              />
            </div>
            <div className="min-w-0 space-y-0.5 sm:col-span-2">
              <label className={LABEL_CLASS}>Note</label>
              <Textarea
                value={values.note}
                maxLength={500}
                rows={3}
                placeholder="Approved with comments, fit sample reference ..."
                onChange={(event) => onValuesChange({ ...values, note: event.target.value })}
                className="min-h-16 w-full min-w-0 rounded-md text-xs"
              />
            </div>
            {unsavedNote ? <p className="text-[11px] text-amber-700 sm:col-span-2 dark:text-amber-300">{unsavedNote}</p> : null}
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button type="submit" disabled={working} className={MAIN_BUTTON_CLASS}>
                {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <CheckCircle2 className="size-4 sm:size-3.5" />}
                Approve
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
