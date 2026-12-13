"use client"

import type { ReactNode } from "react"
import { Loader2 } from "lucide-react"

import { AppDatePicker } from "@/components/app-date-picker"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { formatPrice, parseNumber } from "@/features/merchandising/export-lcs/export-lc.types"
import {
  CELL_INPUT_CLASS,
  FIELD_CLASS,
  FIELD_INPUT_CLASS,
  FieldLabel,
  HEAD_CLASS,
  NUM_CELL_CLASS,
  TD_CLASS,
  TEXT_CELL_CLASS,
} from "@/features/merchandising/payments/component/payment-common"
import { formatQty, todayValue } from "@/features/merchandising/work-orders/work-order.types"
import { cn } from "@/lib/utils"

// One dialog for the status steps of Buyer Enquiries and Price Quotations (backlog M-03 / M-04): a day, a note (the
// reason when required), the buyer's reference, and per quotation line a price (a new offer, the buyer's counter, the
// agreed price). Controlled by the workspace; what each step needs comes from its `spec`.

export type NegotiationStepLine = {
  id: string
  styleNo: string
  description: string
  quantity: number
  /** The price on offer now. */
  offerPrice: number | null
  /** The buyer's latest counter. */
  counterPrice: number | null
  /** What the user types ("" = the step's default for the line). */
  price: string
}

export type NegotiationStepValues = { date: string; note: string; reference: string; lines: NegotiationStepLine[] }

export type NegotiationStepSpec = {
  title: string
  description: string
  button: string
  icon: ReactNode
  destructive?: boolean
  /** The day's label; left out = no day. */
  dateLabel?: string
  /** The earliest day allowed ("yyyy-MM-dd"). */
  dateMin?: string
  noteLabel?: string
  noteRequired?: boolean
  referenceLabel?: string
  /** The price column's header; left out = no lines. */
  priceHeader?: string
  /** What a blank price means, shown under the grid (Bangla, R34). */
  priceHint?: string
  /** Every line needs a price. */
  priceRequired?: boolean
}

const LINES_GRID_ID = "negotiation-step-lines"
const LINE_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 40 },
  { id: "style", width: 180 },
  { id: "qty", width: 90 },
  { id: "offer", width: 100 },
  { id: "counter", width: 100 },
  { id: "price", width: 120 },
]
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"

export const emptyStepValues = (lines: NegotiationStepLine[] = []): NegotiationStepValues => ({ date: todayValue(), note: "", reference: "", lines })

/** What is wrong with the values for this step (nothing = ready). */
export function negotiationStepErrors(spec: NegotiationStepSpec, values: NegotiationStepValues) {
  const errors: string[] = []
  if (spec.dateLabel) {
    if (!values.date) errors.push(`${spec.dateLabel} is required.`)
    else if (values.date > todayValue()) errors.push(`${spec.dateLabel} cannot be in the future.`)
    else if (spec.dateMin && values.date < spec.dateMin) errors.push(`${spec.dateLabel} cannot be before ${spec.dateMin}.`)
  }
  if (spec.noteRequired && !values.note.trim()) errors.push(`${spec.noteLabel ?? "The note"} is required.`)
  if (spec.priceHeader) {
    values.lines.forEach((line, index) => {
      const price = parseNumber(line.price)
      if (price == null) {
        if (spec.priceRequired) errors.push(`Line ${index + 1} (${line.styleNo}): ${spec.priceHeader} is required.`)
      } else if (Number.isNaN(price) || price <= 0) errors.push(`Line ${index + 1} (${line.styleNo}): ${spec.priceHeader} must be more than 0.`)
    })
  }
  return errors
}

/** The lines' typed prices: only the lines given one. */
export function stepLinePrices(values: NegotiationStepValues) {
  return values.lines
    .map((line) => ({ id: line.id, price: parseNumber(line.price) }))
    .filter((line): line is { id: string; price: number } => line.price != null && !Number.isNaN(line.price))
}

export function NegotiationStepDialog({
  spec,
  values,
  working,
  error,
  onValuesChange,
  onOpenChange,
  onConfirm,
}: {
  /** null = closed. */
  spec: NegotiationStepSpec | null
  values: NegotiationStepValues
  working: boolean
  error: string
  onValuesChange: (values: NegotiationStepValues) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const ready = spec ? !(spec.noteRequired && !values.note.trim()) : false

  function setPrice(id: string, price: string) {
    onValuesChange({ ...values, lines: values.lines.map((line) => (line.id === id ? { ...line, price } : line)) })
  }

  return (
    <Dialog open={spec != null} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden rounded-xl p-0",
          spec?.priceHeader ? "sm:max-w-3xl" : "sm:max-w-lg",
        )}
      >
        <form
          className="grid max-h-[90dvh] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]"
          onSubmit={(event) => {
            event.preventDefault()
            if (ready && !working) onConfirm()
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{spec?.title}</DialogTitle>
              <DialogDescription>{spec?.description}</DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          <div className="min-h-0 space-y-2 overflow-y-auto px-4 py-3 sm:px-6">
            {spec?.dateLabel || spec?.referenceLabel ? (
              <div className="grid gap-x-3 gap-y-1.5 sm:grid-cols-2">
                {spec.dateLabel ? (
                  <div className={FIELD_CLASS}>
                    <FieldLabel required>{spec.dateLabel}</FieldLabel>
                    <AppDatePicker
                      value={values.date}
                      required
                      min={spec.dateMin}
                      max={todayValue()}
                      onValueChange={(date) => onValuesChange({ ...values, date })}
                      className={FIELD_INPUT_CLASS}
                    />
                  </div>
                ) : null}
                {spec.referenceLabel ? (
                  <div className={FIELD_CLASS}>
                    <FieldLabel>{spec.referenceLabel}</FieldLabel>
                    <Input
                      value={values.reference}
                      maxLength={100}
                      onChange={(event) => onValuesChange({ ...values, reference: event.target.value })}
                      className={FIELD_INPUT_CLASS}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            {spec?.noteLabel ? (
              <div className={FIELD_CLASS}>
                <FieldLabel required={spec.noteRequired}>{spec.noteLabel}</FieldLabel>
                <Textarea
                  rows={3}
                  maxLength={1000}
                  value={values.note}
                  onChange={(event) => onValuesChange({ ...values, note: event.target.value })}
                  className="min-h-16 text-xs"
                />
              </div>
            ) : null}

            {spec?.priceHeader && values.lines.length ? (
              <div className="space-y-1">
                <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                  <AppGridTable gridId={LINES_GRID_ID} columns={LINE_COLUMNS} className="text-left text-xs">
                    <thead className={HEAD_CLASS}>
                      <tr>
                        <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                        <AppGridTh column="style" className="px-2 py-2">Style</AppGridTh>
                        <AppGridTh column="qty" className="px-2 py-2 text-right">Qty</AppGridTh>
                        <AppGridTh column="offer" className="px-2 py-2 text-right" title="The price on offer now">Offer</AppGridTh>
                        <AppGridTh column="counter" className="px-2 py-2 text-right" title="The buyer's latest counter">Counter</AppGridTh>
                        <AppGridTh column="price" className="px-2 py-2 text-right">{spec.priceHeader}</AppGridTh>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                      {values.lines.map((line, index) => (
                        <tr key={line.id} className="bg-white dark:bg-transparent">
                          <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                          <td className={TEXT_CELL_CLASS} title={[line.styleNo, line.description].filter(Boolean).join(" · ")}>
                            <p className="truncate">{line.styleNo || "-"}</p>
                            {line.description ? <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{line.description}</p> : null}
                          </td>
                          <td className={NUM_CELL_CLASS}>{formatQty(line.quantity)}</td>
                          <td className={NUM_CELL_CLASS}>{formatPrice(line.offerPrice)}</td>
                          <td className={NUM_CELL_CLASS}>{formatPrice(line.counterPrice)}</td>
                          <td className="px-1 py-1">
                            <Input
                              value={line.price}
                              inputMode="decimal"
                              aria-label={spec.priceHeader}
                              {...appGridCell(LINES_GRID_ID, index, 0)}
                              onChange={(event) => setPrice(line.id, event.target.value)}
                              className={cn(CELL_INPUT_CLASS, "text-right")}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </AppGridTable>
                </div>
                {spec.priceHint ? <p className="text-[11px] text-slate-500 dark:text-slate-400">{spec.priceHint}</p> : null}
              </div>
            ) : null}
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button type="submit" variant={spec?.destructive ? "destructive" : "default"} disabled={!ready || working} className={MAIN_BUTTON_CLASS}>
                {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : spec?.icon}
                {spec?.button}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
