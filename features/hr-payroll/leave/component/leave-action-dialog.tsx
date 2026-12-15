"use client"

import { HrFormDialog, type HrFormValues } from "../../shared/hr-form-dialog"

export type LeaveActionValues = HrFormValues & {
  decision: string
  comment: string
}
export function LeaveActionDialog({
  open,
  mode,
  values,
  submitting,
  error,
  onOpenChange,
  onChange,
  onSubmit,
}: {
  open: boolean
  mode: "decision" | "cancel"
  values: LeaveActionValues
  submitting: boolean
  error: string
  onOpenChange: (open: boolean) => void
  onChange: (name: string, value: LeaveActionValues[string]) => void
  onSubmit: () => void
}) {
  return (
    <HrFormDialog
      open={open}
      title={
        mode === "decision" ? "Record leave decision" : "Cancel leave request"
      }
      description={
        mode === "decision"
          ? "অনুমোদন, বাতিল বা সংশোধনের জন্য ফেরত দিন; বাতিল বা ফেরতে কারণ লিখতে হবে।"
          : "অপেক্ষমাণ আবেদন বাতিল হবে; অনুমোদিত ছুটির বাতিল আবার অনুমোদনে যায়।"
      }
      values={values}
      submitting={submitting}
      error={error}
      submitLabel={mode === "decision" ? "Save" : "Confirm"}
      onOpenChange={onOpenChange}
      onChange={onChange}
      onSubmit={onSubmit}
      fields={[
        ...(mode === "decision"
          ? [
              {
                name: "decision",
                label: "Decision",
                kind: "select" as const,
                required: true,
                options: [
                  { value: "APPROVED", label: "Approve" },
                  { value: "REJECTED", label: "Reject" },
                  { value: "RETURNED", label: "Return for changes" },
                ],
                className: "sm:col-span-2",
              },
            ]
          : []),
        {
          name: "comment",
          label: "Comment",
          kind: "textarea",
          placeholder: mode === "cancel" || values.decision === "APPROVED" ? "Optional comment" : "Required reason",
          className: "sm:col-span-2",
        },
      ]}
    />
  )
}
