"use client"

import type { ReactNode } from "react"
import { Loader2, FileText } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"

import type { ExchangeRateFormValues } from "../exchange-rate.types"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppRecordViewActions } from "@/components/app-record-view-actions"

type ExchangeRateFormDialogProps = {
  open: boolean
  /**
   * R32: the saved rate, read only, with Add New beside Close (no Edit: rates are edited inline in the list). Its
   * Add New is `onAddNew`.
   */
  viewing?: boolean
  onAddNew?: () => void
  submitting: boolean
  error: string
  values: ExchangeRateFormValues
  onValuesChange: (values: ExchangeRateFormValues) => void
  onOpenChange: (open: boolean) => void
  onSubmit: (values: ExchangeRateFormValues) => void
}

function FieldLabel({ htmlFor, children, required = false }: { htmlFor: string; children: ReactNode; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium">
      {children}
      {required ? <span className="text-destructive"> *</span> : null}
    </label>
  )
}

/** Adds a rate by hand (a date or currency the provider missed). Existing rates are edited inline in the list. */
export function ExchangeRateFormDialog({
  open,
  viewing = false,
  onAddNew,
  submitting,
  error,
  values: draft,
  onValuesChange,
  onOpenChange,
  onSubmit,
}: ExchangeRateFormDialogProps) {
  function update<K extends keyof ExchangeRateFormValues>(key: K, value: ExchangeRateFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-lg">
        <form
          className="flex max-h-[95dvh] sm:max-h-[calc(100vh-2rem)] flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            if (!viewing) onSubmit(draft)
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pl-6 pr-10 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{viewing ? "Exchange rate" : "Add exchange rate"}</DialogTitle>
              <DialogDescription>
                {viewing ? (
                  "সেভ হয়েছে। রেট বদলাতে তালিকায় সরাসরি লিখুন, নতুন যোগ করতে Add New চাপুন।"
                ) : (
                  <>
                    If the pair already has a rate on that day, it is updated with this one; otherwise a new rate is added. Either way
                    it counts as edited by hand: the daily job leaves it as it is, and Rerun latest replaces it only on today&apos;s date.
                  </>
                )}
              </DialogDescription>
            </DialogHeader>

            {error ? (
              <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </div>
            ) : null}
          </div>

          {/* R32: view mode disables every control in the body. */}
          <fieldset disabled={viewing} className="contents">
          <ScrollArea className="min-h-0 flex-1">
            <div className="space-y-4 px-6 py-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel htmlFor="exchangeRateFrom" required>From currency</FieldLabel>
                  <Input
                    id="exchangeRateFrom"
                    value={draft.fromCurrencyCode}
                    onChange={(event) => update("fromCurrencyCode", event.target.value.toUpperCase())}
                    placeholder="e.g. USD"
                    maxLength={10}
                    autoComplete="off"
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-2">
                  <FieldLabel htmlFor="exchangeRateTo" required>To currency</FieldLabel>
                  <Input
                    id="exchangeRateTo"
                    value={draft.toCurrencyCode}
                    onChange={(event) => update("toCurrencyCode", event.target.value.toUpperCase())}
                    placeholder="e.g. BDT"
                    maxLength={10}
                    autoComplete="off"
                    disabled={submitting}
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel htmlFor="exchangeRateDate" required>Date</FieldLabel>
                  <AppDatePicker
                    id="exchangeRateDate"
                    required
                    value={draft.currencyDate}
                    onValueChange={(value) => update("currencyDate", value)}
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-2">
                  <FieldLabel htmlFor="exchangeRateValue" required>Rate</FieldLabel>
                  <Input
                    id="exchangeRateValue"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={draft.rate}
                    onChange={(event) => update("rate", event.target.value)}
                    placeholder="e.g. 122.5"
                    disabled={submitting}
                  />
                </div>
              </div>

              <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                1 {draft.fromCurrencyCode || "FROM"} × rate = {draft.toCurrencyCode || "TO"}. The reverse rate ({draft.toCurrencyCode || "TO"} →{" "}
                {draft.fromCurrencyCode || "FROM"} = 1 / rate) is saved with it.
              </p>
            </div>
          </ScrollArea>
          </fieldset>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
              >
                {viewing ? "Close" : "Cancel"}
              </Button>
              {viewing ? (
                <AppRecordViewActions onAddNew={onAddNew} addNewClassName="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20" />
              ) : (
                <Button type="submit" disabled={submitting} className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20">
                  {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                  Save rate
                </Button>
              )}
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
