"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { EMPLOYEE_LIST_PAGE } from "../../shared/hr-options"
import type { HrOption } from "../../shared/hr.types"
import { quantity, type LeaveAdjustmentValues } from "../leave.types"

const FIELD_CLASS = "min-w-0 space-y-0.5"

export type LeaveAdjustmentResult = { previousBalance: number; available: number }

/** An HR adjustment of a balance (a ledger row). After saving it shows the result (R32) until closed. */
export function LeaveAdjustmentDialog({
  open,
  values,
  leaveTypes,
  currentBalance,
  result,
  submitting,
  error,
  loadEmployees,
  onOpenChange,
  onChange,
  onSubmit,
}: {
  open: boolean
  values: LeaveAdjustmentValues
  leaveTypes: HrOption[]
  /** The balance of the picked employee and leave type, when the Balance view has it. */
  currentBalance: number | null
  result: LeaveAdjustmentResult | null
  submitting: boolean
  error: string
  loadEmployees: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onOpenChange: (open: boolean) => void
  onChange: <K extends keyof LeaveAdjustmentValues>(name: K, value: LeaveAdjustmentValues[K]) => void
  onSubmit: () => void
}) {
  const amount = Number(values.amount) || 0
  const readOnly = Boolean(result)
  return (
    <HrFormDialog
      open={open}
      title={result ? "Leave balance adjusted" : "Adjust leave balance"}
      description="কর্মীর ছুটির ব্যালান্সে দিন যোগ (+) বা বাদ (−) দিন; লেজারে কারণসহ লেখা থাকবে।"
      values={{}}
      submitting={submitting}
      error={error}
      readOnly={readOnly}
      onOpenChange={onOpenChange}
      onChange={() => undefined}
      onSubmit={onSubmit}
    >
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <label className={HR_FIELD_LABEL_CLASS}>Employee *</label>
          <AppListPageLink href={EMPLOYEE_LIST_PAGE.href} label={EMPLOYEE_LIST_PAGE.label} />
        </div>
        <AppCombobox
          value={values.employee}
          onValueChange={(employee) => onChange("employee", employee)}
          loadItems={loadEmployees}
          placeholder="Select employee"
          disabled={readOnly || submitting}
          inputClassName="h-7 text-xs"
        />
      </div>
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <label className={HR_FIELD_LABEL_CLASS}>Leave type *</label>
          <AppListPageLink href="/hr-payroll/leave/leave-type" label="leave type" />
        </div>
        <AppSelect
          value={values.leaveTypeId}
          onValueChange={(value) => onChange("leaveTypeId", value)}
          options={leaveTypes}
          placeholder="Select leave type"
          disabled={readOnly || submitting}
          triggerClassName="h-7 w-full"
        />
      </div>
      <div className={FIELD_CLASS}>
        <label className={HR_FIELD_LABEL_CLASS}>Adjustment (days) *</label>
        <Input
          type="number"
          inputMode="decimal"
          step="0.5"
          className="h-7 text-xs"
          value={values.amount}
          placeholder="+2 or -1.5"
          disabled={readOnly || submitting}
          onChange={(event) => onChange("amount", event.target.value)}
        />
      </div>
      <div className={FIELD_CLASS}>
        <label className={HR_FIELD_LABEL_CLASS}>Effective date *</label>
        <AppDatePicker
          value={values.effectiveDate}
          required
          disabled={readOnly || submitting}
          onValueChange={(value) => onChange("effectiveDate", value)}
          className="h-7 w-full"
        />
      </div>
      <div className={`${FIELD_CLASS} sm:col-span-2`}>
        <label className={HR_FIELD_LABEL_CLASS}>Reason *</label>
        <Textarea
          rows={3}
          className="min-h-16 text-xs"
          value={values.reason}
          maxLength={500}
          disabled={readOnly || submitting}
          onChange={(event) => onChange("reason", event.target.value)}
        />
      </div>
      <div className={`${FIELD_CLASS} sm:col-span-2`}>
        <label className={HR_FIELD_LABEL_CLASS}>Reference</label>
        <Input
          className="h-7 text-xs"
          value={values.reference}
          maxLength={100}
          disabled={readOnly || submitting}
          onChange={(event) => onChange("reference", event.target.value)}
        />
      </div>
      <p className="rounded-xl border bg-slate-50/70 px-3 py-2 text-xs sm:col-span-2 dark:bg-white/[0.03]">
        {result
          ? `Balance changed from ${quantity(result.previousBalance)} to ${quantity(result.available)}.`
          : currentBalance === null
            ? `Adjustment: ${amount > 0 ? "+" : ""}${quantity(amount)} day(s).`
            : `Current balance ${quantity(currentBalance)} · adjustment ${amount > 0 ? "+" : ""}${quantity(amount)} · new balance ${quantity(currentBalance + amount)}`}
      </p>
    </HrFormDialog>
  )
}
