"use client"

import { AppSelect } from "@/components/app-select"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ConfigField, ConfigToggle, HrMasterDataDialog } from "../../../shared/hr-master-data-dialog"
import type { HrMasterDataFormProps } from "../../../shared/hr-master-data-page"
import type { LeaveTypeSettings } from "../leave-type.types"

const FREQUENCIES = ["NONE", "MONTHLY", "QUARTERLY", "YEARLY"].map((value) => ({ value, label: value }))

export function LeaveTypeEntryForm({ form }: { form: HrMasterDataFormProps }) {
  const { values, onValuesChange } = form
  const busy = form.submitting || form.loading
  const settings = values.settings as unknown as LeaveTypeSettings
  const setting = <K extends keyof LeaveTypeSettings>(key: K, value: LeaveTypeSettings[K]) =>
    onValuesChange({ ...values, settings: { ...values.settings, [key]: value } })
  const number = (key: keyof LeaveTypeSettings, label: string, props: { min?: number; max?: number; step?: string; disabled?: boolean } = {}) => (
    <ConfigField label={label} htmlFor={`leave-type-${key}`}>
      <Input
        id={`leave-type-${key}`}
        type="number"
        inputMode="decimal"
        min={props.min ?? 0}
        max={props.max}
        step={props.step}
        disabled={busy || props.disabled}
        value={String(settings[key] ?? 0)}
        onChange={(event) => setting(key, Number(event.target.value) as never)}
      />
    </ConfigField>
  )
  return (
    <HrMasterDataDialog
      form={form}
      label="leave type"
      description="ছুটির ধরন, হিসাবের নিয়ম আর আবেদনের বিকল্প ঠিক করুন। নিষ্ক্রিয় করলেও আগের আবেদন থেকে যায়।"
      codePlaceholder="ANNUAL"
      namePlaceholder="Annual Leave"
      wide
    >
      <ConfigField label="Color" htmlFor="leave-type-color">
        <Input id="leave-type-color" type="color" value={settings.color || "#2563eb"} disabled={busy} className="p-1" onChange={(event) => setting("color", event.target.value)} />
      </ConfigField>
      {number("sortOrder", "Sort order", { max: 9999 })}
      <ConfigField label="Description" htmlFor="leave-type-description" wide>
        <Textarea id="leave-type-description" rows={2} value={settings.description ?? ""} disabled={busy} onChange={(event) => setting("description", event.target.value)} />
      </ConfigField>
      <ConfigField label="Classification">
        <AppSelect value={settings.leaveClassification} onValueChange={(value) => setting("leaveClassification", value as LeaveTypeSettings["leaveClassification"])} options={[{ value: "PAID", label: "Paid" }, { value: "UNPAID", label: "Unpaid" }]} disabled={busy} triggerClassName="h-7 w-full" />
      </ConfigField>
      <ConfigField label="Unit">
        <AppSelect value={settings.dayUnit} onValueChange={(value) => setting("dayUnit", value as LeaveTypeSettings["dayUnit"])} options={[{ value: "DAY", label: "Day" }, { value: "HOUR", label: "Hour" }]} disabled={busy} triggerClassName="h-7 w-full" />
      </ConfigField>
      {number("approvalLevels", "Approval levels", { min: 1, max: 3 })}
      <ConfigField label="Accrual frequency">
        <AppSelect value={settings.accrualFrequency} onValueChange={(value) => setting("accrualFrequency", value as LeaveTypeSettings["accrualFrequency"])} options={FREQUENCIES} disabled={busy} triggerClassName="h-7 w-full" />
      </ConfigField>
      {number("accrualRate", "Accrual rate (days per period)", { step: "0.01" })}
      {number("maxConsecutiveDays", "Maximum consecutive days", { step: "0.5" })}
      {number("noticePeriodDays", "Advance notice days", { max: 730 })}
      {number("documentationRequiredAfterDays", "Document required after days", { step: "0.5" })}
      {number("carryForwardCap", "Carry-forward cap", { step: "0.5", disabled: !settings.carryForwardAllowed })}
      {number("expiryMonths", "Carried days expire after (months)", { max: 120 })}
      <div className="grid min-w-0 gap-2 sm:col-span-2 sm:grid-cols-2">
        <ConfigToggle label="Count calendar days" hint="ছুটির মাঝের ছুটির দিন আর সাপ্তাহিক ছুটিও গোনা হবে।" checked={settings.countCalendarDays} disabled={busy} onChange={(checked) => setting("countCalendarDays", checked)} />
        <ConfigToggle label="Allow half-day" hint="প্রথম বা দ্বিতীয় অর্ধেক দিনের ছুটি।" checked={settings.halfDayAllowed} disabled={busy} onChange={(checked) => setting("halfDayAllowed", checked)} />
        <ConfigToggle label="Allow hourly" hint="ঘণ্টা হিসেবে ছুটি।" checked={settings.hourlyAllowed} disabled={busy} onChange={(checked) => setting("hourlyAllowed", checked)} />
        <ConfigToggle label="Allow negative balance" hint="ব্যালান্স শূন্যের নিচে যেতে পারবে।" checked={settings.allowNegativeBalance} disabled={busy} onChange={(checked) => setting("allowNegativeBalance", checked)} />
        <ConfigToggle label="Attachment required" hint="আবেদনে প্রমাণপত্র লাগবে।" checked={settings.attachmentRequired} disabled={busy} onChange={(checked) => setting("attachmentRequired", checked)} />
        <ConfigToggle label="Carry forward" hint="বছর শেষে না-নেওয়া ছুটি পরের বছরে যাবে (সীমা পর্যন্ত)।" checked={settings.carryForwardAllowed} disabled={busy} onChange={(checked) => setting("carryForwardAllowed", checked)} />
        <ConfigToggle label="Encashable" hint="না-নেওয়া ছুটি টাকায় নেওয়া যাবে।" checked={settings.encashable} disabled={busy} onChange={(checked) => setting("encashable", checked)} />
      </div>
    </HrMasterDataDialog>
  )
}
