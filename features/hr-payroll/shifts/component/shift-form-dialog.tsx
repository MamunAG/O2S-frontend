"use client"

import { APP_RECORD_VIEW_DESCRIPTION } from "@/components/app-record-view-actions"
import { HrFormDialog, type HrFormValue } from "../../shared/hr-form-dialog"
import { SETUP_COMPANY_HINT } from "../../shared/hr-setup-company"
import type { ShiftFormValues } from "../shift.types"

export function ShiftFormDialog({
  open,
  mode,
  values,
  companyOptions,
  loading,
  submitting,
  error,
  onOpenChange,
  onChange,
  onSubmit,
  onAddNew,
  onEdit,
}: {
  open: boolean
  /** "view": the saved record read only, with Add New and Edit (R32). */
  mode: "create" | "edit" | "view"
  onAddNew: () => void
  onEdit: () => void
  values: ShiftFormValues
  companyOptions: Array<{ value: string; label: string }>
  loading: boolean
  submitting: boolean
  error: string
  onOpenChange: (open: boolean) => void
  onChange: <K extends keyof ShiftFormValues>(name: K, value: ShiftFormValues[K]) => void
  onSubmit: () => void
}) {
  return (
    <HrFormDialog
      open={open}
      title={mode === "create" ? "Create shift" : mode === "edit" ? "Edit shift" : values.name ? String(values.name) : "Shift"}
      description={mode === "view" ? APP_RECORD_VIEW_DESCRIPTION : "কাজের সময়, বিরতি, দেরিতে আসা / আগে যাওয়ার ছাড় আর ওভারটাইমের নিয়ম ঠিক করুন।"}
      values={values}
      submitting={submitting || loading}
      error={error}
      submitLabel={mode === "create" ? "Save shift" : "Save changes"}
      onOpenChange={onOpenChange}
      onChange={(name: string, value: HrFormValue) =>
        onChange(name as keyof ShiftFormValues, (typeof value === "number" ? String(value) : value) as never)
      }
      onSubmit={onSubmit}
      view={mode === "view" ? { onAddNew, onEdit } : undefined}
      fields={[
        { name: "code", label: "Code", required: true, placeholder: "DAY" },
        { name: "name", label: "Shift name", required: true, placeholder: "Day shift" },
        { name: "companyId", label: "Company", kind: "select", options: companyOptions, description: SETUP_COMPANY_HINT, className: "sm:col-span-2" },
        { name: "startTime", label: "Start time", kind: "time", required: true },
        { name: "endTime", label: "End time", kind: "time", required: true },
        { name: "breakMinutes", label: "Break minutes", kind: "number", min: 0 },
        {
          name: "overtimeAfterMinutes",
          label: "Overtime after",
          kind: "number",
          min: 0,
          description: "এত মিনিট কাজের পর থেকে ওভারটাইম ধরা হয়।",
        },
        { name: "graceInMinutes", label: "Arrival grace", kind: "number", min: 0 },
        { name: "graceOutMinutes", label: "Departure grace", kind: "number", min: 0 },
        {
          name: "isOvernight",
          label: "Overnight shift",
          kind: "switch",
          description: "শিফট পরের দিন শেষ হয়।",
        },
        {
          name: "isFlexible",
          label: "Flexible hours",
          kind: "switch",
          description: "এই শিফটের মধ্যে কাজের সময় আগে-পরে হতে পারে।",
        },
        {
          name: "isActive",
          label: "Active",
          kind: "switch",
          description: "বন্ধ থাকলে নতুন রোস্টারে এই শিফট দেওয়া যায় না।",
        },
      ]}
    />
  )
}
