"use client"

import { CheckCircle2, Loader2 } from "lucide-react"

import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

import { resultLabel, type QualityInspectionRecord } from "../quality-inspection.types"
import { foundText } from "./active-quality-inspections-section"

// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"

/** "" = the result the counts give; "FAIL" = failed by hand (a lot the counts pass may still be failed). */
export type CompleteChoice = "" | "FAIL"

export type CompleteTarget = Pick<
  QualityInspectionRecord,
  "id" | "inspectionNo" | "styleNo" | "aqlResult" | "criticalFound" | "majorFound" | "minorFound" | "sampleSize"
>

/**
 * Completes a saved draft. The result defaults to what the counts give; the user may fail a lot the counts pass (a
 * measurement or packing problem), never pass one they fail. The API checks it again and needs the lot and the sample.
 */
export function QualityInspectionCompleteDialog({
  target,
  choice,
  working,
  error,
  unsavedNote,
  onChoiceChange,
  onOpenChange,
  onConfirm,
}: {
  target: CompleteTarget | null
  choice: CompleteChoice
  working: boolean
  error: string
  /** Said when the form open on this inspection may hold unsaved changes. */
  unsavedNote?: string
  onChoiceChange: (choice: CompleteChoice) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const counted = target?.aqlResult === "FAIL" ? "FAIL" : "PASS"
  const options =
    counted === "FAIL"
      ? [{ value: "auto", label: "Failed (by the counts)" }]
      : [
          { value: "auto", label: "Passed (by the counts)" },
          { value: "FAIL", label: "Failed (decided by the inspector)" },
        ]
  const final = choice === "FAIL" ? "FAIL" : counted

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
              <DialogTitle>Complete {target?.inspectionNo || "the inspection"}</DialogTitle>
              <DialogDescription>
                ইন্সপেকশনটি Completed হবে এবং আর বদলানো যাবে না (দরকার হলে Reopen করা যাবে)। ফলাফল accept সংখ্যার সাথে পাওয়া ডিফেক্ট মিলিয়ে ঠিক হয়; কাউন্টে Pass হলেও
                ইন্সপেক্টর Fail দিতে পারেন, কিন্তু কাউন্টে Fail হলে Pass দেওয়া যাবে না। লট ও স্যাম্পল সাইজ সেভ করা থাকতে হবে।
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          <div className="space-y-2 px-6 py-3 text-xs text-slate-700 dark:text-slate-200">
            {target ? (
              <p>
                Sample {target.sampleSize ?? 0} · {foundText(target)} · counts give <span className="font-semibold">{resultLabel(counted)}</span>
              </p>
            ) : null}
            <div className="min-w-0 space-y-0.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Result</label>
              <AppSelect
                value={choice === "FAIL" ? "FAIL" : "auto"}
                options={options}
                onValueChange={(value) => onChoiceChange(value === "FAIL" ? "FAIL" : "")}
                triggerClassName="h-7 w-full min-w-0 rounded-md text-xs"
              />
            </div>
            {unsavedNote ? <p className="text-[11px] text-amber-700 dark:text-amber-300">{unsavedNote}</p> : null}
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button type="submit" disabled={working} variant={final === "FAIL" ? "destructive" : "default"} className={MAIN_BUTTON_CLASS}>
                {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <CheckCircle2 className="size-4 sm:size-3.5" />}
                {final === "FAIL" ? "Complete: Fail" : "Complete: Pass"}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
