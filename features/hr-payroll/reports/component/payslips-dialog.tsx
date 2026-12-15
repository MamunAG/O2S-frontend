"use client"

import { CheckCircle2 } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"

import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { LANGUAGES, type PayslipValues } from "../reports.types"

/** Every payslip of a locked payroll run in one file. After the download it shows what was saved (R32). */
export function PayslipsDialog({
  open,
  values,
  submitting,
  error,
  savedName,
  loadRuns,
  onValuesChange,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  values: PayslipValues
  submitting: boolean
  error: string
  /** The file just downloaded: the dialog then shows it, read only. */
  savedName: string
  loadRuns: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onValuesChange: (patch: Partial<PayslipValues>) => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const busy = submitting || Boolean(savedName)
  return (
    <HrFormDialog
      open={open}
      title="Bulk payslips"
      description="লক করা পে-রোলের সব কর্মীর পে-স্লিপ একটি ফাইলে নামান (বাংলা শুধু Excel-এ)।"
      values={{}}
      submitting={submitting}
      error={error}
      submitLabel="Download"
      readOnly={Boolean(savedName)}
      onOpenChange={onOpenChange}
      onChange={() => undefined}
      onSubmit={onSubmit}
    >
      {savedName ? (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 sm:col-span-2 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
          <CheckCircle2 className="size-4 shrink-0" />
          Downloaded {savedName}.
        </p>
      ) : null}
      <div className="min-w-0 space-y-0.5 sm:col-span-2">
        <div className="flex items-center gap-1">
          <span className={HR_FIELD_LABEL_CLASS}>
            Locked payroll run<span className="text-destructive"> *</span>
          </span>
          <AppListPageLink href="/hr-payroll/payroll-runs" label="payroll run" />
        </div>
        <AppCombobox
          value={values.run}
          onValueChange={(run) => onValuesChange({ run })}
          loadItems={loadRuns}
          placeholder="Select a locked run"
          disabled={busy}
          inputClassName="h-8 text-sm"
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <span className={HR_FIELD_LABEL_CLASS}>Format</span>
        <AppSelect
          value={values.format}
          onValueChange={(format) => onValuesChange({ format, language: format === "pdf" ? "en" : values.language })}
          options={[
            { value: "pdf", label: "PDF" },
            { value: "xlsx", label: "Excel" },
          ]}
          disabled={busy}
          triggerClassName="h-8 text-sm"
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <span className={HR_FIELD_LABEL_CLASS}>Language</span>
        <AppSelect
          value={values.language}
          onValueChange={(language) => onValuesChange({ language })}
          options={LANGUAGES.map((option) => ({ ...option, disabled: option.value === "bn" && values.format === "pdf" }))}
          disabled={busy}
          triggerClassName="h-8 text-sm"
        />
      </div>
    </HrFormDialog>
  )
}
