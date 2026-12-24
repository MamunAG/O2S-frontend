"use client"

import type { ReactNode } from "react"

import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "./hr-form-dialog"
import type { HrMasterDataFormProps } from "./hr-master-data-page"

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
 * active flag, then the screen's own fields (`children`). Save keeps it open (R32).
 */
export function HrMasterDataDialog({
  form,
  label,
  description,
  codePlaceholder,
  namePlaceholder,
  wide,
  children,
}: {
  form: HrMasterDataFormProps
  label: string
  description: string
  codePlaceholder?: string
  namePlaceholder?: string
  wide?: boolean
  children: ReactNode
}) {
  const { values, mode, submitting, loading, onValuesChange } = form
  const busy = submitting || loading
  return (
    <HrFormDialog
      open={form.open}
      title={mode === "create" ? `New ${label}` : `Edit ${label}`}
      description={description}
      values={{}}
      submitting={busy}
      error={form.error}
      submitLabel={mode === "create" ? "Save" : "Save changes"}
      contentClassName={wide ? "sm:max-w-5xl" : undefined}
      onOpenChange={form.onOpenChange}
      onChange={() => undefined}
      onSubmit={form.onSubmit}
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
        <Input id="config-name" value={values.name} maxLength={255} placeholder={namePlaceholder} disabled={busy} onChange={(event) => onValuesChange({ ...values, name: event.target.value })} />
      </ConfigField>
      <ConfigField label="Name (Bangla)" htmlFor="config-name-bn">
        <Input id="config-name-bn" value={values.nameBn} maxLength={255} disabled={busy} onChange={(event) => onValuesChange({ ...values, nameBn: event.target.value })} />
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
