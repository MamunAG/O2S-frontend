"use client"

import { Plus, Trash2 } from "lucide-react"

import { AppDatePicker } from "@/components/app-date-picker"
import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { HR_FIELD_LABEL_CLASS } from "../../../shared/hr-form-dialog"
import type { HrOption } from "../../../shared/hr.types"
import { ConfigField, HrMasterDataDialog } from "../../../shared/hr-master-data-dialog"
import { settingText, type HrMasterDataFormProps } from "../../../shared/hr-master-data-page"

type Rule = Record<string, unknown>
const GRID = "hr-leave-policy-rules"
const COLUMNS: AppGridColumn[] = [
  { id: "leaveType", width: 190 },
  { id: "entitlement", width: 100 },
  { id: "accrual", width: 130 },
  { id: "maximum", width: 100 },
  { id: "notice", width: 90 },
  { id: "document", width: 110 },
  { id: "halfDay", width: 70, resizable: false },
  { id: "negative", width: 80, resizable: false },
  { id: "actions", width: 40, resizable: false },
]
const TH = "border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold dark:border-white/10 dark:bg-white/5"
const TD = "border-b border-slate-200/70 px-1 py-1 align-top text-xs dark:border-white/10"
const FREQUENCIES = ["NONE", "MONTHLY", "QUARTERLY", "YEARLY"].map((value) => ({ value, label: value }))
const NEW_RULE: Rule = { leaveTypeId: "", entitlement: 0, accrualFrequency: "NONE", maximumDays: 0, noticePeriodDays: 0, halfDayAllowed: true, allowNegativeBalance: false, documentationAfterDays: 0, carryForwardAllowed: false }

export function LeavePolicyEntryForm({ form, leaveTypes }: { form: HrMasterDataFormProps; leaveTypes: HrOption[] }) {
  const { values, onValuesChange } = form
  const busy = form.submitting || form.loading
  const settings = values.settings
  const rules = (Array.isArray(settings.rules) ? settings.rules : []) as Rule[]
  const setting = (key: string, value: unknown) => onValuesChange({ ...values, settings: { ...settings, [key]: value } })
  const update = (index: number, key: string, value: unknown) => setting("rules", rules.map((rule, row) => (row === index ? { ...rule, [key]: value } : rule)))
  const numberCell = (rule: Rule, index: number, key: string, column: number, step = "0.5") => (
    <Input type="number" inputMode="decimal" min={0} step={step} value={settingText(rule[key])} disabled={busy} className="h-7 text-right text-xs" onChange={(event) => update(index, key, Number(event.target.value))} {...appGridCell(GRID, index, column)} />
  )
  return (
    <HrMasterDataDialog
      form={form}
      label="leave policy"
      description="কার্যকর তারিখ দিন আর প্রতিটি ছুটির ধরনের জন্য একটি নিয়ম: প্রাপ্য দিন, জমার হার, সর্বোচ্চ দিন, নোটিশ আর প্রমাণপত্র।"
      codePlaceholder="STAFF-2026"
      namePlaceholder="Staff leave policy"
      wide
    >
      <ConfigField label="Effective from *">
        <AppDatePicker value={settingText(settings.effectiveFrom)} onValueChange={(value) => setting("effectiveFrom", value)} required disabled={busy} className="h-7 w-full" />
      </ConfigField>
      <ConfigField label="Effective to">
        <AppDatePicker value={settingText(settings.effectiveTo)} min={settingText(settings.effectiveFrom) || undefined} onValueChange={(value) => setting("effectiveTo", value)} disabled={busy} className="h-7 w-full" />
      </ConfigField>
      <ConfigField label="Policy status">
        <AppSelect value={settingText(settings.status) || "DRAFT"} onValueChange={(value) => setting("status", value)} options={["DRAFT", "ACTIVE", "INACTIVE"].map((value) => ({ value, label: value }))} disabled={busy} triggerClassName="h-7 w-full" />
      </ConfigField>
      <div className="min-w-0 space-y-1 sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <p className={HR_FIELD_LABEL_CLASS}>Rules by leave type</p>
            <AppListPageLink href="/hr-payroll/leave/leave-type" label="leave type" />
          </div>
          <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={busy} onClick={() => setting("rules", [...rules, { ...NEW_RULE }])}>
            <Plus className="size-3" />
            Add rule
          </Button>
        </div>
        <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
          <AppGridTable gridId={GRID} columns={COLUMNS} className="w-full">
            <thead>
              <tr>
                <AppGridTh column="leaveType" className={TH}>Leave type</AppGridTh>
                <AppGridTh column="entitlement" className={`${TH} text-right`}>Entitlement</AppGridTh>
                <AppGridTh column="accrual" className={TH}>Accrual</AppGridTh>
                <AppGridTh column="maximum" className={`${TH} text-right`}>Max days</AppGridTh>
                <AppGridTh column="notice" className={`${TH} text-right`}>Notice</AppGridTh>
                <AppGridTh column="document" className={`${TH} text-right`}>Doc after</AppGridTh>
                <AppGridTh column="halfDay" className={TH}>Half-day</AppGridTh>
                <AppGridTh column="negative" className={TH}>Negative</AppGridTh>
                <AppGridTh column="actions" className={TH}><span className="sr-only">Actions</span></AppGridTh>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule, index) => (
                <tr key={index}>
                  <td className={TD}>
                    <AppSelect value={settingText(rule.leaveTypeId)} onValueChange={(value) => update(index, "leaveTypeId", value)} options={leaveTypes} placeholder="Leave type" disabled={busy} triggerClassName="h-7 w-full text-xs" />
                  </td>
                  <td className={TD}>{numberCell(rule, index, "entitlement", 0)}</td>
                  <td className={TD}>
                    <AppSelect value={settingText(rule.accrualFrequency) || "NONE"} onValueChange={(value) => update(index, "accrualFrequency", value)} options={FREQUENCIES} disabled={busy} triggerClassName="h-7 w-full text-xs" />
                  </td>
                  <td className={TD}>{numberCell(rule, index, "maximumDays", 1)}</td>
                  <td className={TD}>{numberCell(rule, index, "noticePeriodDays", 2, "1")}</td>
                  <td className={TD}>{numberCell(rule, index, "documentationAfterDays", 3)}</td>
                  <td className={`${TD} text-center`}>
                    <Checkbox checked={Boolean(rule.halfDayAllowed)} disabled={busy} aria-label="Half-day allowed" className="mt-1.5" onCheckedChange={(checked) => update(index, "halfDayAllowed", checked === true)} />
                  </td>
                  <td className={`${TD} text-center`}>
                    <Checkbox checked={Boolean(rule.allowNegativeBalance)} disabled={busy} aria-label="Negative balance allowed" className="mt-1.5" onCheckedChange={(checked) => update(index, "allowNegativeBalance", checked === true)} />
                  </td>
                  <td className={`${TD} sticky right-0 z-10 border-l bg-white px-0.5 dark:bg-slate-950`}>
                    <Button type="button" variant="ghost" size="icon" className="size-7 rounded-lg text-slate-500 hover:text-destructive" disabled={busy} aria-label="Remove rule" onClick={() => setting("rules", rules.filter((_, row) => row !== index))}>
                      <Trash2 className="size-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
              {!rules.length ? (
                <tr>
                  <td colSpan={9} className={`${TD} py-3 text-center text-slate-500`}>No rules yet. Use Add rule.</td>
                </tr>
              ) : null}
            </tbody>
          </AppGridTable>
        </div>
      </div>
    </HrMasterDataDialog>
  )
}
