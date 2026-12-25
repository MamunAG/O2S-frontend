"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppListPageLink } from "@/components/app-list-page-link"
import { APP_RECORD_VIEW_DESCRIPTION } from "@/components/app-record-view-actions"
import { Textarea } from "@/components/ui/textarea"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { EMPLOYEE_LIST_PAGE, PAY_GROUP_LIST_PAGE } from "../../shared/hr-options"
import { payGroupPeriod, type PayGroupAssignmentMode, type PayGroupAssignmentRow, type PayGroupAssignmentValues } from "../pay-group-assignment.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const TITLES: Record<PayGroupAssignmentMode, { title: string; submit: string; description: string }> = {
  assign: {
    title: "Assign pay group",
    submit: "Save pay group",
    description: "কর্মী কোন তারিখ থেকে কোন পে গ্রুপে থাকবেন তা দিন। আগের পে গ্রুপ তার আগের দিন নিজে থেকেই শেষ হবে।",
  },
  edit: {
    title: "Edit pay group assignment",
    submit: "Save changes",
    description: "ভুল হলে ঠিক করুন। নতুন তারিখ থেকে পে গ্রুপ বদলাতে Edit নয়, Change pay group ব্যবহার করুন।",
  },
}

/** A first pay group, a change from a day, or a correction; after Save it stays open on the saved row, read only (R32's view). */
export function PayGroupAssignmentDialog({
  open,
  mode,
  current,
  values,
  submitting,
  error,
  loadEmployees,
  loadPayGroups,
  onOpenChange,
  onValuesChange,
  onSubmit,
  view,
}: {
  open: boolean
  mode: PayGroupAssignmentMode
  /** The row being edited (with `paidUntil`), or the one a change starts from. */
  current: PayGroupAssignmentRow | null
  values: PayGroupAssignmentValues
  submitting: boolean
  error: string
  loadEmployees: Loader
  loadPayGroups: Loader
  onOpenChange: (open: boolean) => void
  onValuesChange: (values: PayGroupAssignmentValues) => void
  onSubmit: () => void
  /** R32: the saved row, read only, with Add New and Edit beside Close. */
  view?: { onAddNew?: () => void; onEdit: () => void }
}) {
  const set = <K extends keyof PayGroupAssignmentValues>(name: K, value: PayGroupAssignmentValues[K]) => onValuesChange({ ...values, [name]: value })
  const paidUntil = mode === "edit" ? (current?.paidUntil ?? "").slice(0, 10) : ""
  const sinceJoining = mode === "edit" && Boolean(current) && !current?.effectiveFrom
  const locked = submitting || Boolean(paidUntil)
  return (
    <HrFormDialog
      open={open}
      title={view ? "Pay group assignment" : TITLES[mode].title}
      description={view ? APP_RECORD_VIEW_DESCRIPTION : TITLES[mode].description}
      view={view}
      values={{}}
      submitting={submitting}
      error={error}
      submitLabel={TITLES[mode].submit}
      onOpenChange={onOpenChange}
      onChange={() => undefined}
      onSubmit={onSubmit}
    >
      {current ? (
        <div className="min-w-0 rounded-xl border bg-slate-50/70 px-3 py-2 text-xs sm:col-span-2 dark:bg-white/[0.03]">
          <p>
            <span className="text-slate-500 dark:text-slate-400">{mode === "edit" ? "Saved:" : "Changing from:"}</span>{" "}
            <span className="font-medium">{current.payGroupName || "No pay group"}</span> · {payGroupPeriod(current.effectiveFrom, current.effectiveTo)}
          </p>
          {paidUntil ? (
            <p className="mt-0.5 text-slate-500 dark:text-slate-400">
              {paidUntil} পর্যন্ত পে-রোল হয়ে গেছে, তাই শুধু Remarks বদলানো যাবে। নতুন পে গ্রুপ তার পরের দিন থেকে দিন।
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="min-w-0 space-y-0.5 sm:col-span-2">
        <div className="flex items-center gap-1">
          <label className={HR_FIELD_LABEL_CLASS}>Employee *</label>
          <AppListPageLink href={EMPLOYEE_LIST_PAGE.href} label={EMPLOYEE_LIST_PAGE.label} />
        </div>
        <AppCombobox
          value={values.employee}
          onValueChange={(employee) => set("employee", employee)}
          loadItems={loadEmployees}
          placeholder="Pick employee"
          disabled={submitting || Boolean(current)}
          inputClassName="h-7"
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-1">
          <label className={HR_FIELD_LABEL_CLASS}>Pay group *</label>
          <AppListPageLink href={PAY_GROUP_LIST_PAGE.href} label={PAY_GROUP_LIST_PAGE.label} />
        </div>
        <AppCombobox value={values.payGroup} onValueChange={(payGroup) => set("payGroup", payGroup)} loadItems={loadPayGroups} placeholder="Pick pay group" disabled={locked} inputClassName="h-7" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label className={HR_FIELD_LABEL_CLASS}>Effective from{sinceJoining ? "" : " *"}</label>
        <AppDatePicker
          value={values.effectiveFrom}
          onValueChange={(value) => set("effectiveFrom", value)}
          required={!sinceJoining}
          placeholder={sinceJoining ? "Since joining" : undefined}
          disabled={locked}
          className="h-7 w-full"
        />
        <p className="text-[11px] text-slate-500 dark:text-slate-400">পে-রোল হয় পিরিয়ডের শেষ দিনের পে গ্রুপ ধরে, তাই মাসের প্রথম দিন থেকে দেওয়া ভালো।</p>
      </div>
      <div className="min-w-0 space-y-0.5 sm:col-span-2">
        <label htmlFor="pay-group-remarks" className={HR_FIELD_LABEL_CLASS}>Remarks</label>
        <Textarea id="pay-group-remarks" rows={2} maxLength={500} value={values.remarks} disabled={submitting} onChange={(event) => set("remarks", event.target.value)} />
      </div>
    </HrFormDialog>
  )
}
