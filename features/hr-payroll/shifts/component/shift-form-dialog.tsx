"use client"

import { HrFormDialog, type HrFormValue } from "../../shared/hr-form-dialog"
import type { ShiftFormValues } from "../shift.types"

export function ShiftFormDialog({
  open,
  mode,
  values,
  loading,
  submitting,
  error,
  onOpenChange,
  onChange,
  onSubmit,
}: {
  open: boolean
  mode: "create" | "edit"
  values: ShiftFormValues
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
      title={mode === "create" ? "Create shift" : "Edit shift"}
      description="কাজের সময়, বিরতি, দেরিতে আসা / আগে যাওয়ার ছাড় আর ওভারটাইমের নিয়ম ঠিক করুন।"
      values={values}
      submitting={submitting || loading}
      error={error}
      submitLabel={mode === "create" ? "Save shift" : "Save changes"}
      onOpenChange={onOpenChange}
      onChange={(name: string, value: HrFormValue) =>
        onChange(name as keyof ShiftFormValues, (typeof value === "number" ? String(value) : value) as never)
      }
      onSubmit={onSubmit}
      fields={[
        { name: "code", label: "Code", required: true, placeholder: "DAY" },
        { name: "name", label: "Shift name", required: true, placeholder: "Day shift" },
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
