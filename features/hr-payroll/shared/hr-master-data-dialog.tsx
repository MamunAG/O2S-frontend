"use client"

import type { ReactNode } from "react"
import { Loader2 } from "lucide-react"

import { APP_RECORD_VIEW_DESCRIPTION } from "@/components/app-record-view-actions"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "./hr-form-dialog"
import type { HrMasterDataFormProps } from "./hr-master-data-page"
import { useBanglaName } from "./use-bangla-name"

/** A labelled field (R25: block label right on its input). */
export function ConfigField({ label, htmlFor, wide, children }: { label: ReactNode; htmlFor?: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? "min-w-0 space-y-0.5 sm:col-span-2" : "min-w-0 space-y-0.5"}>
      <label htmlFor={htmlFor} className={HR_FIELD_LABEL_CLASS}>{label}</label>
      {children}
    </div>
  )
}

/** A compact switch row with a one-line hint. */
export function ConfigToggle({ label, hint, checked, disabled, onChange }: { label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200/70 px-3 py-1.5 dark:border-white/10">
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {hint ? <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{hint}</span> : null}
      </span>
      <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </label>
  )
}

/**
 * The shared entry / edit dialog of an HR master-data record: code (fixed once saved), name, Bangla name and the
 * active flag, then the screen's own fields (`children`). Save keeps it open on the saved record, read only, with Add
 * New and Edit (R32).
 */
export function HrMasterDataDialog({
  form,
  label,
  description,
  codePlaceholder,
  namePlaceholder,
  wide,
  translateNameBn,
  children,
}: {
  form: HrMasterDataFormProps
  label: string
  description: string
  codePlaceholder?: string
  namePlaceholder?: string
  wide?: boolean
  /** Fills Name (Bangla) from the name (`useBanglaName`); left out = typed by hand. */
  translateNameBn?: ApiContext
  children: ReactNode
}) {
  const { values, mode, submitting, loading, onValuesChange } = form
  const bangla = useBanglaName(form, translateNameBn)
  const busy = submitting || loading || bangla.waiting
  const viewing = mode === "view"
  return (
    <HrFormDialog
      open={form.open}
      title={mode === "create" ? `New ${label}` : mode === "edit" ? `Edit ${label}` : values.name || label}
      description={viewing ? APP_RECORD_VIEW_DESCRIPTION : description}
      values={{}}
      submitting={busy}
      error={form.error}
      submitLabel={mode === "create" ? "Save" : "Save changes"}
      contentClassName={wide ? "sm:max-w-5xl" : undefined}
      onOpenChange={bangla.close}
      onChange={() => undefined}
      onSubmit={bangla.submit}
      view={viewing ? { onAddNew: form.onAddNew, onEdit: form.onEdit } : undefined}
    >
      <ConfigField label="Code *" htmlFor="config-code">
        <Input
          id="config-code"
          value={values.code}
          maxLength={80}
          placeholder={codePlaceholder}
          disabled={mode === "edit" || busy}
          onChange={(event) => onValuesChange({ ...values, code: event.target.value.toUpperCase() })}
        />
      </ConfigField>
      <ConfigField label="Name *" htmlFor="config-name">
        <Input id="config-name" value={values.name} maxLength={255} placeholder={namePlaceholder} disabled={busy} onChange={(event) => bangla.changeName(event.target.value)} />
      </ConfigField>
      <ConfigField label="Name (Bangla)" htmlFor="config-name-bn">
        <Input id="config-name-bn" value={values.nameBn} maxLength={255} disabled={busy} onChange={(event) => bangla.changeNameBn(event.target.value)} onBlur={bangla.leaveNameBn} />
        {translateNameBn ? (
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground" aria-live="polite">
            {bangla.status === "pending" ? <Loader2 className="size-3 animate-spin" /> : null}
            {bangla.status === "pending"
              ? "বাংলা করা হচ্ছে…"
              : bangla.status === "failed"
                ? "বাংলা অনুবাদ পাওয়া যায়নি; নামটি নিজে লিখুন বা মিলিয়ে নিন।"
                : "Name থেকে নিজে আসে; ভুল হলে ঠিক করে নিন।"}
          </p>
        ) : null}
      </ConfigField>
      <div className="flex min-w-0 items-end">
        <div className="w-full">
          <ConfigToggle label="Active" checked={values.isActive} disabled={busy} onChange={(isActive) => onValuesChange({ ...values, isActive })} />
        </div>
      </div>
      {children}
    </HrFormDialog>
  )
}
