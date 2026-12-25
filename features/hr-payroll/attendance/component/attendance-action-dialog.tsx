"use client"

import type { ReactNode } from "react"
import { CheckCircle2, Copy } from "lucide-react"
import { toast } from "sonner"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { COMPANY_LIST_PAGE, EMPLOYEE_LIST_PAGE } from "../../shared/hr-options"
import {
  DAY_STATUSES,
  DIRECTIONS,
  correctionSummary,
  day,
  employeeOf,
  label,
  minutes,
  time,
  type AttendanceFormValues,
  type AttendanceMode,
  type AttendanceResult,
  type AttendanceTarget,
} from "../attendance.types"

const COPY: Record<AttendanceMode, { title: string; description: string; submit: string }> = {
  derive: {
    title: "Derive attendance",
    description:
      "বাছাই করা তারিখগুলোতে প্রত্যেক কর্মীর দিনের হাজিরা তৈরি হবে: পাঞ্চ, শিফট রোস্টার, অনুমোদিত ছুটি ও হলিডে দেখে উপস্থিত, অনুপস্থিত, লেট ও ওভারটাইম হিসাব হয়। একবারে সর্বোচ্চ ৩১ দিন, আজ পর্যন্ত। গত ৩ দিনের হিসাব প্রতি রাতে নিজে থেকেও হয়।",
    submit: "Derive",
  },
  punch: { title: "Manual punch", description: "একজন কর্মীর একটি পাঞ্চ হাতে লিখে যোগ করুন।", submit: "Save" },
  correction: {
    title: "Request correction",
    description: "চূড়ান্ত করা দিনের যে মান বদলাতে চান শুধু সেটি বদলান; অন্য কেউ অনুমোদন করবেন।",
    submit: "Save",
  },
  overtime: {
    title: "Request overtime",
    description: "কাজ করা দিনের (ছুটির দিন বা সাপ্তাহিক ছুটির দিনেও) ওভারটাইম অনুমোদনের জন্য পাঠান; অনুমোদিত ওভারটাইমই বেতনে যায়।",
    submit: "Save",
  },
  "overtime-range": {
    title: "Request worked-out overtime",
    description: "পাঞ্চ থেকে বের হওয়া সব ওভারটাইমের অনুরোধ একসাথে পাঠান; যে দিনের অনুরোধ আগে থেকেই আছে তা বাদ যায় (একবারে সর্বোচ্চ ৩১ দিন)।",
    submit: "Send requests",
  },
  "overtime-range-decision": {
    title: "Decide pending overtime",
    description: "এই তারিখগুলোর সব অপেক্ষমাণ ওভারটাইম একসাথে অনুমোদন বা বাতিল করুন; নিজের পাঠানো বা নিজের ওভারটাইম বাদ যায়।",
    submit: "Save",
  },
  "correction-decision": {
    title: "Decide correction",
    description: "সংশোধনের অনুরোধ অনুমোদন বা বাতিল করুন; অনুমোদন করলে দিনের মান বদলে যাবে।",
    submit: "Save",
  },
  "overtime-decision": {
    title: "Decide overtime",
    description: "ওভারটাইম অনুমোদন বা বাতিল করুন; অনুমোদিত মিনিট অনুরোধের চেয়ে বেশি হবে না।",
    submit: "Save",
  },
  "device-key": {
    title: "New device key",
    description: "হাজিরা ডিভাইস বা মিডলওয়্যারের জন্য একটি কী তৈরি করুন; কী-টি শুধু একবারই দেখানো হবে।",
    submit: "Create key",
  },
}

const DECISIONS = [
  { value: "APPROVED", label: "Approve" },
  { value: "REJECTED", label: "Reject" },
]

export function AttendanceActionDialog({
  open,
  mode,
  target,
  values,
  submitting,
  error,
  result,
  loadEmployees,
  loadCompanies,
  onValuesChange,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  mode: AttendanceMode
  target: AttendanceTarget
  values: AttendanceFormValues
  submitting: boolean
  error: string
  /** The answer of the save (R32): the dialog then shows it, read only. */
  result: AttendanceResult | null
  loadEmployees: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  loadCompanies: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onValuesChange: (patch: Partial<AttendanceFormValues>) => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const copy = COPY[mode]
  const busy = submitting || Boolean(result)
  const set = (patch: Partial<AttendanceFormValues>) => onValuesChange(patch)

  const employee = (required: boolean, fixed: boolean) => (
    <Field
      label="Employee"
      required={required}
      wide
      link={<AppListPageLink href={EMPLOYEE_LIST_PAGE.href} label={EMPLOYEE_LIST_PAGE.label} />}
    >
      <AppCombobox
        value={values.employee}
        onValueChange={(next) => set({ employee: next })}
        loadItems={loadEmployees}
        placeholder={required ? "Select an employee" : "All active employees"}
        showClear={!required}
        disabled={busy || fixed}
        inputClassName="h-7"
      />
    </Field>
  )

  let body: ReactNode = null
  switch (mode) {
    case "derive":
      body = (
        <>
          <Field label="Date from" required>
            <AppDatePicker value={values.dateFrom} max={values.dateTo || undefined} onValueChange={(dateFrom) => set({ dateFrom })} disabled={busy} required className="h-7 w-full" />
          </Field>
          <Field label="Date to" required>
            <AppDatePicker value={values.dateTo} min={values.dateFrom || undefined} onValueChange={(dateTo) => set({ dateTo })} disabled={busy} required className="h-7 w-full" />
          </Field>
          {employee(false, false)}
          <label className="flex items-center justify-between gap-3 rounded-xl border p-3 sm:col-span-2">
            <span className="min-w-0">
              <span className={HR_FIELD_LABEL_CLASS}>Finalize the days</span>
              <span className="block text-xs text-muted-foreground">
                চালু করলে এই দিনগুলোর হাজিরা লক হয়ে যাবে: আবার Derive করলেও আর বদলাবে না, শুধু অনুমোদিত সংশোধন বা
                ওভারটাইমের অনুরোধে বদলানো যাবে। বন্ধ রাখলে পাঞ্চ বা ছুটি বদলালে আবার Derive করে হিসাব ঠিক করা যায়। আগে
                থেকে লক করা দিনগুলো এবার বাদ থাকবে।
              </span>
            </span>
            <Switch checked={values.finalize} onCheckedChange={(finalize) => set({ finalize })} disabled={busy} />
          </label>
        </>
      )
      break
    case "punch":
      body = (
        <>
          {employee(true, false)}
          <Field label="Punch date" required>
            <AppDatePicker value={values.punchDate} onValueChange={(punchDate) => set({ punchDate })} disabled={busy} required className="h-7 w-full" />
          </Field>
          <Field label="Punch time" required hint="সংস্থার এইচআর টাইমজোনে পড়া হবে।">
            <Input type="time" value={values.punchTime} onChange={(event) => set({ punchTime: event.target.value })} disabled={busy} className="h-7" />
          </Field>
          <Field label="Direction">
            <AppSelect
              value={values.direction}
              onValueChange={(direction) => set({ direction })}
              options={DIRECTIONS.map((value) => ({ value, label: label(value) }))}
              disabled={busy}
              triggerClassName="h-7"
            />
          </Field>
          <Field label="Device identifier">
            <Input value={values.deviceIdentifier} onChange={(event) => set({ deviceIdentifier: event.target.value })} disabled={busy} className="h-7" />
          </Field>
          <Field label="External event ID" required wide hint="একই আইডি আবার পাঠালে পাঞ্চটি দুবার যোগ হয় না।">
            <Input value={values.externalEventId} onChange={(event) => set({ externalEventId: event.target.value })} disabled={busy} className="h-7" />
          </Field>
        </>
      )
      break
    case "correction":
      body = target?.kind === "day" ? (
        <>
          <Facts
            items={[
              ["Employee", employeeOf(target.record)],
              ["Work date", day(target.record.workDate)],
              ["Status now", label(target.record.status)],
              ["Worked now", minutes(target.record.workedMinutes)],
              ["Approved overtime now", minutes(target.record.approvedOvertimeMinutes)],
            ]}
          />
          <Field label="Status">
            <AppSelect
              value={values.status}
              onValueChange={(status) => set({ status })}
              options={DAY_STATUSES.map((value) => ({ value, label: label(value) }))}
              disabled={busy}
              triggerClassName="h-7"
            />
          </Field>
          <div className="hidden sm:block" />
          <DateTimeField label="First in" value={values.firstIn} disabled={busy} onChange={(firstIn) => set({ firstIn })} />
          <DateTimeField label="Last out" value={values.lastOut} disabled={busy} onChange={(lastOut) => set({ lastOut })} />
          <MinutesField label="Worked minutes" value={values.workedMinutes} disabled={busy} onChange={(workedMinutes) => set({ workedMinutes })} />
          <MinutesField label="Late minutes" value={values.lateMinutes} disabled={busy} onChange={(lateMinutes) => set({ lateMinutes })} />
          <MinutesField label="Early exit minutes" value={values.earlyExitMinutes} disabled={busy} onChange={(earlyExitMinutes) => set({ earlyExitMinutes })} />
          <MinutesField label="Overtime minutes" value={values.overtimeMinutes} disabled={busy} onChange={(overtimeMinutes) => set({ overtimeMinutes })} hint="সংশোধন অনুমোদিত হলে এটিই অনুমোদিত ওভারটাইম।" />
          {["PRESENT", "ABSENT", "MISSING_PUNCH"].includes(values.status) ? (
            <Field label="Part of the day on leave" hint="০.৫ মানে অর্ধেক দিন; পুরো দিনের জন্য স্ট্যাটাস Leave দিন।">
              <Input type="number" inputMode="decimal" min={0} max={0.99} step="any" value={values.leaveDays} onChange={(event) => set({ leaveDays: event.target.value })} disabled={busy} className="h-7" />
            </Field>
          ) : null}
          <Field label="Reason" required wide>
            <Textarea rows={3} value={values.reason} onChange={(event) => set({ reason: event.target.value })} disabled={busy} maxLength={1000} />
          </Field>
        </>
      ) : null
      break
    case "overtime":
      body = (
        <>
          {employee(true, target?.kind === "day")}
          <Field label="Work date" required>
            <AppDatePicker value={values.workDate} onValueChange={(workDate) => set({ workDate })} disabled={busy || target?.kind === "day"} required className="h-7 w-full" />
          </Field>
          <MinutesField label="Requested minutes" required value={values.requestedMinutes} disabled={busy} onChange={(requestedMinutes) => set({ requestedMinutes })} />
          <Field label="Reason" wide>
            <Textarea rows={3} value={values.reason} onChange={(event) => set({ reason: event.target.value })} disabled={busy} maxLength={1000} />
          </Field>
        </>
      )
      break
    case "overtime-range":
    case "overtime-range-decision":
      body = (
        <>
          <Field label="Date from" required>
            <AppDatePicker value={values.dateFrom} max={values.dateTo || undefined} onValueChange={(dateFrom) => set({ dateFrom })} disabled={busy} required className="h-7 w-full" />
          </Field>
          <Field label="Date to" required>
            <AppDatePicker value={values.dateTo} min={values.dateFrom || undefined} onValueChange={(dateTo) => set({ dateTo })} disabled={busy} required className="h-7 w-full" />
          </Field>
          {employee(false, false)}
          {mode === "overtime-range-decision" ? (
            <Field label="Decision" required wide>
              <AppSelect value={values.decision} onValueChange={(decision) => set({ decision })} options={DECISIONS} disabled={busy} triggerClassName="h-7" />
            </Field>
          ) : null}
          <Field label={mode === "overtime-range" ? "Reason" : "Comment"} wide>
            <Textarea
              rows={3}
              value={mode === "overtime-range" ? values.reason : values.comment}
              onChange={(event) => set(mode === "overtime-range" ? { reason: event.target.value } : { comment: event.target.value })}
              disabled={busy}
              maxLength={1000}
            />
          </Field>
        </>
      )
      break
    case "correction-decision":
    case "overtime-decision":
      body = (
        <>
          {target?.kind === "correction" ? (
            <Facts
              items={[
                ["Employee", target.record.employeeName || "-"],
                ["Work date", day(target.record.workDate)],
                ["Requested change", correctionSummary(target.record.requestedValues)],
                ["Reason", target.record.reason],
                ["Requested by", target.record.createdByName || "-"],
              ]}
            />
          ) : target?.kind === "overtime" ? (
            <Facts
              items={[
                ["Employee", employeeOf(target.record)],
                ["Work date", day(target.record.workDate)],
                ["Requested", minutes(target.record.requestedMinutes)],
                ["Reason", target.record.reason || "-"],
                ["Requested by", target.record.createdByName || "-"],
              ]}
            />
          ) : null}
          <Field label="Decision" required>
            <AppSelect
              value={values.decision}
              onValueChange={(decision) => set({ decision })}
              options={DECISIONS}
              disabled={busy}
              triggerClassName="h-7"
            />
          </Field>
          {mode === "overtime-decision" && values.decision === "APPROVED" ? (
            <MinutesField label="Approved minutes" value={values.approvedMinutes} disabled={busy} onChange={(approvedMinutes) => set({ approvedMinutes })} />
          ) : (
            <div className="hidden sm:block" />
          )}
          <Field label="Comment" wide>
            <Textarea rows={3} value={values.comment} onChange={(event) => set({ comment: event.target.value })} disabled={busy} />
          </Field>
        </>
      )
      break
    case "device-key":
      body = (
        <>
          <Field label="Source" required hint="ডিভাইস বা মিডলওয়্যারের নাম, যেমন GATE_1; পাঞ্চের Source হিসেবে দেখা যাবে।">
            <Input value={values.source} onChange={(event) => set({ source: event.target.value.toUpperCase() })} disabled={busy} className="h-7" />
          </Field>
          <Field
            label="Company"
            hint="কোন কোম্পানির কর্মী কোড ডিভাইসটি পাঠায়। একই কোড দুই কোম্পানিতে থাকলে এটি দিতেই হবে, না হলে সেই পাঞ্চ নেওয়া হয় না।"
            link={<AppListPageLink href={COMPANY_LIST_PAGE.href} label={COMPANY_LIST_PAGE.label} />}
          >
            <AppCombobox
              value={values.company}
              onValueChange={(company) => set({ company })}
              loadItems={loadCompanies}
              placeholder="Any company"
              showClear
              disabled={busy}
              inputClassName="h-7"
            />
          </Field>
          <Field label="Allowed IPs" hint="কমা দিয়ে আলাদা; খালি রাখলে: যেকোনো ঠিকানা।">
            <Input value={values.allowedIps} onChange={(event) => set({ allowedIps: event.target.value })} disabled={busy} placeholder="10.0.0.10, 10.0.0.11" className="h-7" />
          </Field>
        </>
      )
      break
  }

  return (
    <HrFormDialog
      open={open}
      title={copy.title}
      description={copy.description}
      values={{}}
      submitting={submitting}
      error={error}
      submitLabel={copy.submit}
      readOnly={Boolean(result)}
      onOpenChange={onOpenChange}
      onChange={() => undefined}
      onSubmit={onSubmit}
    >
      {result ? <ResultPanel result={result} /> : null}
      {body}
    </HrFormDialog>
  )
}

function Field({
  label: text,
  required,
  wide,
  hint,
  link,
  children,
}: {
  label: string
  required?: boolean
  wide?: boolean
  hint?: string
  link?: ReactNode
  children: ReactNode
}) {
  return (
    <div className={`min-w-0 space-y-0.5 ${wide ? "sm:col-span-2" : ""}`}>
      <div className="flex items-center gap-1">
        <span className={HR_FIELD_LABEL_CLASS}>
          {text}
          {required ? <span className="text-destructive"> *</span> : null}
        </span>
        {link}
      </div>
      {children}
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

function MinutesField({
  label: text,
  value,
  required,
  disabled,
  hint,
  onChange,
}: {
  label: string
  value: string
  required?: boolean
  disabled?: boolean
  hint?: string
  onChange: (value: string) => void
}) {
  return (
    <Field label={text} required={required} hint={hint}>
      <Input type="number" inputMode="numeric" min={0} step={1} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} className="h-7" />
    </Field>
  )
}

/** A "yyyy-MM-ddTHH:mm" value as a date picker and a time box; clearing the date clears the time. */
function DateTimeField({ label: text, value, disabled, onChange }: { label: string; value: string; disabled?: boolean; onChange: (value: string) => void }) {
  const [date = "", clock = ""] = value ? value.split("T") : []
  return (
    <Field label={text}>
      <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
        <AppDatePicker value={date} onValueChange={(next) => onChange(next ? `${next}T${clock || "00:00"}` : "")} disabled={disabled} className="h-7 w-full" />
        <Input type="time" value={clock} onChange={(event) => onChange(date ? `${date}T${event.target.value || "00:00"}` : "")} disabled={disabled || !date} className="h-7" />
      </div>
    </Field>
  )
}

function Facts({ items }: { items: Array<[string, string]> }) {
  return (
    <dl className="grid gap-x-3 gap-y-1 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 text-xs sm:col-span-2 sm:grid-cols-2 dark:border-white/10 dark:bg-white/5">
      {items.map(([name, value]) => (
        <div key={name} className="min-w-0">
          <dt className="text-[11px] text-muted-foreground">{name}</dt>
          <dd className="font-medium break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function ResultPanel({ result }: { result: AttendanceResult }) {
  let title = "Saved."
  let items: Array<[string, string]> = []
  switch (result.mode) {
    case "derive":
      title = result.data.finalized ? "Attendance derived and finalized." : "Attendance derived."
      items = [
        ["Days worked out", String(result.data.processed)],
        ["Finalized days skipped", String(result.data.skippedFinalized)],
        ["Employees", String(result.data.employees)],
        ["Dates", String(result.data.dates)],
        ["Not employed on the day (left out)", String(result.data.skippedNotEmployed)],
        ["Days still to come (left out)", String(result.data.skippedFuture)],
      ]
      break
    case "punch":
      title = result.data.inserted ? "Punch saved." : "No punch was added."
      items = [
        ["Added", String(result.data.inserted)],
        ["Already there", String(result.data.duplicates)],
        ["Refused", String(result.data.rejected)],
        ["Refused because", result.data.missingEmployees.join(", ") || "-"],
      ]
      break
    case "correction":
    case "correction-decision":
      title = result.mode === "correction" ? "Correction requested." : `Correction ${label(result.data.status).toLowerCase()}.`
      items = [
        ["Employee", result.data.employeeName || "-"],
        ["Work date", day(result.data.workDate)],
        ["Requested change", correctionSummary(result.data.requestedValues)],
        ["Status", label(result.data.status)],
      ]
      break
    case "overtime":
    case "overtime-decision":
      title = result.mode === "overtime" ? "Overtime requested." : `Overtime ${label(result.data.status).toLowerCase()}.`
      items = [
        ["Employee", employeeOf(result.data)],
        ["Work date", day(result.data.workDate)],
        ["Requested", minutes(result.data.requestedMinutes)],
        ["Approved", minutes(result.data.approvedMinutes)],
        ["Status", label(result.data.status)],
      ]
      break
    case "overtime-range":
    case "overtime-range-decision": {
      const asked = result.mode === "overtime-range"
      title = result.data.requests ? (asked ? "Overtime requests sent." : "Overtime decided.") : "Nothing to request: every day already has a request."
      items = [
        [asked ? "Requests sent" : "Requests decided", String(result.data.requests)],
        ["Employees", String(result.data.employees)],
        ["Overtime", minutes(result.data.minutes)],
        [asked ? "Days that already have a request" : "Left for someone else to decide", String(result.data.skipped)],
      ]
      break
    }
    case "device-key":
      title = "Device key created."
      items = [
        ["Source", result.data.source],
        ["Company", result.data.companyName || "Any company"],
        ["Allowed IPs", result.data.allowedIps.join(", ") || "Any address"],
        ["Created", time(result.data.createdDate)],
      ]
      break
  }
  const secret = result.mode === "device-key" ? result.data.secret : null
  return (
    <div className="space-y-2 sm:col-span-2">
      <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        <CheckCircle2 className="size-4 shrink-0" />
        {title}
      </p>
      {secret ? (
        <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
          <p className="font-medium">কী-টি এখনই কপি করুন: এটি আর কখনো দেখানো হবে না। ডিভাইস এটি x-attendance-key হেডারে পাঠাবে।</p>
          <div className="flex min-w-0 items-center gap-2">
            <code className="min-w-0 flex-1 rounded-lg bg-white/80 px-2 py-1 break-all dark:bg-black/30">{secret}</code>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 rounded-lg"
              onClick={() =>
                void navigator.clipboard.writeText(secret).then(
                  () => toast.success("Key copied."),
                  () => toast.error("Unable to copy; select the key and copy it."),
                )
              }
            >
              <Copy className="size-3.5" />
              Copy
            </Button>
          </div>
        </div>
      ) : null}
      <Facts items={items} />
    </div>
  )
}
