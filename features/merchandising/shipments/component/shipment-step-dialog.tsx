"use client"

import type { ReactNode } from "react"
import { Ban, Loader2, PackageCheck, Ship } from "lucide-react"

import { AppDatePicker } from "@/components/app-date-picker"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"

import { todayValue, type ShipmentStepValues } from "../shipment.types"

/** ship = actual ex-factory day; arrive = arrival day; cancel = the reason. */
export type ShipmentInputStep = "ship" | "arrive" | "cancel"

const FIELD_CLASS = "min-w-0 space-y-0.5"
const INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"

function Label({ htmlFor, children, required = false }: { htmlFor?: string; children: ReactNode; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

function stepText(step: ShipmentInputStep | null, shipmentNo: string) {
  switch (step) {
    case "ship":
      return {
        title: `Mark ${shipmentNo} shipped`,
        description: "যেদিন মাল ফ্যাক্টরি থেকে বের হয়েছে (actual ex-factory) সেই তারিখ দিন; আজকের পরের তারিখ দেওয়া যাবে না। এরপর এর লাইনগুলো Order Status-এ Shipped হিসেবে গোনা হবে।",
        button: "Mark shipped",
      }
    case "arrive":
      return {
        title: `Mark ${shipmentNo} arrived`,
        description: "যেদিন মাল গন্তব্যে পৌঁছেছে সেই তারিখ দিন; এটি ex-factory তারিখের আগে বা আজকের পরে হতে পারবে না।",
        button: "Mark arrived",
      }
    case "cancel":
      return {
        title: `Cancel ${shipmentNo}`,
        description: "বাতিল করা শিপমেন্ট আর পরিবর্তন করা যাবে না এবং এর পরিমাণ অন্য শিপমেন্টের balance থেকে বাদ যাবে; পরে Reopen করলে আগের অবস্থায় (Booked বা Planned) ফিরে আসবে।",
        button: "Cancel shipment",
      }
    default:
      return { title: "", description: "", button: "" }
  }
}

/**
 * A status step that needs input, controlled by the workspace: the actual ex-factory day (ship), the arrival day
 * (arrive) or the cancel reason. The API checks the step against the shipment's status again.
 */
export function ShipmentStepDialog({
  step,
  shipmentNo,
  minDate,
  values,
  working,
  error,
  onValuesChange,
  onOpenChange,
  onConfirm,
}: {
  step: ShipmentInputStep | null
  shipmentNo: string
  /** The earliest day allowed (arrive: the actual ex-factory day). */
  minDate?: string
  values: ShipmentStepValues
  working: boolean
  error: string
  onValuesChange: (values: ShipmentStepValues) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const text = stepText(step, shipmentNo)
  const ready = step === "cancel" ? values.reason.trim() !== "" : Boolean(values.date)

  return (
    <Dialog open={step != null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-y-auto rounded-xl p-0 sm:max-w-lg">
        <form
          className="flex flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            if (ready && !working) onConfirm()
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{text.title}</DialogTitle>
              <DialogDescription>{text.description}</DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          <div className="space-y-2 px-6 py-3">
            {step === "ship" || step === "arrive" ? (
              <div className={FIELD_CLASS}>
                <Label required>{step === "ship" ? "Actual Ex-Factory Date" : "Arrival Date"}</Label>
                <AppDatePicker
                  value={values.date}
                  min={minDate || undefined}
                  max={todayValue()}
                  required
                  onValueChange={(date) => onValuesChange({ ...values, date })}
                  className={INPUT_CLASS}
                />
              </div>
            ) : null}
            {step === "cancel" ? (
              <div className={FIELD_CLASS}>
                <Label htmlFor="shipment-cancel-reason" required>Reason</Label>
                <Textarea
                  id="shipment-cancel-reason"
                  rows={3}
                  maxLength={1000}
                  value={values.reason}
                  onChange={(event) => onValuesChange({ ...values, reason: event.target.value })}
                  className="text-xs"
                />
              </div>
            ) : null}
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button
                type="submit"
                variant={step === "cancel" ? "destructive" : "default"}
                disabled={!ready || working}
                className={MAIN_BUTTON_CLASS}
              >
                {working ? (
                  <Loader2 className="size-4 animate-spin sm:size-3.5" />
                ) : step === "cancel" ? (
                  <Ban className="size-4 sm:size-3.5" />
                ) : step === "ship" ? (
                  <Ship className="size-4 sm:size-3.5" />
                ) : (
                  <PackageCheck className="size-4 sm:size-3.5" />
                )}
                {text.button}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
