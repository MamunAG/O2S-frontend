"use client"

import { CheckCircle2, FileText, Loader2, XCircle } from "lucide-react"

import { AppCombobox, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { FIELD_CLASS, FIELD_INPUT_CLASS, FieldLabel, LINK_CLASS, moneyIn } from "@/features/merchandising/payments/component/payment-common"
import { cn } from "@/lib/utils"

import { amountOf, todayValue, type ClaimDecisionBody } from "../claim.types"
import type { ClaimOptionLoader } from "./claim-filters"

// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-24"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-24"

export type ClaimDecisionMode = "agree" | "reject" | "factoryShare"

/** The claim a decision is taken on, as stored. */
export type ClaimDecisionTarget = {
  id: string
  claimNo: string
  claimDate: string
  currencyCode: string
  claimedAmount: number
  agreedAmount: number
  factoryShareAmount: number
  recoveredAmount: number
  supplier: AppComboboxOption | null
}

export type ClaimDecisionValues = {
  agreedAmount: string
  factoryShareAmount: string
  supplier: AppComboboxOption | null
  date: string
  note: string
}

export function decisionValuesFor(mode: ClaimDecisionMode, target: ClaimDecisionTarget): ClaimDecisionValues {
  return {
    agreedAmount: String(mode === "agree" ? target.claimedAmount : target.agreedAmount || ""),
    factoryShareAmount: target.factoryShareAmount ? String(target.factoryShareAmount) : "",
    supplier: target.supplier,
    date: todayValue(),
    note: "",
  }
}

/** The checks the API makes that the dialog can make first. */
export function decisionErrors(mode: ClaimDecisionMode, target: ClaimDecisionTarget, values: ClaimDecisionValues) {
  const errors: string[] = []
  if (mode !== "factoryShare") {
    if (!values.date) errors.push("The date is required.")
    else if (values.date > todayValue()) errors.push("The date cannot be in the future.")
    else if (values.date < target.claimDate) errors.push("The date cannot be before the claim date.")
  }
  if (mode === "reject") {
    if (!values.note.trim()) errors.push("Say why the claim is rejected.")
    return errors
  }
  const agreed = mode === "agree" ? amountOf(values.agreedAmount) : target.agreedAmount
  if (mode === "agree") {
    if (agreed == null || Number.isNaN(agreed) || agreed <= 0) errors.push("The agreed amount must be more than 0.")
    else if (agreed > target.claimedAmount) errors.push("The agreed amount cannot be more than the claimed amount.")
  }
  const share = amountOf(values.factoryShareAmount) ?? 0
  if (Number.isNaN(share) || share < 0) errors.push("The factory's share cannot be below 0.")
  else {
    if (agreed != null && !Number.isNaN(agreed) && share > agreed) errors.push("The factory's share cannot be more than the agreed amount.")
    if (share > 0 && !values.supplier) errors.push("Pick the factory that pays the share.")
    if (mode === "factoryShare" && share < target.recoveredAmount) errors.push("The factory's share cannot be below what was already recovered.")
  }
  return errors
}

export function decisionBody(mode: ClaimDecisionMode, values: ClaimDecisionValues): ClaimDecisionBody {
  if (mode === "reject") return { date: values.date || null, note: values.note.trim() || null }
  const share = amountOf(values.factoryShareAmount) ?? 0
  return {
    agreedAmount: mode === "agree" ? amountOf(values.agreedAmount) : undefined,
    factoryShareAmount: share,
    supplierId: values.supplier?.value ?? null,
    date: mode === "agree" ? values.date || null : undefined,
    note: mode === "agree" ? values.note.trim() || null : undefined,
  }
}

const TITLES: Record<ClaimDecisionMode, string> = {
  agree: "Agree",
  reject: "Reject",
  factoryShare: "Factory share of",
}

const DESCRIPTIONS: Record<ClaimDecisionMode, string> = {
  agree:
    "বায়ারের সাথে যে পরিমাণে মীমাংসা হয়েছে তা লিখুন (দাবির বেশি নয়)। এর কতটা ফ্যাক্টরি বহন করবে তা Factory Share-এ দিন; পরে ফ্যাক্টরি থেকে আদায় (Recovery) লেখা যাবে। বায়ার এটি Buyer Receipt-এর deduction দিয়ে কেটে নেবে।",
  reject: "দাবিটি বাতিল (Rejected) হবে; কারণ লিখুন। পরে দরকার হলে Reopen করে আবার Open করা যাবে।",
  factoryShare: "মীমাংসিত পরিমাণের কতটা ফ্যাক্টরি বহন করবে তা বদলান; যতটা আদায় হয়েছে তার কম করা যাবে না, আর কিছু আদায় হলে ফ্যাক্টরি বদলানো যাবে না।",
}

/** Agrees or rejects an open claim, or changes the factory's share of an agreed one. */
export function ClaimDecisionDialog({
  mode,
  target,
  values,
  working,
  error,
  supplierLoader,
  onValuesChange,
  onOpenChange,
  onConfirm,
}: {
  mode: ClaimDecisionMode | null
  target: ClaimDecisionTarget | null
  values: ClaimDecisionValues
  working: boolean
  error: string
  supplierLoader: ClaimOptionLoader
  onValuesChange: (values: ClaimDecisionValues) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const open = mode != null && target != null
  const update = <K extends keyof ClaimDecisionValues>(key: K, value: ClaimDecisionValues[K]) => onValuesChange({ ...values, [key]: value })
  const supplierFixed = mode === "factoryShare" && (target?.recoveredAmount ?? 0) > 0
  const currency = target?.currencyCode ?? ""

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
                {mode ? TITLES[mode] : ""} {target?.claimNo || "the claim"}
              </DialogTitle>
              <DialogDescription>{mode ? DESCRIPTIONS[mode] : ""}</DialogDescription>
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
                Claimed {moneyIn(currency, target.claimedAmount)}
                {mode === "factoryShare" ? ` · Agreed ${moneyIn(currency, target.agreedAmount)} · Recovered ${moneyIn(currency, target.recoveredAmount)}` : ""}
              </p>
            ) : null}
            {mode === "agree" ? (
              <div className={FIELD_CLASS}>
                <FieldLabel required>Agreed Amount</FieldLabel>
                <Input
                  value={values.agreedAmount}
                  inputMode="decimal"
                  onChange={(event) => update("agreedAmount", event.target.value)}
                  className={cn(FIELD_INPUT_CLASS, "text-right")}
                />
              </div>
            ) : null}
            {mode !== "factoryShare" ? (
              <div className={FIELD_CLASS}>
                <FieldLabel required>{mode === "agree" ? "Agreed On" : "Rejected On"}</FieldLabel>
                <AppDatePicker value={values.date} required max={todayValue()} min={target?.claimDate} onValueChange={(value) => update("date", value)} className={FIELD_INPUT_CLASS} />
              </div>
            ) : null}
            {mode !== "reject" ? (
              <>
                <div className={FIELD_CLASS}>
                  <div className="flex items-center gap-1">
                    <FieldLabel>Factory</FieldLabel>
                    <AppListPageLink href="/app-config/data/suppliers" label="supplier" className={LINK_CLASS} />
                  </div>
                  {supplierFixed ? (
                    <p className="flex h-7 items-center truncate text-xs text-slate-700 dark:text-slate-200">{values.supplier?.label || "-"}</p>
                  ) : (
                    <AppCombobox
                      value={values.supplier}
                      onValueChange={(option) => update("supplier", option)}
                      loadItems={supplierLoader}
                      initialLimit={20}
                      searchLimit={20}
                      placeholder="The factory responsible"
                      showClear={Boolean(values.supplier)}
                      inputClassName={FIELD_INPUT_CLASS}
                    />
                  )}
                </div>
                <div className={FIELD_CLASS}>
                  <FieldLabel>Factory Share</FieldLabel>
                  <Input
                    value={values.factoryShareAmount}
                    inputMode="decimal"
                    placeholder="0"
                    onChange={(event) => update("factoryShareAmount", event.target.value)}
                    className={cn(FIELD_INPUT_CLASS, "text-right")}
                  />
                </div>
              </>
            ) : null}
            {mode !== "factoryShare" ? (
              <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
                <FieldLabel required={mode === "reject"}>{mode === "reject" ? "Reason" : "Note"}</FieldLabel>
                <Textarea value={values.note} rows={3} maxLength={500} onChange={(event) => update("note", event.target.value)} className="min-h-16 text-xs" />
              </div>
            ) : null}
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={working} variant={mode === "reject" ? "destructive" : "default"} className={MAIN_BUTTON_CLASS}>
                {working ? (
                  <Loader2 className="size-4 animate-spin sm:size-3.5" />
                ) : mode === "agree" ? (
                  <CheckCircle2 className="size-4 sm:size-3.5" />
                ) : mode === "reject" ? (
                  <XCircle className="size-4 sm:size-3.5" />
                ) : (
                  <FileText className="size-4 sm:size-3.5" />
                )}
                {mode === "agree" ? "Agree" : mode === "reject" ? "Reject" : "Save"}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
