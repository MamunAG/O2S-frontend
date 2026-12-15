"use client"

import { HrFormDialog, type HrFormValue, type HrFormValues } from "../../shared/hr-form-dialog"
import type { StatutoryRuleRecord } from "../../operations/operations.types"

export type StatutoryRuleFormValues = HrFormValues & {
  code: string
  name: string
  jurisdiction: string
  effectiveFrom: string
  effectiveTo: string
  rules: string
  sourceUrl: string
  sourcePublishedAt: string
}

export const EMPTY_STATUTORY_RULE: StatutoryRuleFormValues = {
  code: "",
  name: "",
  jurisdiction: "BD",
  effectiveFrom: "",
  effectiveTo: "",
  rules: "{}",
  sourceUrl: "",
  sourcePublishedAt: "",
}

export function statutoryRuleValues(record: StatutoryRuleRecord): StatutoryRuleFormValues {
  return {
    code: record.code,
    name: record.name,
    jurisdiction: record.jurisdiction,
    effectiveFrom: record.effectiveFrom?.slice(0, 10) ?? "",
    effectiveTo: record.effectiveTo?.slice(0, 10) ?? "",
    rules: JSON.stringify(record.rules ?? {}, null, 2),
    sourceUrl: record.sourceUrl ?? "",
    sourcePublishedAt: record.sourcePublishedAt?.slice(0, 10) ?? "",
  }
}

/** Create a draft pack, or (`viewing`) show a saved one: a pack is never edited, a new version is a new pack. */
export function StatutoryRuleEntryForm({
  open,
  viewing,
  values,
  submitting,
  error,
  onOpenChange,
  onChange,
  onSubmit,
}: {
  open: boolean
  viewing: StatutoryRuleRecord | null
  values: StatutoryRuleFormValues
  submitting: boolean
  error: string
  onOpenChange: (open: boolean) => void
  onChange: (name: string, value: HrFormValue) => void
  onSubmit: () => void
}) {
  return (
    <HrFormDialog
      open={open}
      title={viewing ? `${viewing.code} · v${viewing.version}` : "Create statutory rule pack"}
      description={
        viewing
          ? `${viewing.reviewStatus === "APPROVED" ? "অনুমোদিত ও লক করা" : "খসড়া, অনুমোদনের অপেক্ষায়"}। নিয়ম-প্যাক বদলানো যায় না; নতুন সংস্করণের জন্য নতুন প্যাক তৈরি করুন।`
          : "আইনি যাচাইয়ের জন্য উৎসসহ একটি নতুন সংস্করণের নিয়ম-প্যাক খসড়া হিসেবে তৈরি করুন।"
      }
      values={viewing ? statutoryRuleValues(viewing) : values}
      readOnly={Boolean(viewing)}
      submitting={submitting}
      error={error}
      submitLabel="Save draft"
      onOpenChange={onOpenChange}
      onChange={onChange}
      onSubmit={onSubmit}
      fields={[
        { name: "code", label: "Code", required: true, placeholder: "BD-2026" },
        { name: "name", label: "Name", required: true },
        { name: "jurisdiction", label: "Jurisdiction", required: true, placeholder: "BD" },
        { name: "sourceUrl", label: "Source URL", required: true, placeholder: "https://..." },
        { name: "effectiveFrom", label: "Effective from", kind: "date", required: true },
        { name: "effectiveTo", label: "Effective to", kind: "date" },
        { name: "sourcePublishedAt", label: "Source published", kind: "date" },
        {
          name: "rules",
          label: "Rules (JSON)",
          kind: "textarea",
          required: true,
          className: "sm:col-span-2",
          description: "যাচাই করা নিয়মের কনফিগারেশন একটি JSON object হিসেবে লিখুন।",
        },
      ]}
    />
  )
}
