"use client"

import { useRef, useState } from "react"
import { CheckCircle2, FileText, Loader2, Paperclip, X } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"

import type { LeavePreview, LeaveRequestRecord } from "../../operations/operations.types"
import {
  HR_CANCEL_BUTTON_CLASS,
  HR_DIALOG_BUTTONS_CLASS,
  HR_DIALOG_ERROR_CLASS,
  HR_DIALOG_FOOTER_CLASS,
  HR_DIALOG_FORM_CLASS,
  HR_DIALOG_HEADER_CLASS,
  HR_FIELD_LABEL_CLASS,
  HR_SAVE_BUTTON_CLASS,
  HR_SCROLL_AREA_CLASS,
  HR_SCROLL_VIEWPORT_CLASS,
} from "../../shared/hr-form-dialog"
import { EMPLOYEE_LIST_PAGE } from "../../shared/hr-options"
import type { HrOption } from "../../shared/hr.types"
import { isPartialDay, quantity, type LeaveFormValues } from "../leave.types"
import { LeaveDetailsBody } from "./leave-details-dialog"

const FIELD_CLASS = "min-w-0 space-y-0.5"

export function LeaveFormDialog({
  open,
  values,
  isAdmin,
  editing,
  leaveTypes,
  durationOptions,
  preview,
  previewing,
  previewError,
  saved,
  submitting,
  error,
  loadEmployees,
  onUploadFile,
  onOpenChange,
  onChange,
  onSubmit,
  onApplyAgain,
  onDownload,
}: {
  open: boolean
  values: LeaveFormValues
  /** An admin applies for any employee; anyone else for the employee linked to their login. */
  isAdmin: boolean
  /** The returned application being corrected; null = a new one. */
  editing: LeaveRequestRecord | null
  leaveTypes: HrOption[]
  durationOptions: HrOption[]
  preview: LeavePreview | null
  previewing: boolean
  previewError: string
  /** The submitted application (R32: the dialog shows it instead of closing). */
  saved: LeaveRequestRecord | null
  submitting: boolean
  error: string
  loadEmployees: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onUploadFile: (file: File) => Promise<{ id: string; name: string }>
  onOpenChange: (open: boolean) => void
  onChange: <K extends keyof LeaveFormValues>(name: K, value: LeaveFormValues[K]) => void
  onSubmit: () => void
  onApplyAgain: () => void
  onDownload: (record: LeaveRequestRecord) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState("")
  const policy = preview?.policy ?? null
  const partial = isPartialDay(values.durationType)
  const returnComment = editing?.history?.filter((entry) => entry.decision === "RETURNED" && entry.comment).at(-1)
  const errors = [error, uploadError].filter(Boolean)

  async function pickFile(file: File | undefined) {
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (!file) return
    setUploading(true)
    setUploadError("")
    try {
      onChange("file", await onUploadFile(file))
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : "The file could not be uploaded.")
    } finally {
      setUploading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-3xl">
        <form
          className={HR_DIALOG_FORM_CLASS}
          onSubmit={(event) => {
            event.preventDefault()
            if (!saved) onSubmit()
          }}
        >
          <div className={HR_DIALOG_HEADER_CLASS}>
            <DialogHeader className="gap-0.5">
              <DialogTitle>
                {saved
                  ? `Leave application ${saved.applicationNumber ?? ""} submitted`
                  : editing
                    ? `Correct leave application ${editing.applicationNumber ?? ""}`
                    : "Apply for leave"}
              </DialogTitle>
              <DialogDescription>
                {saved
                  ? "আবেদন জমা হয়েছে; অনুমোদনকারীরা এখন সিদ্ধান্ত দেবেন।"
                  : editing
                    ? "ঠিক করে আবার জমা দিন; অনুমোদন প্রথম ধাপ থেকে শুরু হবে।"
                    : "তারিখ আর ছুটির ধরন বাছলে কত দিন কাটবে সার্ভার হিসাব করে দেখায়।"}
              </DialogDescription>
            </DialogHeader>
            {errors.map((message) => (
              <p key={message} className={HR_DIALOG_ERROR_CLASS}>
                {message}
              </p>
            ))}
          </div>
          <ScrollArea className={HR_SCROLL_AREA_CLASS} viewportClassName={HR_SCROLL_VIEWPORT_CLASS}>
            <div className="px-6 py-4">
              {saved ? (
                <div className="space-y-3">
                  <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                    <CheckCircle2 className="size-4 shrink-0" />
                    Application {saved.applicationNumber} is {saved.status.toLowerCase()}.
                  </p>
                  <LeaveDetailsBody record={saved} onDownload={onDownload} />
                </div>
              ) : (
                <div className="space-y-3">
                  {returnComment ? (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                      Returned{returnComment.actorName ? ` by ${returnComment.actorName}` : ""}: {returnComment.comment}
                    </p>
                  ) : null}
                  <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2">
                    <div className={FIELD_CLASS}>
                      <div className="flex items-center gap-1">
                        <label className={HR_FIELD_LABEL_CLASS}>Employee *</label>
                        {isAdmin && !editing ? <AppListPageLink href={EMPLOYEE_LIST_PAGE.href} label={EMPLOYEE_LIST_PAGE.label} /> : null}
                      </div>
                      {isAdmin && !editing ? (
                        <AppCombobox
                          value={values.employee}
                          onValueChange={(employee) => onChange("employee", employee)}
                          loadItems={loadEmployees}
                          placeholder="Select employee"
                          inputClassName="h-7 text-xs"
                        />
                      ) : (
                        <Input className="h-7 text-xs" value={values.employee?.label ?? "No employee profile is linked to your login"} readOnly />
                      )}
                    </div>
                    <div className={FIELD_CLASS}>
                      <div className="flex items-center gap-1">
                        <label className={HR_FIELD_LABEL_CLASS}>Leave type *</label>
                        <AppListPageLink href="/hr-payroll/leave/leave-type" label="leave type" />
                      </div>
                      <AppSelect
                        value={values.leaveTypeId}
                        onValueChange={(value) => onChange("leaveTypeId", value)}
                        options={leaveTypes}
                        placeholder="Select leave type"
                        triggerClassName="h-7 w-full"
                      />
                    </div>
                    <div className={FIELD_CLASS}>
                      <label className={HR_FIELD_LABEL_CLASS}>From date *</label>
                      <AppDatePicker value={values.startDate} max={partial ? undefined : values.endDate || undefined} onValueChange={(value) => onChange("startDate", value)} className="h-7 w-full" />
                    </div>
                    <div className={FIELD_CLASS}>
                      <label className={HR_FIELD_LABEL_CLASS}>To date *</label>
                      <AppDatePicker value={values.endDate} min={values.startDate || undefined} onValueChange={(value) => onChange("endDate", value)} disabled={partial} className="h-7 w-full" />
                    </div>
                    <div className={FIELD_CLASS}>
                      <label className={HR_FIELD_LABEL_CLASS}>Duration *</label>
                      <AppSelect value={values.durationType} onValueChange={(value) => onChange("durationType", value)} options={durationOptions} triggerClassName="h-7 w-full" />
                    </div>
                    {values.durationType === "HOURLY" ? (
                      <div className={FIELD_CLASS}>
                        <label className={HR_FIELD_LABEL_CLASS}>Hours *</label>
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="any"
                          className="h-7 text-xs"
                          value={values.hours}
                          onChange={(event) => onChange("hours", event.target.value)}
                          placeholder={preview?.hoursPerDay ? `Below ${quantity(preview.hoursPerDay)}` : "2"}
                        />
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">ওই দিনের শিফটের কাজের ঘণ্টার যতটুকু, ততটুকু ছুটি কাটবে।</p>
                      </div>
                    ) : null}
                    <div className={FIELD_CLASS}>
                      <label className={HR_FIELD_LABEL_CLASS}>Contact during leave</label>
                      <Input
                        className="h-7 text-xs"
                        value={values.contactDuringLeave}
                        maxLength={255}
                        onChange={(event) => onChange("contactDuringLeave", event.target.value)}
                        placeholder="Phone or email"
                      />
                    </div>
                    <div className={`${FIELD_CLASS} sm:col-span-2`}>
                      <label className={HR_FIELD_LABEL_CLASS}>Reason</label>
                      <Textarea
                        value={values.reason}
                        rows={3}
                        maxLength={1000}
                        onChange={(event) => onChange("reason", event.target.value)}
                        className="min-h-16 text-xs"
                      />
                    </div>
                    <div className={`${FIELD_CLASS} sm:col-span-2`}>
                      <label className={HR_FIELD_LABEL_CLASS}>Attachment</label>
                      <div className="flex flex-wrap items-center gap-2">
                        {values.file ? (
                          <span className="inline-flex min-w-0 items-center gap-1 rounded-md border px-2 py-1 text-xs">
                            <Paperclip className="size-3 shrink-0" />
                            <span className="truncate">{values.file.name}</span>
                            <Button type="button" variant="ghost" size="icon-sm" className="size-5" title="Remove the file" onClick={() => onChange("file", null)}>
                              <X className="size-3" />
                              <span className="sr-only">Remove</span>
                            </Button>
                          </span>
                        ) : null}
                        <input ref={fileInputRef} type="file" className="hidden" onChange={(event) => void pickFile(event.target.files?.[0])} />
                        <Button type="button" variant="outline" size="sm" className="h-7 rounded-md px-2 text-xs" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                          {uploading ? <Loader2 className="size-3 animate-spin" /> : <Paperclip className="size-3" />}
                          {values.file ? "Replace file" : "Attach file"}
                        </Button>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        ডাক্তারের সনদ বা অন্য কাগজ (ছুটির ধরনে লাগলে); সর্বোচ্চ ২০ MB।
                      </p>
                    </div>
                  </div>

                  {previewing ? (
                    <div className="flex items-center gap-2 rounded-xl border p-3 text-xs text-slate-500">
                      <Loader2 className="size-4 animate-spin" />
                      Calculating the leave charge…
                    </div>
                  ) : previewError ? (
                    <p className={HR_DIALOG_ERROR_CLASS}>{previewError}</p>
                  ) : preview ? (
                    <div className="space-y-2 rounded-xl border bg-slate-50/70 p-3 dark:bg-white/[0.03]">
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                        {(
                          [
                            ["Current balance", preview.currentBalance],
                            ["Calendar days", preview.calendarDays],
                            ["Weekly offs", preview.weeklyOffDays],
                            ["Holidays", preview.holidays],
                            ["Leave charged", preview.chargeableDays],
                            ["Remaining", preview.balanceAfterApproval],
                          ] as const
                        ).map(([label, value]) => (
                          <div key={label} className="min-w-0">
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
                            <p className="text-sm font-semibold">{quantity(value)}</p>
                          </div>
                        ))}
                      </div>
                      {policy ? (
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {Number(policy.maxConsecutiveDays) > 0 ? <span>At most {String(policy.maxConsecutiveDays)} days in a row</span> : null}
                          {Number(policy.noticePeriodDays) > 0 ? <span>{String(policy.noticePeriodDays)} days notice</span> : null}
                          <span>Half day {policy.halfDayAllowed === false ? "not " : ""}allowed</span>
                          <span>Negative balance {policy.allowNegativeBalance ? "allowed" : "not allowed"}</span>
                          {policy.attachmentRequired ? <span>Attachment required</span> : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </ScrollArea>
          <div className={HR_DIALOG_FOOTER_CLASS}>
            <DialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
              <Button type="button" variant="outline" className={HR_CANCEL_BUTTON_CLASS} disabled={submitting} onClick={() => onOpenChange(false)}>
                {saved ? "Close" : "Cancel"}
              </Button>
              {saved ? (
                // R32's view: Add New beside Close; no Edit, the application is with its approvers now
                <AppRecordViewActions onAddNew={onApplyAgain} addNewClassName={HR_SAVE_BUTTON_CLASS} />
              ) : (
                <Button type="submit" className={HR_SAVE_BUTTON_CLASS} disabled={submitting || uploading || previewing || !preview}>
                  {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                  {editing ? "Resubmit" : "Submit"}
                </Button>
              )}
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
