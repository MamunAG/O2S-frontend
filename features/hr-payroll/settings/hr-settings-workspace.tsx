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
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import { HrPageHeader } from "../shared/hr-page-header"
import { setupCompanyOptions, useSetupCompany } from "../shared/hr-setup-company"
import { HrSetupFileMenu } from "../shared/hr-setup-file-menu"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"
import { deleteCompanyHrSettings, fetchHrSettings, saveHrSettings } from "./hr-settings.service"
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

/** The shared HR settings and, optionally, the own ones of the page's company: one record each, saved here (no list). */
export function HrSettingsWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  const key = organizationId ? JSON.stringify([organizationId, refreshVersion]) : null
  const { data, loading, error: loadError } = useHrLoad<{ organizationId: string; shared: HrSettingsRecord; own: HrSettingsRecord | null; canUpdate: boolean } | null>(
    key,
    async () => {
      const companyId = readSelectedCompanyId(organizationId)
      const [shared, own, canUpdate] = await Promise.all([
        fetchHrSettings(context()),
        companyId ? fetchHrSettings(context(), companyId) : Promise.resolve(null),
        canSaveSettings(context()),
      ])
      return { organizationId, shared, own, canUpdate }
    },
    null,
    (caught) => handleError(caught, "Unable to load the HR settings.", false),
  )
  const company = useSetupCompany(organizationId)
  // Whose settings are shown: "" = all companies; null = not chosen yet (the company's own when it has them).
  const [chosen, setChosen] = useState<string | null>(null)
  // What the user typed, for the organization and scope it was typed in; null = as stored.
  const [draft, setDraft] = useState<{ organizationId: string; scope: string; values: HrSettingsFormValues } | null>(null)
  const [confirmShared, setConfirmShared] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  const loaded = data?.organizationId === organizationId ? data : null
  const hasOwn = Boolean(loaded?.own?.companyId)
  const scope = chosen ?? (hasOwn ? (company?.id ?? loaded?.own?.companyId ?? "") : "")
  const record = loaded ? (scope ? loaded.own : loaded.shared) : null
  const edited = draft?.organizationId === organizationId && draft.scope === scope ? draft.values : null
  // The company's own settings do not exist yet: they start from the shared values, and Save makes them.
  const starting = Boolean(scope) && !hasOwn
  const values = record ? (edited ?? settingsValuesOf(record)) : null
  const canUpdate = record !== null && data?.canUpdate === true
  const disabled = submitting || loading || !canUpdate

  function set(patch: Partial<HrSettingsFormValues>) {
    if (values) setDraft({ organizationId, scope, values: { ...values, ...patch } })
  }

  function reset() {
    setDraft(null)
    setError("")
  }

  async function submit() {
    if (!record || !values) return
    const payload = settingsPayload(record, values, scope)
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

  async function backToShared() {
    setSubmitting(true)
    try {
      await deleteCompanyHrSettings(context(), scope)
      toast.success(`${company?.name ?? "The company"} uses the shared HR settings now.`)
      setConfirmShared(false)
      setChosen(null)
      reset()
      triggerRefresh()
    } catch (caught) {
      handleError(caught, "Unable to remove the company's own settings.")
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
            companyOwned
            single
            saveNote="সেভ করলে বাছাই করা কোম্পানির (বা সব কোম্পানির) এখনকার সেটিং এই ফাইলের মান দিয়ে বদলে যাবে। Timezone ফাইলে নেই, তা বদলায় না।"
            onSaved={() => {
              setChosen(null)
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
                <div className="mb-3 flex flex-wrap items-end gap-x-3 gap-y-2 border-b border-slate-200/70 pb-3 dark:border-white/10">
                  <div className="w-full min-w-0 space-y-0.5 sm:w-72">
                    <label htmlFor="hr-settings-company" className={HR_FIELD_LABEL_CLASS}>Company</label>
                    <AppSelect
                      triggerId="hr-settings-company"
                      triggerClassName="h-7 w-full"
                      value={scope}
                      onValueChange={(next) => {
                        setChosen(next)
                        reset()
                      }}
                      options={setupCompanyOptions(company, scope)}
                      disabled={submitting || loading}
                    />
                  </div>
                  {scope && hasOwn && canUpdate ? (
                    <Button type="button" variant="outline" className={HR_CANCEL_BUTTON_CLASS} disabled={disabled} onClick={() => setConfirmShared(true)}>
                      Use the shared settings
                    </Button>
                  ) : null}
                  <p className={`${HINT} min-w-0 flex-1 basis-56`}>
                    {starting
                      ? `${company.name}-এর নিজস্ব সেটিং নেই, এখন সবারটাই চলছে। এখানে সেভ করলে এই কোম্পানির নিজস্ব সেটিং তৈরি হবে।`
                      : scope
                        ? `এগুলো শুধু ${company.name}-এর কর্মীদের জন্য চলে।`
                        : hasOwn
                          ? `${company.name}-এর নিজস্ব সেটিং আছে; এগুলো বাকি কোম্পানিগুলোর জন্য।`
                          : "যে কোম্পানির নিজস্ব সেটিং নেই, তারা সবাই এগুলো মানে।"}
                  </p>
                </div>
              ) : null}
              <div className="grid gap-x-3 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="hr-timezone" className={HR_FIELD_LABEL_CLASS}>Timezone *</label>
                  <AppCombobox
                    value={{ value: values.timezone, label: values.timezone }}
                    onValueChange={(option) => set({ timezone: option?.value ?? "" })}
                    loadItems={loadTimezones}
                    placeholder="Asia/Dhaka"
                    disabled={disabled || Boolean(scope)}
                    inputProps={{ id: "hr-timezone" }}
                    inputClassName="h-7"
                  />
                  <p className={HINT}>{scope ? "সময় অঞ্চল পুরো অর্গানাইজেশনের জন্য একটাই; All companies বেছে বদলান।" : "পাঞ্চের সময় আর কোন দিনটি আজ, তা এই সময় অঞ্চলে ধরা হয়।"}</p>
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
      <HrConfirmDialog
        open={confirmShared}
        title="Use the shared settings?"
        description={`${company?.name ?? ""}-এর নিজস্ব সেটিং মুছে যাবে, আর এই কোম্পানি সবার সেটিং মানবে। আগের খোলা দিনগুলোর জন্য Attendance আবার প্রসেস করুন।`}
        confirmLabel="Use shared"
        destructive
        working={submitting}
        onOpenChange={(open) => (open ? null : setConfirmShared(false))}
        onConfirm={() => void backToShared()}
      />
    </HrWorkspaceLayout>
  )
}
