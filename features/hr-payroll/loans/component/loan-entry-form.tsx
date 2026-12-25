"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { EMPLOYEE_LIST_PAGE } from "../../shared/hr-options"
import { loanEmployee, money, type LoanFormValues, type LoanRow } from "../loan.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const SCHEDULE_COLUMNS: AppGridColumn[] = [
  { id: "due", width: 110 },
  { id: "amount", width: 110 },
  { id: "paid", width: 110 },
  { id: "paidOn", width: 110 },
]
const TH = "border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold dark:border-white/10 dark:bg-white/5"
const TD = "border-b border-slate-200/70 px-2 py-1 text-xs dark:border-white/10"

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "min-w-0 space-y-0.5 sm:col-span-2" : "min-w-0 space-y-0.5"}>
      <p className={HR_FIELD_LABEL_CLASS}>{label}</p>
      {children}
    </div>
  )
}

/** Create a loan, or (`loan` given) view a saved one with its installment schedule: a loan is never edited. */
export function LoanEntryForm({
  open,
  values,
  loan,
  loading,
  submitting,
  error,
  loadEmployees,
  onOpenChange,
  onChange,
  onSubmit,
  onAddNew,
}: {
  open: boolean
  values: LoanFormValues
  loan: LoanRow | null
  loading: boolean
  submitting: boolean
  error: string
  loadEmployees: Loader
  onOpenChange: (open: boolean) => void
  onChange: <K extends keyof LoanFormValues>(name: K, value: LoanFormValues[K]) => void
  onSubmit: () => void
  /** R32: Add New beside Close on a loan (a loan is never edited, so there is no Edit). */
  onAddNew?: () => void
}) {
  const busy = submitting || loading
  if (loan) {
    return (
      <HrFormDialog
        open={open}
        title={`Loan ${loan.loanNumber}`}
        description="ঋণের বিবরণ আর কিস্তির তালিকা। ঋণ বদলানো যায় না; অবস্থা বদলাতে তালিকার সারির মেনু ব্যবহার করুন।"
        values={{}}
        view={{ onAddNew }}
        submitting={loading}
        error={error}
        onOpenChange={onOpenChange}
        onChange={() => undefined}
        onSubmit={() => undefined}
      >
        <Field label="Employee" wide>
          <p className="text-sm">{loanEmployee(loan)}</p>
        </Field>
        <Field label="Status">
          <Badge variant="outline" className="rounded-full">{loan.status}</Badge>
        </Field>
        <Field label="Start date">
          <p className="text-sm">{loan.startDate?.slice(0, 10) ?? "-"}</p>
        </Field>
        <Field label="Principal">
          <p className="text-sm tabular-nums">{money(loan.principal)}</p>
        </Field>
        <Field label="Installment">
          <p className="text-sm tabular-nums">{money(loan.installmentAmount)}</p>
        </Field>
        <Field label="Outstanding">
          <p className="text-sm font-semibold tabular-nums">{money(loan.outstandingAmount)}</p>
        </Field>
        <Field label="Remarks">
          <p className="text-sm break-words">{loan.remarks || "-"}</p>
        </Field>
        <div className="min-w-0 space-y-1 sm:col-span-2">
          <p className={HR_FIELD_LABEL_CLASS}>Installments</p>
          <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
            <AppGridTable gridId="hr-loan-installments" columns={SCHEDULE_COLUMNS} className="w-full">
              <thead>
                <tr>
                  <AppGridTh column="due" className={TH}>Due</AppGridTh>
                  <AppGridTh column="amount" className={`${TH} text-right`}>Amount</AppGridTh>
                  <AppGridTh column="paid" className={`${TH} text-right`}>Paid</AppGridTh>
                  <AppGridTh column="paidOn" className={TH}>Paid on</AppGridTh>
                </tr>
              </thead>
              <tbody>
                {(loan.installments ?? []).map((item) => (
                  <tr key={item.id}>
                    <td className={TD}>{item.dueDate?.slice(0, 10)}</td>
                    <td className={`${TD} text-right tabular-nums`}>{money(item.amount)}</td>
                    <td className={`${TD} text-right tabular-nums`}>{money(item.paidAmount)}</td>
                    <td className={TD}>{item.paidDate?.slice(0, 10) ?? "-"}</td>
                  </tr>
                ))}
                {!(loan.installments ?? []).length ? (
                  <tr>
                    <td colSpan={4} className={`${TD} py-3 text-center text-slate-500`}>No installments.</td>
                  </tr>
                ) : null}
              </tbody>
            </AppGridTable>
          </div>
        </div>
      </HrFormDialog>
    )
  }
  return (
    <HrFormDialog
      open={open}
      title="Create employee loan"
      description="মূল অঙ্ক, মাসিক কিস্তি আর বেতন থেকে কাটা শুরুর তারিখ দিন। সেভের পর কিস্তির তালিকা দেখা যাবে।"
      values={{}}
      submitting={busy}
      error={error}
      submitLabel="Save loan"
      onOpenChange={onOpenChange}
      onChange={() => undefined}
      onSubmit={onSubmit}
    >
      <div className="min-w-0 space-y-0.5 sm:col-span-2">
        <div className="flex items-center gap-1">
          <label className={HR_FIELD_LABEL_CLASS}>Employee *</label>
          <AppListPageLink href={EMPLOYEE_LIST_PAGE.href} label={EMPLOYEE_LIST_PAGE.label} />
        </div>
        <AppCombobox
          value={values.employee}
          onValueChange={(employee) => onChange("employee", employee)}
          loadItems={loadEmployees}
          placeholder="Pick employee"
          disabled={busy}
          inputClassName="h-7"
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor="loan-number" className={HR_FIELD_LABEL_CLASS}>Loan number *</label>
        <Input id="loan-number" value={values.loanNumber} disabled={busy} onChange={(event) => onChange("loanNumber", event.target.value)} />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label className={HR_FIELD_LABEL_CLASS}>Start date *</label>
        <AppDatePicker value={values.startDate} onValueChange={(startDate) => onChange("startDate", startDate)} required disabled={busy} className="h-7 w-full" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor="loan-principal" className={HR_FIELD_LABEL_CLASS}>Principal *</label>
        <Input id="loan-principal" type="number" inputMode="decimal" min={0} step="0.01" value={values.principal} disabled={busy} onChange={(event) => onChange("principal", event.target.value)} />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor="loan-installment" className={HR_FIELD_LABEL_CLASS}>Installment amount *</label>
        <Input id="loan-installment" type="number" inputMode="decimal" min={0} step="0.01" value={values.installmentAmount} disabled={busy} onChange={(event) => onChange("installmentAmount", event.target.value)} />
      </div>
      <div className="min-w-0 space-y-0.5 sm:col-span-2">
        <label htmlFor="loan-remarks" className={HR_FIELD_LABEL_CLASS}>Remarks</label>
        <Textarea id="loan-remarks" rows={3} value={values.remarks} disabled={busy} onChange={(event) => onChange("remarks", event.target.value)} />
      </div>
    </HrFormDialog>
  )
}
