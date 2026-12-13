"use client"

import { CheckCircle2, Loader2 } from "lucide-react"

import { AppDatePicker } from "@/components/app-date-picker"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { FIELD_CLASS, FIELD_INPUT_CLASS, FieldLabel } from "@/features/merchandising/payments/component/payment-common"

import { todayValue } from "../factory-quotation.types"

// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"

/** A saved, priced offer the user may choose (disabled: its factory is suspended on its vendor profile). */
export type SelectableOffer = { id: string; label: string; disabled?: boolean }

export type SelectTarget = { id: string; quotationNo: string; requestDate: string; offers: SelectableOffer[] }

export type SelectValues = { offerId: string; date: string; note: string }

export const emptySelectValues = (offerId = ""): SelectValues => ({ offerId, date: todayValue(), note: "" })

/** What is wrong with the values (nothing = ready). */
export function selectErrors(target: SelectTarget, values: SelectValues) {
  const errors: string[] = []
  if (!values.offerId) errors.push("Pick the offer to select.")
  if (!values.date) errors.push("The selection date is required.")
  else if (values.date > todayValue()) errors.push("The selection date cannot be in the future.")
  else if (target.requestDate && values.date < target.requestDate) errors.push("The selection date cannot be before the request date.")
  return errors
}

/** PUT /{id}/select: the offer chosen, the day and why. */
export function FactoryQuotationSelectDialog({
  target,
  values,
  working,
  error,
  onValuesChange,
  onOpenChange,
  onConfirm,
}: {
  /** null = closed. */
  target: SelectTarget | null
  values: SelectValues
  working: boolean
  error: string
  onValuesChange: (values: SelectValues) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={target != null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden rounded-xl p-0 sm:max-w-lg">
        <form
          className="grid max-h-[90dvh] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]"
          onSubmit={(event) => {
            event.preventDefault()
            if (values.offerId && !working) onConfirm()
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>Select an offer for {target?.quotationNo || "the quotation"}</DialogTitle>
              <DialogDescription>
                বাছাই করা ফ্যাক্টরির অফার (FOB / CM) কোটেশনে Selected হবে; এরপর Order Placement-এ এই কোটেশন বেছে নিলে ফ্যাক্টরি ও দাম নিজে থেকে বসবে। কোটেশনটি আর বদলানো যাবে না, তবে কোনো Order Placement না নিলে Reopen করা যায়।
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          <div className="min-h-0 space-y-2 overflow-y-auto px-4 py-3 sm:px-6">
            <div className={FIELD_CLASS}>
              <FieldLabel required>Offer</FieldLabel>
              {target?.offers.length ? (
                <AppSelect
                  value={values.offerId}
                  placeholder="Pick the offer"
                  options={target.offers.map((offer) => ({
                    value: offer.id,
                    label: offer.disabled ? `${offer.label} (suspended)` : offer.label,
                    disabled: offer.disabled,
                  }))}
                  onValueChange={(offerId) => onValuesChange({ ...values, offerId })}
                  triggerClassName={FIELD_INPUT_CLASS}
                />
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">No saved offer with a price yet: add one and save first.</p>
              )}
            </div>
            <div className={FIELD_CLASS}>
              <FieldLabel required>Selected On</FieldLabel>
              <AppDatePicker
                value={values.date}
                required
                min={target?.requestDate || undefined}
                max={todayValue()}
                onValueChange={(date) => onValuesChange({ ...values, date })}
                className={FIELD_INPUT_CLASS}
              />
            </div>
            <div className={FIELD_CLASS}>
              <FieldLabel>Note</FieldLabel>
              <Textarea
                rows={3}
                maxLength={1000}
                value={values.note}
                placeholder="Why this factory (price, lead time, compliance ...)"
                onChange={(event) => onValuesChange({ ...values, note: event.target.value })}
                className="min-h-16 text-xs"
              />
            </div>
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button type="submit" disabled={!values.offerId || working} className={MAIN_BUTTON_CLASS}>
                {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <CheckCircle2 className="size-4 sm:size-3.5" />}
                Select
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
