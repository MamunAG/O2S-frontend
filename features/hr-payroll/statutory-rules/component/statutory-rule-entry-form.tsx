"use client"

import { Plus, Trash2 } from "lucide-react"

import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import type { StatutoryRuleRecord } from "../../operations/operations.types"
import { HR_FIELD_LABEL_CLASS, HrFormDialog, HrFormFields, type HrFormField } from "../../shared/hr-form-dialog"
import { MONTHS, ROUNDING, newBracket, type BracketRow, type StatutoryRuleForm } from "../statutory-rules.types"

const GRID = "hr-tax-brackets"
const COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 44, resizable: false },
  { id: "amount", width: 220 },
  { id: "percent", width: 120 },
  { id: "actions", width: 40, resizable: false },
]
const TH = "border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold dark:border-white/10 dark:bg-white/5"
const TD = "border-b border-slate-200/70 px-1 py-1 text-xs dark:border-white/10"
const HINT = "text-xs text-muted-foreground"
const WIDE = "sm:col-span-2"

const PACK_FIELDS: HrFormField[] = [
  { name: "code", label: "Code", required: true, placeholder: "BD-IY-2026-27", description: "একই Code দিলে সেটির পরের ভার্সন তৈরি হয়।" },
  { name: "name", label: "Name", required: true },
  { name: "jurisdiction", label: "Jurisdiction", required: true, placeholder: "BD" },
  { name: "sourceUrl", label: "Source URL", required: true, placeholder: "https://..." },
  { name: "effectiveFrom", label: "Effective from", kind: "date", required: true },
  { name: "effectiveTo", label: "Effective to", kind: "date" },
  { name: "sourcePublishedAt", label: "Source published", kind: "date" },
]

const amount = (name: string, label: string, more: Partial<HrFormField> = {}): HrFormField => ({ name, label, kind: "number", min: 0, step: 0.01, ...more })

const TAX_FIELDS: HrFormField[] = [
  { name: "yearStartMonth", label: "Tax year starts in", kind: "select", required: true, options: MONTHS, description: "বাংলাদেশে আয়বর্ষ জুলাই থেকে জুন।" },
  amount("annualTaxFreeThreshold", "Tax-free limit (a year)", { required: true, description: "সাধারণ করমুক্ত সীমা।" }),
  amount("womenAndSeniors", "Women and 65+", { description: "কর্মীর Gender আর Date of birth থেকে ধরা হয়। খালি = সাধারণ সীমা।" }),
  amount("disabledOrThirdGender", "Disabled and third gender", { description: "কর্মীর Tax status থেকে ধরা হয়।" }),
  amount("warWounded", "War-wounded", { description: "কর্মীর Tax status থেকে ধরা হয়।" }),
  amount("guardianOfDisabledExtra", "Extra for a disabled person's guardian", { description: "সীমার সঙ্গে এই টাকা যোগ হয়।" }),
  amount("exemptionOneIn", "Exempt part of the salary: 1 in", { min: 1, placeholder: "3", description: "3 মানে বছরের বেতনের তিন ভাগের এক ভাগ করমুক্ত। খালি = ছাড় নেই।" }),
  amount("exemptionCap", "Exempt at most (a year)", { description: "ছাড়ের সর্বোচ্চ টাকা। খালি = সীমা নেই।" }),
  amount("minimumTax", "Minimum tax (a year)", { description: "কর এলে বছরে অন্তত এত। খালি = নেই।" }),
  { name: "monthlyRounding", label: "Round each deduction to", kind: "select", options: ROUNDING },
]

const FUND_FIELDS: HrFormField[] = [
  { name: "basis", label: "Worked out from (component code)", required: true, placeholder: "BASIC", description: "বেতন কাঠামোর যে উপাদানের ওপর হার বসবে, সাধারণত BASIC।" },
  amount("minServiceMonths", "Service needed (months)", { step: 1, description: "চাকরির এত মাস পূর্ণ হলে কাটা শুরু। 0 = শুরু থেকেই।" }),
  amount("employeePercent", "Employee's rate (%)", { required: true, max: 100 }),
  amount("employerPercent", "Employer's rate (%)", { required: true, max: 100 }),
]

const TAX_SWITCH: HrFormField = {
  name: "taxOn", label: "Income tax", kind: "switch", className: WIDE,
  description: "Taxable টিক দেওয়া উপাদানের সারা বছরের হিসাব থেকে প্রতি মাসের কর। কাঠামোতে TAX_DEDUCTION ফর্মুলার একটি Deduction লাগবে।",
}
const FUND_SWITCH: HrFormField = {
  name: "fundOn", label: "Provident fund", kind: "switch", className: WIDE,
  description: "শুধু Employee Setup-এ Provident fund eligible চালু কর্মীদের। কাঠামোতে PF_EMPLOYEE আর PF_EMPLOYER ফর্মুলার উপাদান লাগবে।",
}

function BracketsGrid({ rows, disabled, readOnly, onChange }: { rows: BracketRow[]; disabled: boolean; readOnly: boolean; onChange: (rows: BracketRow[]) => void }) {
  const set = (key: string, patch: Partial<BracketRow>) => onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  return (
    <div className={`min-w-0 space-y-1 ${WIDE}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={HR_FIELD_LABEL_CLASS}>Tax brackets *</p>
        {readOnly ? null : (
          <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={disabled} onClick={() => onChange([...rows.slice(0, -1), newBracket(), rows[rows.length - 1]])}>
            <Plus className="size-3" />
            Add bracket
          </Button>
        )}
      </div>
      <p className={HINT}>করমুক্ত সীমার পরের আয় ওপর থেকে নিচে ধাপে ধাপে ভাগ হয়; শেষ সারিতে বাকি সব আয়।</p>
      <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
        <AppGridTable gridId={GRID} columns={COLUMNS}>
          <thead>
            <tr>
              <AppGridTh column="sl" className={TH}>SL</AppGridTh>
              <AppGridTh column="amount" className={TH}>Income in this bracket</AppGridTh>
              <AppGridTh column="percent" className={TH}>Rate (%)</AppGridTh>
              <AppGridTh column="actions" className={TH}><span className="sr-only">Actions</span></AppGridTh>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const last = index === rows.length - 1
              return (
                <tr key={row.key}>
                  <td className={`${TD} px-2`}>{index + 1}</td>
                  <td className={TD}>
                    {last ? (
                      <span className="px-1 text-slate-500 dark:text-slate-400">The rest</span>
                    ) : readOnly ? (
                      <span className="px-1 tabular-nums">{Number(row.amount).toLocaleString("en-US")}</span>
                    ) : (
                      <Input type="number" inputMode="decimal" min={0} step="any" aria-label={`Bracket ${index + 1} income`} className="h-7 text-xs" value={row.amount} disabled={disabled} onChange={(event) => set(row.key, { amount: event.target.value })} {...appGridCell(GRID, index, 0)} />
                    )}
                  </td>
                  <td className={TD}>
                    {readOnly ? (
                      <span className="px-1 tabular-nums">{row.percent}</span>
                    ) : (
                      <Input type="number" inputMode="decimal" min={0} max={100} step="any" aria-label={`Bracket ${index + 1} rate`} className="h-7 text-xs" value={row.percent} disabled={disabled} onChange={(event) => set(row.key, { percent: event.target.value })} {...appGridCell(GRID, index, 1)} />
                    )}
                  </td>
                  <td className={`${TD} sticky right-0 z-10 border-l bg-white px-0.5 dark:bg-slate-950`}>
                    {last || readOnly ? null : (
                      <Button type="button" variant="ghost" size="icon" className="size-7 rounded-lg text-slate-500 hover:text-destructive" disabled={disabled} aria-label={`Remove bracket ${index + 1}`} onClick={() => onChange(rows.filter((item) => item.key !== row.key))}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </AppGridTable>
      </div>
    </div>
  )
}

/** Create a draft pack, or (`viewing`) show a saved one: a pack is never edited, a new version is a new pack. */
export function StatutoryRuleEntryForm({
  open,
  viewing,
  form,
  submitting,
  error,
  onOpenChange,
  onChange,
  onSubmit,
  onAddNew,
}: {
  open: boolean
  viewing: StatutoryRuleRecord | null
  form: StatutoryRuleForm
  submitting: boolean
  error: string
  onOpenChange: (open: boolean) => void
  onChange: (patch: (current: StatutoryRuleForm) => StatutoryRuleForm) => void
  onSubmit: () => void
  /** R32: Add New beside Close on a saved pack (a pack is never edited: a new version comes from the row menu). */
  onAddNew?: () => void
}) {
  const disabled = submitting || Boolean(viewing)
  const setValue: React.ComponentProps<typeof HrFormFields>["onChange"] = (name, value) =>
    onChange((current) => ({ ...current, values: { ...current.values, [name]: value } }))
  const unused = Object.keys(form.extra).filter((name) => name !== "legalReviewRequired")
  return (
    <HrFormDialog
      open={open}
      title={viewing ? `${viewing.code} · v${viewing.version}` : "Create statutory rule pack"}
      description={
        viewing
          ? `${viewing.reviewStatus === "APPROVED" ? "অনুমোদিত ও লক করা" : "খসড়া, অনুমোদনের অপেক্ষায়"}। নিয়ম-প্যাক বদলানো যায় না; বদলাতে তালিকার মেনু থেকে নতুন ভার্সন করুন।`
          : "কর আর প্রভিডেন্ট ফান্ডের হার লিখে খসড়া করুন। হিসাবরক্ষক যাচাই করার পর অন্য কেউ অনুমোদন করলে তবেই পেরোলে চলবে।"
      }
      values={form.values}
      view={viewing ? { onAddNew } : undefined}
      submitting={submitting}
      error={error}
      submitLabel="Save draft"
      contentClassName="sm:max-w-4xl"
      onOpenChange={onOpenChange}
      onChange={setValue}
      onSubmit={onSubmit}
      fields={PACK_FIELDS}
    >
      <HrFormFields fields={[TAX_SWITCH, ...(form.values.taxOn ? TAX_FIELDS : [])]} values={form.values} disabled={disabled} onChange={setValue} />
      {form.values.taxOn ? <BracketsGrid rows={form.brackets} disabled={disabled} readOnly={Boolean(viewing)} onChange={(brackets) => onChange((current) => ({ ...current, brackets }))} /> : null}
      <HrFormFields fields={[FUND_SWITCH, ...(form.values.fundOn ? FUND_FIELDS : [])]} values={form.values} disabled={disabled} onChange={setValue} />
      {unused.length ? <p className={`${HINT} ${WIDE}`}>প্যাকে আরও লেখা আছে ({unused.join(", ")}), তবে পেরোল এগুলো দিয়ে কিছু হিসাব করে না।</p> : null}
    </HrFormDialog>
  )
}
