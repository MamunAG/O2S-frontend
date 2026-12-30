"use client"

import { useState } from "react"
import { FileText, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { AppCombobox, type AppComboboxLoadParams } from "@/components/app-combobox"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedCompanyId } from "@/lib/company-selection"

import {
  HR_CANCEL_BUTTON_CLASS,
  HR_DIALOG_BUTTONS_CLASS,
  HR_DIALOG_ERROR_CLASS,
  HR_FIELD_LABEL_CLASS,
  HR_SAVE_BUTTON_CLASS,
} from "../shared/hr-form-dialog"
import { HrPageHeader } from "../shared/hr-page-header"
import { useSetupCompany } from "../shared/hr-setup-company"
import { HrSetupFileMenu } from "../shared/hr-setup-file-menu"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"
import { fetchHrSettings, saveHrSettings } from "./hr-settings.service"
import { settingsPayload, settingsValuesOf, type HrSettingsFormValues, type HrSettingsRecord } from "./hr-settings.types"

const HINT = "text-[11px] text-slate-500 dark:text-slate-400"
const LEVELS = ["1", "2", "3"].map((value) => ({ value, label: value }))

/** Saving needs Update on the menu; a global admin skips the check, as everywhere. */
async function canSaveSettings(context: { apiUrl: string; accessToken: string; organizationId: string }) {
  if (parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin") return true
  return (await fetchCurrentMenuPermission({ ...context, menuName: "HR Settings" })).canUpdate
}

/** The browser's IANA time zones, searched by any part of the name. */
async function loadTimezones({ query, page, limit }: AppComboboxLoadParams) {
  const search = query.trim().toLowerCase().replaceAll(" ", "_")
  const all = Intl.supportedValuesOf("timeZone").filter((name) => name.toLowerCase().includes(search))
  return {
    items: all.slice((page - 1) * limit, page * limit).map((name) => ({ value: name, label: name })),
    hasNextPage: all.length > page * limit,
  }
}

/** The HR settings of the page's company: one record, saved here (no list). The timezone is one for the whole organization. */
export function HrSettingsWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  const key = organizationId ? JSON.stringify([organizationId, refreshVersion]) : null
  const { data, loading, error: loadError } = useHrLoad<{ organizationId: string; companyId: string; record: HrSettingsRecord; canUpdate: boolean } | null>(
    key,
    async () => {
      const companyId = readSelectedCompanyId(organizationId)
      const [record, canUpdate] = await Promise.all([fetchHrSettings(context(), companyId), canSaveSettings(context())])
      return { organizationId, companyId, record, canUpdate }
    },
    null,
    (caught) => handleError(caught, "Unable to load the HR settings.", false),
  )
  const company = useSetupCompany(organizationId)
  // What the user typed, for the organization it was typed in; null = as stored.
  const [draft, setDraft] = useState<{ organizationId: string; values: HrSettingsFormValues } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  const loaded = data?.organizationId === organizationId ? data : null
  const record = loaded?.record ?? null
  const edited = draft?.organizationId === organizationId ? draft.values : null
  // The company has not saved its settings yet: the usual values are shown, and Save makes them its own.
  const starting = Boolean(record) && !record?.id
  const values = record ? (edited ?? settingsValuesOf(record)) : null
  const canUpdate = record !== null && data?.canUpdate === true
  const disabled = submitting || loading || !canUpdate

  function set(patch: Partial<HrSettingsFormValues>) {
    if (values) setDraft({ organizationId, values: { ...values, ...patch } })
  }

  function reset() {
    setDraft(null)
    setError("")
  }

  async function submit() {
    if (!record || !values) return
    const payload = settingsPayload(record, values, loaded?.companyId ?? "")
    if (typeof payload === "string") {
      setError(payload)
      return
    }
    setSubmitting(true)
    setError("")
    try {
      await saveHrSettings(context(), payload)
      toast.success("HR settings saved.")
      setDraft(null)
      triggerRefresh()
    } catch (caught) {
      setError(handleError(caught, "Unable to save the HR settings.", false))
    } finally {
      setSubmitting(false)
    }
  }

  const changedBy = starting ? "" : record?.updatedByName || record?.createdByName
  const changedAt = record?.updatedDate || record?.createdDate
  const problem = error || (loading ? "" : loadError)
  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        eyebrow="HR & Payroll · Core"
        title="HR Settings"
        leadingActions={
          <HrSetupFileMenu
            apiUrl={apiUrl}
            resource="/api/v1/hr/settings"
            plural="HR settings"
            single
            saveNote="সেভ করলে এই কোম্পানির এখনকার সেটিং এই ফাইলের মান দিয়ে বদলে যাবে। Timezone ফাইলে নেই, তা বদলায় না।"
            onSaved={() => {
              reset()
              triggerRefresh()
            }}
          />
        }
        description="সময় অঞ্চল, মুদ্রা, উপস্থিতি, ওভারটাইম আর ছুটি অনুমোদনের নিয়ম ঠিক করুন।"
        onRefresh={() => {
          reset()
          triggerRefresh()
        }}
      />
      <Card className="gap-0 py-0">
        <CardContent className="px-3 py-3 sm:px-4">
          {problem ? <p className={`${HR_DIALOG_ERROR_CLASS} mt-0 mb-3`}>{problem}</p> : null}
          {!values ? (
            problem ? null : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2, 3, 4].map((item) => (
                  <div key={item} className="h-12 rounded-xl bg-slate-100 dark:bg-slate-900" />
                ))}
              </div>
            )
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void submit()
              }}
            >
              {company ? (
                <p className={`${HINT} mb-3 border-b border-slate-200/70 pb-2 dark:border-white/10`}>
                  {starting
                    ? `${company.name}-এর সেটিং এখনো সেভ হয়নি; সেভ না করা পর্যন্ত এই সাধারণ মানগুলো চলে।`
                    : `এগুলো শুধু ${company.name}-এর কর্মীদের জন্য চলে।`}
                </p>
              ) : null}
              <div className="grid gap-x-3 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="hr-timezone" className={HR_FIELD_LABEL_CLASS}>Timezone *</label>
                  <AppCombobox
                    value={{ value: values.timezone, label: values.timezone }}
                    onValueChange={(option) => set({ timezone: option?.value ?? "" })}
                    loadItems={loadTimezones}
                    placeholder="Asia/Dhaka"
                    disabled={disabled}
                    inputProps={{ id: "hr-timezone" }}
                    inputClassName="h-7"
                  />
                  <p className={HINT}>পাঞ্চের সময় আর আজকের তারিখ এই সময় অঞ্চলে ধরা হয়। এটি পুরো অর্গানাইজেশনের একটাই: বদলালে সব কোম্পানিতে বদলাবে।</p>
                </div>
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="hr-currency" className={HR_FIELD_LABEL_CLASS}>Currency *</label>
                  <Input id="hr-currency" className="h-7 uppercase" value={values.currency} placeholder="BDT" maxLength={3} disabled={disabled} onChange={(event) => set({ currency: event.target.value })} />
                  <p className={HINT}>Salary Assignment-এ Currency খালি রাখলে এটি বসবে। আগের বেতনগুলো বদলায় না।</p>
                </div>
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="hr-leave-levels" className={HR_FIELD_LABEL_CLASS}>Leave approval levels *</label>
                  <AppSelect triggerId="hr-leave-levels" triggerClassName="h-7 w-full" value={values.leaveApprovalLevels} onValueChange={(leaveApprovalLevels) => set({ leaveApprovalLevels })} options={LEVELS} disabled={disabled} />
                  <p className={HINT}>Leave type-এ নিজস্ব সংখ্যা না থাকলে এত ধাপে অনুমোদন লাগবে; প্রতি ধাপে আলাদা মানুষ।</p>
                </div>
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="hr-rounding" className={HR_FIELD_LABEL_CLASS}>Attendance rounding (minutes) *</label>
                  <Input id="hr-rounding" className="h-7" type="number" inputMode="numeric" min={1} max={60} step={1} value={values.attendanceRoundingMinutes} disabled={disabled} onChange={(event) => set({ attendanceRoundingMinutes: event.target.value })} />
                  <p className={HINT}>কাজ, দেরি, আগে বের হওয়া আর ওভারটাইমের মিনিট কাছের ধাপে যায়: 15 দিলে 22 মিনিট হয় 15। 1 = রাউন্ড হয় না।</p>
                </div>
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="hr-overtime-cap" className={HR_FIELD_LABEL_CLASS}>Overtime cap (minutes a day)</label>
                  <Input id="hr-overtime-cap" className="h-7" type="number" inputMode="numeric" min={0} step={1} value={values.overtimeCapMinutes} placeholder="No cap" disabled={disabled} onChange={(event) => set({ overtimeCapMinutes: event.target.value })} />
                  <p className={HINT}>শিফটের পরে দিনে সর্বোচ্চ এত মিনিট ওভারটাইম ধরা হয়। ছুটির দিনের কাজে এই সীমা নেই।</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 dark:border-white/10">
                <p className={`${HINT} min-w-0 flex-1 basis-56`}>
                  উপস্থিতির নিয়ম বদলালে তা পরের প্রসেস থেকে চলবে; আগের খোলা দিনগুলোর জন্য Attendance আবার প্রসেস করুন।
                  {changedBy ? ` · সর্বশেষ পরিবর্তন: ${changedBy}, ${formatAuditDateTime(changedAt)}` : ""}
                </p>
                {canUpdate ? <div className={`flex w-full flex-col-reverse gap-2 sm:w-auto ${HR_DIALOG_BUTTONS_CLASS}`}>
                  <Button type="button" variant="outline" className={HR_CANCEL_BUTTON_CLASS} disabled={disabled || !edited} onClick={reset}>
                    Reset
                  </Button>
                  <Button type="submit" className={HR_SAVE_BUTTON_CLASS} disabled={disabled || (!edited && !starting)}>
                    {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                    Save changes
                  </Button>
                </div> : null}
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </HrWorkspaceLayout>
  )
}
