"use client"

import { FileText, Loader2 } from "lucide-react"

import { AppDatePicker } from "@/components/app-date-picker"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { FIELD_CLASS, FIELD_INPUT_CLASS, FieldLabel, moneyIn } from "@/features/merchandising/payments/component/payment-common"
import { cn } from "@/lib/utils"

import { amountOf, dayOf, RECOVERY_METHODS, round2, todayValue, type ClaimRecovery, type ClaimRecoveryBody } from "../claim.types"

// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"

/** The agreed claim a recovery is recorded on, and the recovery being corrected (none = a new one). */
export type ClaimRecoveryTarget = {
  claimId: string
  claimNo: string
  currencyCode: string
  supplierName: string
  decidedDate: string
  factoryShareAmount: number
  recoveredAmount: number
  recovery: ClaimRecovery | null
}

export type ClaimRecoveryValues = {
  recoveryDate: string
  method: string
  reference: string
  amount: string
  remarks: string
}

/** What can still be recovered: the share less the other recoveries. */
export const recoverableOf = (target: ClaimRecoveryTarget) =>
  round2(target.factoryShareAmount - target.recoveredAmount + (target.recovery?.amount ?? 0))

export function recoveryValuesFor(target: ClaimRecoveryTarget): ClaimRecoveryValues {
  const recovery = target.recovery
  return recovery
    ? {
        recoveryDate: dayOf(recovery.recoveryDate),
        method: recovery.method,
        reference: recovery.reference ?? "",
        amount: String(recovery.amount),
        remarks: recovery.remarks ?? "",
      }
    : { recoveryDate: todayValue(), method: "DEBIT_NOTE", reference: "", amount: recoverableOf(target) > 0 ? String(recoverableOf(target)) : "", remarks: "" }
}

export function recoveryErrors(target: ClaimRecoveryTarget, values: ClaimRecoveryValues) {
  const errors: string[] = []
  if (!values.recoveryDate) errors.push("The recovery date is required.")
  else if (values.recoveryDate > todayValue()) errors.push("The recovery date cannot be in the future.")
  else if (target.decidedDate && values.recoveryDate < target.decidedDate) errors.push("The recovery date cannot be before the claim was agreed.")
  if (!RECOVERY_METHODS.some((method) => method.value === values.method)) errors.push("Pick how it was recovered.")
  const amount = amountOf(values.amount)
  if (amount == null || Number.isNaN(amount) || amount <= 0) errors.push("The amount must be more than 0.")
  else if (amount > recoverableOf(target)) errors.push(`Only ${moneyIn(target.currencyCode, recoverableOf(target))} of the factory's share is left to recover.`)
  return errors
}

export const recoveryBody = (values: ClaimRecoveryValues): ClaimRecoveryBody => ({
  recoveryDate: values.recoveryDate,
  method: values.method,
  reference: values.reference.trim() || null,
  amount: amountOf(values.amount) ?? 0,
  remarks: values.remarks.trim() || null,
})

/** Records (or corrects) money recovered from the factory for its share of an agreed claim. */
export function ClaimRecoveryDialog({
  target,
  values,
  working,
  error,
  onValuesChange,
  onOpenChange,
  onConfirm,
}: {
  target: ClaimRecoveryTarget | null
  values: ClaimRecoveryValues
  working: boolean
  error: string
  onValuesChange: (values: ClaimRecoveryValues) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const update = <K extends keyof ClaimRecoveryValues>(key: K, value: ClaimRecoveryValues[K]) => onValuesChange({ ...values, [key]: value })
  const editing = Boolean(target?.recovery)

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
              <DialogTitle>
                {editing ? "Correct recovery" : "Record recovery"} · {target?.claimNo}
              </DialogTitle>
              <DialogDescription>
                দাবির যে অংশ ফ্যাক্টরি বহন করবে (Factory Share), তার কতটা কীভাবে আদায় হলো লিখুন: Debit note, পেমেন্ট থেকে কেটে রাখা, ব্যাংক ট্রান্সফার বা নগদ। সব আদায় মিলে Factory
                Share-এর বেশি হবে না।
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          <div className="grid gap-x-3 gap-y-1.5 px-6 py-3 sm:grid-cols-2">
            {target ? (
              <p className="text-xs text-slate-600 sm:col-span-2 dark:text-slate-300">
                {target.supplierName || "Factory"} · share {moneyIn(target.currencyCode, target.factoryShareAmount)} · left to recover{" "}
                <span className="font-semibold">{moneyIn(target.currencyCode, recoverableOf(target))}</span>
              </p>
            ) : null}
            <div className={FIELD_CLASS}>
              <FieldLabel required>Recovery Date</FieldLabel>
              <AppDatePicker
                value={values.recoveryDate}
                required
                max={todayValue()}
                min={target?.decidedDate || undefined}
                onValueChange={(value) => update("recoveryDate", value)}
                className={FIELD_INPUT_CLASS}
              />
            </div>
            <div className={FIELD_CLASS}>
              <FieldLabel required>Method</FieldLabel>
              <AppSelect value={values.method} options={RECOVERY_METHODS} onValueChange={(method) => update("method", method)} triggerClassName={FIELD_INPUT_CLASS} />
            </div>
            <div className={FIELD_CLASS}>
              <FieldLabel>Reference</FieldLabel>
              <Input
                value={values.reference}
                maxLength={100}
                placeholder="Debit note / payment no."
                onChange={(event) => update("reference", event.target.value)}
                className={FIELD_INPUT_CLASS}
              />
            </div>
            <div className={FIELD_CLASS}>
              <FieldLabel required>Amount</FieldLabel>
              <Input value={values.amount} inputMode="decimal" onChange={(event) => update("amount", event.target.value)} className={cn(FIELD_INPUT_CLASS, "text-right")} />
            </div>
            <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
              <FieldLabel>Remarks</FieldLabel>
              <Textarea value={values.remarks} rows={2} maxLength={500} onChange={(event) => update("remarks", event.target.value)} className="min-h-12 text-xs" />
            </div>
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={working} className={SAVE_BUTTON_CLASS}>
                {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                {editing ? "Update" : "Save"}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
