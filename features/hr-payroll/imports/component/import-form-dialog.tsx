"use client"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { Badge } from "@/components/ui/badge"
import { HR_FIELD_LABEL_CLASS, HrFormDialog, type HrFormValue } from "../../shared/hr-form-dialog"
import { IMPORT_TYPES, importStatusVariant, importTypeLabel, type ImportFormValues, type ImportJobRow } from "../import.types"

const ERROR_COLUMNS: AppGridColumn[] = [
  { id: "row", width: 70 },
  { id: "message", width: 360 },
]
const TH = "border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold dark:border-white/10 dark:bg-white/5"
const TD = "border-b border-slate-200/70 px-2 py-1 align-top text-xs dark:border-white/10"

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "min-w-0 space-y-0.5 sm:col-span-2" : "min-w-0 space-y-0.5"}>
      <p className={HR_FIELD_LABEL_CLASS}>{label}</p>
      {children}
    </div>
  )
}

/** Upload a file, or (`job` given) look at a job with its row errors: a job is never edited (R32: the upload shows its job). */
export function ImportFormDialog({
  open,
  values,
  job,
  loading,
  submitting,
  error,
  onOpenChange,
  onChange,
  onSubmit,
}: {
  open: boolean
  values: ImportFormValues
  job: ImportJobRow | null
  loading: boolean
  submitting: boolean
  error: string
  onOpenChange: (open: boolean) => void
  onChange: (name: string, value: HrFormValue) => void
  onSubmit: () => void
}) {
  if (job) {
    const errors = job.errors ?? []
    return (
      <HrFormDialog
        open={open}
        title={job.fileName || "Import job"}
        description="ইমপোর্ট জবের অবস্থা, ফলাফল আর কোন সারিতে কী ভুল ছিল। চলমান জবের অবস্থা দেখতে তালিকা রিফ্রেশ করুন।"
        values={{}}
        readOnly
        submitting={loading}
        error={error}
        onOpenChange={onOpenChange}
        onChange={() => undefined}
        onSubmit={() => undefined}
      >
        <Field label="Import type">
          <p className="text-sm">{importTypeLabel(job.importType)}</p>
        </Field>
        <Field label="Status">
          <Badge variant={importStatusVariant(job.status)} className="rounded-full">{job.status}</Badge>
        </Field>
        <Field label="Rows">
          <p className="text-sm tabular-nums">{job.processedRows} of {job.totalRows} ({job.progress}%)</p>
        </Field>
        <Field label="Result">
          <p className="text-sm tabular-nums">{job.inserted} added · {job.updated} updated · {job.failed} failed</p>
        </Field>
        <Field label="Started">
          <p className="text-sm">{formatAuditDateTime(job.startedDate)}</p>
        </Field>
        <Field label="Completed">
          <p className="text-sm">{formatAuditDateTime(job.completedDate)}</p>
        </Field>
        {job.error ? (
          <Field label="Error" wide>
            <p className="text-sm break-words text-destructive">{job.error}</p>
          </Field>
        ) : null}
        <div className="min-w-0 space-y-1 sm:col-span-2">
          <p className={HR_FIELD_LABEL_CLASS}>Row errors</p>
          <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
            <AppGridTable gridId="hr-import-errors" columns={ERROR_COLUMNS} className="w-full">
              <thead>
                <tr>
                  <AppGridTh column="row" className={`${TH} text-right`}>Row</AppGridTh>
                  <AppGridTh column="message" className={TH}>Message</AppGridTh>
                </tr>
              </thead>
              <tbody>
                {errors.map((item, index) => (
                  <tr key={`${item.row}-${index}`}>
                    <td className={`${TD} text-right tabular-nums`}>{item.row}</td>
                    <td className={`${TD} break-words`}>{item.message}</td>
                  </tr>
                ))}
                {!errors.length ? (
                  <tr>
                    <td colSpan={2} className={`${TD} py-3 text-center text-slate-500`}>{loading ? "Loading…" : "No row errors."}</td>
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
      title="New HR import"
      description="একটি .xlsx (প্রথম শিট) বা .csv ফাইল দিন, সর্বোচ্চ ৫ MB আর ১০,০০০ সারি। প্রতিটি সারি স্ক্রিনের নিজের নিয়মে যাচাই হয়।"
      values={values}
      submitting={submitting}
      error={error}
      submitLabel="Queue import"
      onOpenChange={onOpenChange}
      onChange={onChange}
      onSubmit={onSubmit}
      fields={[
        { name: "type", label: "Import type", kind: "select", required: true, options: IMPORT_TYPES, className: "sm:col-span-2", description: values.type === "payroll-ytd" ? "taxYear = আয়বর্ষ শুরুর সাল: জুলাই ২০২৬ – জুন ২০২৭ হলে 2026। O2S-এ পেরোল শুরুর আগে ওই বছরে দেওয়া করযোগ্য আয় আর কাটা কর লিখুন।" : undefined },
        {
          name: "file",
          label: "File",
          kind: "file",
          required: true,
          accept: ".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv",
          className: "sm:col-span-2",
        },
      ]}
    />
  )
}
