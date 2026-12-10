"use client"

// The commission rate a buyer carries and a job may override (backlog M-17; CommissionRateRules on the API): the type
// (percent of the invoiced value or an amount per piece), the rate, and who pays it (the buyer, or the factory). A job's
// type "" keeps the buyer's rate and NONE means no commission on that job.

import { AppSelect } from "@/components/app-select"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

import { COMMISSION_TYPE_LABELS, PAYER_LABELS, PAYERS } from "../commission.types"

export type CommissionRateValues = {
  /** "" = none (buyer) / the buyer's (job); "PERCENT" | "PER_PIECE"; "NONE" on a job only. */
  commissionType: string
  commissionRate: string
  commissionPaidBy: string
}

export const EMPTY_COMMISSION_RATE: CommissionRateValues = { commissionType: "", commissionRate: "", commissionPaidBy: "BUYER" }

const DEFAULT_VALUE = "__default__"
const isRated = (type: string) => type === "PERCENT" || type === "PER_PIECE"

/** The stored rate as form values. */
export function commissionRateValues(record: { commissionType?: string | null; commissionRate?: number | null; commissionPaidBy?: string | null }): CommissionRateValues {
  return {
    commissionType: record.commissionType ?? "",
    commissionRate: isRated(record.commissionType ?? "") && record.commissionRate != null ? String(record.commissionRate) : "",
    commissionPaidBy: record.commissionPaidBy ?? "BUYER",
  }
}

/** What the API takes. A buyer sends a rate of 0 without a type, a job null (the buyer's). */
export function commissionRatePayload(values: CommissionRateValues, forJob: boolean) {
  const rated = isRated(values.commissionType)
  const rate = Number(values.commissionRate)
  return {
    commissionType: values.commissionType || null,
    commissionRate: rated ? (Number.isFinite(rate) ? rate : 0) : forJob ? null : 0,
    commissionPaidBy: rated ? values.commissionPaidBy || "BUYER" : null,
  }
}

/** The API's checks, so the form can show them first; "" = fine. */
export function commissionRateProblem(values: CommissionRateValues) {
  if (!isRated(values.commissionType)) return ""
  const rate = Number(values.commissionRate)
  if (values.commissionRate.trim() === "" || !Number.isFinite(rate) || rate < 0) return "Enter the commission rate (0 or more)."
  if (values.commissionType === "PERCENT" && rate > 100) return "A commission percent must be between 0 and 100."
  if (values.commissionType === "PER_PIECE" && rate > 1000) return "A commission per piece must be between 0 and 1,000."
  return ""
}

export function CommissionRateFields({
  values,
  onChange,
  forJob = false,
  disabled = false,
  idPrefix,
  labelClassName,
  controlClassName,
  className,
}: {
  values: CommissionRateValues
  onChange: (next: CommissionRateValues) => void
  /** A job: "" = the buyer's rate, and NONE is offered. */
  forJob?: boolean
  disabled?: boolean
  idPrefix: string
  labelClassName?: string
  controlClassName?: string
  className?: string
}) {
  const rated = isRated(values.commissionType)
  const typeOptions = [
    { value: DEFAULT_VALUE, label: forJob ? "The buyer's rate" : "No commission" },
    { value: "PERCENT", label: COMMISSION_TYPE_LABELS.PERCENT },
    { value: "PER_PIECE", label: COMMISSION_TYPE_LABELS.PER_PIECE },
    ...(forJob ? [{ value: "NONE", label: COMMISSION_TYPE_LABELS.NONE }] : []),
  ]
  const labelClass = cn("block text-xs font-semibold text-slate-700 dark:text-slate-300", labelClassName)

  return (
    <div className={cn("grid gap-x-3 gap-y-1.5 sm:grid-cols-3", className)}>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor={`${idPrefix}commissionType`} className={labelClass}>Commission</label>
        <AppSelect
          triggerId={`${idPrefix}commissionType`}
          value={values.commissionType || DEFAULT_VALUE}
          onValueChange={(value) => {
            const type = value === DEFAULT_VALUE ? "" : value
            onChange({ ...values, commissionType: type, commissionRate: isRated(type) ? values.commissionRate : "" })
          }}
          options={typeOptions}
          disabled={disabled}
          triggerClassName={controlClassName}
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor={`${idPrefix}commissionRate`} className={labelClass}>
          {values.commissionType === "PER_PIECE" ? "Rate per Piece" : "Rate %"}
          {rated ? <span className="text-red-500"> *</span> : null}
        </label>
        <Input
          id={`${idPrefix}commissionRate`}
          value={values.commissionRate}
          inputMode="decimal"
          placeholder={rated ? (values.commissionType === "PERCENT" ? "e.g. 5" : "e.g. 0.25") : "-"}
          disabled={disabled || !rated}
          onChange={(event) => onChange({ ...values, commissionRate: event.target.value })}
          className={cn("text-right", controlClassName)}
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor={`${idPrefix}commissionPaidBy`} className={labelClass}>Paid By</label>
        <AppSelect
          triggerId={`${idPrefix}commissionPaidBy`}
          value={values.commissionPaidBy || "BUYER"}
          onValueChange={(value) => onChange({ ...values, commissionPaidBy: value })}
          options={PAYERS.map((payer) => ({ value: payer, label: PAYER_LABELS[payer] }))}
          disabled={disabled || !rated}
          triggerClassName={controlClassName}
        />
      </div>
    </div>
  )
}
