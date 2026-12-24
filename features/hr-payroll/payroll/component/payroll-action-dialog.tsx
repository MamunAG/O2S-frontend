"use client"

import { HrFormDialog, type HrFormValues } from "../../shared/hr-form-dialog"
import { ACTION_LABELS, PAID_STATUSES, REASON_ACTIONS, label, type PayrollAction } from "../payroll.types"

export type PayrollActionValues = HrFormValues & { comment: string; paidStatus: string }

const DESCRIPTIONS: Record<PayrollAction, string> = {
  calculate: "উপস্থিতি, ছুটি, ওভারটাইম, ঋণ আর কর ধরে প্রত্যেকের বেতন এখনই হিসাব হবে। জমা দেওয়ার আগে যতবার খুশি আবার হিসাব করা যায়; আগের হিসাব মুছে নতুনটা বসে।",
  "submit-review": "হিসাব করা রান পর্যালোচনায় যাবে; প্রস্তুতকারী নিজে অনুমোদন দিতে পারবেন না।",
  approve: "পর্যালোচিত রান অনুমোদন হবে; লক করেন অন্য কেউ।",
  reject: "রান আবার প্রস্তুত অবস্থায় ফিরবে; কারণ লিখে দিন।",
  cancel: "রান বাতিল হবে, আর ফেরানো যাবে না; কারণ লিখে দিন। এর কর্মীদের জন্য পরে নতুন রান করা যাবে।",
  lock: "লক করলে রান চূড়ান্ত হয়, ঋণের কিস্তি কাটা হয় আর পে-স্লিপ পাওয়া যায়।",
  reverse: "এই লক করা রানের বিপরীতে ঋণাত্মক অঙ্কের একটি REVERSAL রান তৈরি হবে।",
  paid: "লক করা রানের পরিশোধের অবস্থা লিখে রাখুন।",
}

export function PayrollActionDialog({
  open,
  action,
  values,
  submitting,
  error,
  onOpenChange,
  onChange,
  onSubmit,
}: {
  open: boolean
  action: PayrollAction
  values: PayrollActionValues
  submitting: boolean
  error: string
  onOpenChange: (open: boolean) => void
  onChange: (name: string, value: PayrollActionValues[string]) => void
  onSubmit: () => void
}) {
  return (
    <HrFormDialog
      open={open}
      title={action === "cancel" ? "Cancel payroll run" : `${ACTION_LABELS[action]} payroll`}
      description={DESCRIPTIONS[action]}
      values={values}
      submitting={submitting}
      error={error}
      submitLabel={action === "paid" ? "Save" : "Confirm"}
      onOpenChange={onOpenChange}
      onChange={onChange}
      onSubmit={onSubmit}
      fields={
        action === "paid"
          ? [
              {
                name: "paidStatus",
                label: "Paid status",
                kind: "select",
                required: true,
                options: PAID_STATUSES.map((value) => ({ value, label: label(value).toLowerCase() })),
                className: "sm:col-span-2",
              },
            ]
          : [{ name: "comment", label: REASON_ACTIONS.includes(action) ? "Reason" : "Comment", required: REASON_ACTIONS.includes(action), kind: "textarea", className: "sm:col-span-2" }]
      }
    />
  )
}
