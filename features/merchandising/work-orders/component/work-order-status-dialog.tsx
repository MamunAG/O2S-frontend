"use client"

import { Check, Loader2 } from "lucide-react"

import { AppDatePicker } from "@/components/app-date-picker"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import { todayValue } from "../work-order.types"

export type WorkOrderStatusStep = "acknowledge" | "cancel"

export type WorkOrderStatusValues = {
  acknowledgedByName: string
  acknowledgedDate: string
  remarks: string
  reason: string
}

export function emptyStatusValues(): WorkOrderStatusValues {
  return { acknowledgedByName: "", acknowledgedDate: todayValue(), remarks: "", reason: "" }
}

const FIELD_CLASS = "min-w-0 space-y-0.5"
const INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-24"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-24"

/**
 * A work order's status step that needs input: the supplier's acknowledgement (who, when, remarks) or a cancellation
 * (reason). Controlled by the workspace; the API checks the step against the status again.
 */
export function WorkOrderStatusDialog({
  step,
  woNo,
  values,
  working,
  error,
  onValuesChange,
  onOpenChange,
  onConfirm,
}: {
  step: WorkOrderStatusStep | null
  woNo: string
  values: WorkOrderStatusValues
  working: boolean
  error: string
  onValuesChange: (values: WorkOrderStatusValues) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const acknowledge = step === "acknowledge"
  const ready = acknowledge ? values.acknowledgedByName.trim() !== "" : values.reason.trim() !== ""

  return (
    <Dialog open={step != null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-lg gap-0 overflow-y-auto rounded-xl p-0">
        <form
          className="flex flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            if (ready && !working) onConfirm()
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{acknowledge ? `Acknowledge ${woNo}` : `Cancel ${woNo}`}</DialogTitle>
              <DialogDescription>
                {acknowledge
                  ? "সাপ্লায়ারের পক্ষে কে, কবে ওয়ার্ক অর্ডারটি গ্রহণ করেছেন তা লিখুন। তারিখ আজকের পরে বা ইস্যুর আগে হতে পারবে না।"
                  : "বাতিল করা ওয়ার্ক অর্ডার আর পরিবর্তন করা যাবে না; এর পরিমাণ প্লেসমেন্ট লাইনে আবার পাওয়া যাবে।"}
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          <div className="space-y-2 px-6 py-3">
            {acknowledge ? (
              <>
                <div className={FIELD_CLASS}>
                  <label htmlFor="wo-ack-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Acknowledged By <span className="text-red-500">*</span>
                  </label>
                  <Input
                    id="wo-ack-name"
                    value={values.acknowledgedByName}
                    maxLength={150}
                    placeholder="Name at the supplier"
                    onChange={(event) => onValuesChange({ ...values, acknowledgedByName: event.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className={FIELD_CLASS}>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Acknowledged On</label>
                  <AppDatePicker
                    value={values.acknowledgedDate}
                    max={todayValue()}
                    onValueChange={(acknowledgedDate) => onValuesChange({ ...values, acknowledgedDate })}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className={FIELD_CLASS}>
                  <label htmlFor="wo-ack-remarks" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Remarks</label>
                  <Textarea
                    id="wo-ack-remarks"
                    rows={3}
                    maxLength={1000}
                    value={values.remarks}
                    onChange={(event) => onValuesChange({ ...values, remarks: event.target.value })}
                    className="text-xs"
                  />
                </div>
              </>
            ) : (
              <div className={FIELD_CLASS}>
                <label htmlFor="wo-cancel-reason" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Reason <span className="text-red-500">*</span>
                </label>
                <Textarea
                  id="wo-cancel-reason"
                  rows={3}
                  maxLength={1000}
                  value={values.reason}
                  onChange={(event) => onValuesChange({ ...values, reason: event.target.value })}
                  className="text-xs"
                />
              </div>
            )}
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button
                type="submit"
                variant={acknowledge ? "default" : "destructive"}
                disabled={!ready || working}
                className={cn(MAIN_BUTTON_CLASS)}
              >
                {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : acknowledge ? <Check className="size-4 sm:size-3.5" /> : null}
                {acknowledge ? "Acknowledge" : "Cancel order"}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
