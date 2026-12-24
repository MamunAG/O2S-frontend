"use client"

import { useMemo, useState } from "react"
import { CheckCircle2, FileText, Loader2, TestTube2, Trash2 } from "lucide-react"
import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import type {
  AttendancePullIntegration,
  AttendancePullMapping,
  AttendancePullPayload,
  AttendancePullTargetField,
  AttendancePullTestResult,
} from "../attendance-pull.service"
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
import { COMPANY_LIST_PAGE } from "../../shared/hr-options"

export type AttendancePullDraft = {
  name: string
  source: string
  company: AppComboboxOption | null
  endpointUrl: string
  method: "GET" | "POST"
  headersJson: string
  queryJson: string
  bodyJson: string
  secretLocation: "HEADER" | "QUERY" | "BODY"
  secretKey: string
  secretValue: string
  secretConfigured: boolean
  responseItemsPath: string
  mappings: AttendancePullMapping[]
  directionMapJson: string
  cursorResponsePath: string
  scheduleIntervalMinutes: string
  isActive: boolean
}

const TARGETS: Array<{ value: AttendancePullTargetField; label: string }> = [
  { value: "externalEventId", label: "External event ID" },
  { value: "employeeId", label: "Employee UUID" },
  { value: "employeeCode", label: "Employee code" },
  { value: "punchedAt", label: "Punch date/time" },
  { value: "direction", label: "Direction" },
  { value: "deviceIdentifier", label: "Device identifier" },
  { value: "metadata", label: "Metadata" },
]

export function emptyPullDraft(): AttendancePullDraft {
  return {
    name: "",
    source: "",
    company: null,
    endpointUrl: "",
    method: "GET",
    headersJson: "{}",
    queryJson: "{}",
    bodyJson: "{}",
    secretLocation: "HEADER",
    secretKey: "X-API-Key",
    secretValue: "",
    secretConfigured: false,
    responseItemsPath: "",
    mappings: [],
    directionMapJson: '{"0":"IN","1":"OUT"}',
    cursorResponsePath: "",
    scheduleIntervalMinutes: "5",
    isActive: false,
  }
}

export function draftFromIntegration(
  record: AttendancePullIntegration
): AttendancePullDraft {
  return {
    name: record.name,
    source: record.source,
    company: record.companyId
      ? { value: record.companyId, label: record.companyName || "-" }
      : null,
    endpointUrl: record.endpointUrl,
    method: record.method,
    headersJson: JSON.stringify(record.headers ?? {}, null, 2),
    queryJson: JSON.stringify(record.query ?? {}, null, 2),
    bodyJson: JSON.stringify(record.body ?? {}, null, 2),
    secretLocation: record.secret?.location ?? "HEADER",
    secretKey: record.secret?.key ?? "X-API-Key",
    secretValue: "",
    secretConfigured: Boolean(record.secret?.configured),
    responseItemsPath: record.responseItemsPath ?? "",
    mappings: record.mappings ?? [],
    directionMapJson: JSON.stringify(record.directionMap ?? {}, null, 2),
    cursorResponsePath: record.cursorResponsePath ?? "",
    scheduleIntervalMinutes: record.scheduleIntervalMinutes
      ? String(record.scheduleIntervalMinutes)
      : "",
    isActive: record.isActive,
  }
}

function parseJson(value: string, label: string, objectOnly = false): unknown {
  try {
    const parsed = value.trim()
      ? JSON.parse(value)
      : objectOnly
        ? {}
        : undefined
    if (
      objectOnly &&
      (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    )
      throw new Error()
    return parsed
  } catch {
    throw new Error(
      `${label} must contain valid ${objectOnly ? "JSON object" : "JSON"}.`
    )
  }
}

export function pullDraftPayload(
  draft: AttendancePullDraft,
  integrationId?: string
): AttendancePullPayload {
  const headers = parseJson(draft.headersJson, "Headers", true) as Record<
    string,
    unknown
  >
  const query = parseJson(draft.queryJson, "Query parameters", true) as Record<
    string,
    unknown
  >
  const directionMap = parseJson(
    draft.directionMapJson,
    "Direction map",
    true
  ) as Record<string, string>
  const secretValue = draft.secretValue.trim()
  return {
    integrationId,
    name: draft.name.trim(),
    source: draft.source.trim().toUpperCase(),
    companyId: draft.company?.value ?? null,
    endpointUrl: draft.endpointUrl.trim(),
    method: draft.method,
    headers,
    query,
    body:
      draft.method === "POST"
        ? parseJson(draft.bodyJson, "Request body")
        : undefined,
    secret:
      draft.secretKey.trim() && (secretValue || draft.secretConfigured)
        ? {
            location: draft.secretLocation,
            key: draft.secretKey.trim(),
            value: secretValue || undefined,
          }
        : undefined,
    responseItemsPath: draft.responseItemsPath.trim() || null,
    mappings: draft.mappings,
    directionMap,
    cursorResponsePath: draft.cursorResponsePath.trim() || null,
    scheduleIntervalMinutes: draft.scheduleIntervalMinutes
      ? Number(draft.scheduleIntervalMinutes)
      : null,
    isActive: draft.isActive,
  }
}

function suggestedTarget(path: string): AttendancePullTargetField {
  const key = path.toLowerCase().replaceAll("_", "")
  if (key.includes("employee") && key.includes("code")) return "employeeCode"
  if (key.endsWith("employeeid")) return "employeeId"
  if (key.includes("time") || key.includes("date")) return "punchedAt"
  if (key.includes("direction") || key.endsWith("type")) return "direction"
  if (key.includes("device")) return "deviceIdentifier"
  return "externalEventId"
}

export function AttendancePullIntegrationDialog({
  open,
  integration,
  initialDraft,
  saving,
  testing,
  error,
  savedNote,
  loadCompanies,
  onOpenChange,
  onSave,
  onTest,
}: {
  open: boolean
  integration: AttendancePullIntegration | null
  initialDraft: AttendancePullDraft
  saving: boolean
  testing: boolean
  error: string
  /** After a save (R32): the dialog stays open on the saved integration with this note. */
  savedNote?: string
  loadCompanies: (
    params: AppComboboxLoadParams
  ) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onOpenChange: (open: boolean) => void
  onSave: (draft: AttendancePullDraft) => void
  onTest: (
    draft: AttendancePullDraft
  ) => Promise<AttendancePullTestResult | null>
}) {
  const [draft, setDraft] = useState(initialDraft)
  const [testResult, setTestResult] = useState<AttendancePullTestResult | null>(
    null
  )
  const [localError, setLocalError] = useState("")
  const update = <K extends keyof AttendancePullDraft>(
    key: K,
    value: AttendancePullDraft[K]
  ) => setDraft((current) => ({ ...current, [key]: value }))
  const mappedByPath = useMemo(
    () =>
      new Map(draft.mappings.map((mapping) => [mapping.sourcePath, mapping])),
    [draft.mappings]
  )
  const togglePath = (path: string, checked: boolean) => {
    if (!checked) {
      update(
        "mappings",
        draft.mappings.filter((mapping) => mapping.sourcePath !== path)
      )
      return
    }
    const used = new Set(draft.mappings.map((mapping) => mapping.targetField))
    const suggested = suggestedTarget(path)
    const targetField = !used.has(suggested)
      ? suggested
      : TARGETS.find((target) => !used.has(target.value))?.value
    if (!targetField) {
      setLocalError("All available attendance fields are already mapped.")
      return
    }
    setLocalError("")
    update("mappings", [...draft.mappings, { sourcePath: path, targetField }])
  }
  const mapTarget = (path: string, targetField: AttendancePullTargetField) =>
    update(
      "mappings",
      draft.mappings
        .filter(
          (mapping) =>
            mapping.sourcePath === path || mapping.targetField !== targetField
        )
        .map((mapping) =>
          mapping.sourcePath === path ? { ...mapping, targetField } : mapping
        )
    )
  const test = async () => {
    setLocalError("")
    try {
      setTestResult(await onTest(draft))
    } catch (caught) {
      setLocalError(
        caught instanceof Error
          ? caught.message
          : "Unable to test the vendor API."
      )
    }
  }
  const save = () => {
    setLocalError("")
    try {
      pullDraftPayload(draft, integration?.id)
      onSave(draft)
    } catch (caught) {
      setLocalError(
        caught instanceof Error
          ? caught.message
          : "Invalid integration settings."
      )
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-xl p-0 sm:max-w-5xl">
        <div className={HR_DIALOG_FORM_CLASS}>
          <div className={HR_DIALOG_HEADER_CLASS}>
            <DialogHeader className="gap-0.5">
              <DialogTitle>{integration ? "Edit vendor API" : "Add vendor API"}</DialogTitle>
              <DialogDescription>
                ভেন্ডরের API থেকে হাজিরার ইভেন্ট টেনে আনুন এবং তার উত্তরকে পাঞ্চে ম্যাপ করুন।
              </DialogDescription>
            </DialogHeader>
            {error || localError ? <p className={HR_DIALOG_ERROR_CLASS}>{error || localError}</p> : null}
          </div>
          <ScrollArea className={HR_SCROLL_AREA_CLASS} viewportClassName={HR_SCROLL_VIEWPORT_CLASS}>
          <div className="space-y-5 px-6 py-4">
            {savedNote ? (
              <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                <CheckCircle2 className="size-4 shrink-0" />
                {savedNote}
              </p>
            ) : null}
            <section className="space-y-3">
              <div>
                <h3 className="font-semibold">Endpoint and schedule</h3>
                <p className="text-xs text-muted-foreground">
                  পাবলিক ভেন্ডর API-এর জন্য HTTPS ব্যবহার করুন। প্রাইভেট
                  নেটওয়ার্কের URL চালাতে সার্ভারে আলাদা সেটিং লাগে।
                </p>
              </div>
              <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2">
                <Field label="Integration name" required>
                  <Input
                    value={draft.name}
                    onChange={(event) => update("name", event.target.value)}
                    placeholder="Head office biometric API"
                  />
                </Field>
                <Field label="Unique source" required>
                  <Input
                    value={draft.source}
                    onChange={(event) =>
                      update("source", event.target.value.toUpperCase())
                    }
                    placeholder="ZKTECO_HEAD_OFFICE"
                  />
                </Field>
                <Field
                  label="Company"
                  className="sm:col-span-2"
                  link={
                    <AppListPageLink
                      href={COMPANY_LIST_PAGE.href}
                      label={COMPANY_LIST_PAGE.label}
                    />
                  }
                  hint="কোন কোম্পানির কর্মী কোড ভেন্ডর পাঠায়। একই কোড দুই কোম্পানিতে থাকলে এটি দিতেই হবে, না হলে সেই পাঞ্চ নেওয়া হয় না।"
                >
                  <AppCombobox
                    value={draft.company}
                    onValueChange={(company) => update("company", company)}
                    loadItems={loadCompanies}
                    placeholder="Any company"
                    showClear
                    inputClassName="h-7"
                  />
                </Field>
                <Field
                  label="Vendor endpoint"
                  required
                  className="sm:col-span-2"
                >
                  <Input
                    value={draft.endpointUrl}
                    onChange={(event) =>
                      update("endpointUrl", event.target.value)
                    }
                    placeholder="https://vendor.example.com/api/attendance"
                  />
                </Field>
                <Field label="Request method">
                  <AppSelect
                    value={draft.method}
                    onValueChange={(value) =>
                      update("method", value as "GET" | "POST")
                    }
                    options={[
                      { value: "GET", label: "GET" },
                      { value: "POST", label: "POST" },
                    ]}
                    triggerClassName="h-7"
                  />
                </Field>
                <Field label="Repeat every (minutes)">
                  <Input
                    type="number"
                    min={1}
                    max={10080}
                    value={draft.scheduleIntervalMinutes}
                    onChange={(event) =>
                      update("scheduleIntervalMinutes", event.target.value)
                    }
                    placeholder="Blank for manual sync only"
                  />
                </Field>
                <label className="flex items-center justify-between gap-4 rounded-xl border p-3 sm:col-span-2">
                  <span>
                    <span className="block text-sm font-medium">
                      Active recurring sync
                    </span>
                    <span className="text-xs text-muted-foreground">
                      চালু থাকলে সার্ভার Repeat every (minutes) অনুযায়ী নিজে
                      থেকেই এই API থেকে পাঞ্চ আনে।
                    </span>
                  </span>
                  <Switch
                    checked={draft.isActive}
                    onCheckedChange={(value) => update("isActive", value)}
                  />
                </label>
              </div>
            </section>
            <section className="space-y-3 border-t pt-4">
              <div>
                <h3 className="font-semibold">Request configuration</h3>
                <p className="text-xs text-muted-foreground">
                  JSON-এর মানে {"{{now}}"}, {"{{lastSuccessAt}}"} (সর্বশেষ সফল
                  সিঙ্ক শুরুর সময়; {"{{lastRunAt}}"} একই মান দেয়),{" "}
                  {"{{cursor}}"} ও {"{{organizationId}}"} ব্যবহার করা যায়।
                </p>
              </div>
              <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2">
                <JsonField
                  label="Headers (JSON object)"
                  value={draft.headersJson}
                  onChange={(value) => update("headersJson", value)}
                />
                <JsonField
                  label="Query parameters (JSON object)"
                  value={draft.queryJson}
                  onChange={(value) => update("queryJson", value)}
                />
                {draft.method === "POST" ? (
                  <JsonField
                    label="Request body (JSON)"
                    value={draft.bodyJson}
                    onChange={(value) => update("bodyJson", value)}
                    className="sm:col-span-2"
                  />
                ) : null}
                <Field label="Secret location">
                  <AppSelect
                    value={draft.secretLocation}
                    onValueChange={(value) =>
                      update(
                        "secretLocation",
                        value as AttendancePullDraft["secretLocation"]
                      )
                    }
                    options={[
                      { value: "HEADER", label: "Header" },
                      { value: "QUERY", label: "Request parameter" },
                      { value: "BODY", label: "Request body" },
                    ]}
                    triggerClassName="h-7"
                  />
                </Field>
                <Field label="Secret key">
                  <Input
                    value={draft.secretKey}
                    onChange={(event) =>
                      update("secretKey", event.target.value)
                    }
                    placeholder="X-API-Key or api_key"
                  />
                </Field>
                <Field label="Secret value" className="sm:col-span-2">
                  <Input
                    type="password"
                    value={draft.secretValue}
                    onChange={(event) =>
                      update("secretValue", event.target.value)
                    }
                    placeholder={
                      draft.secretConfigured
                        ? "Saved securely; leave blank to keep it"
                        : "Vendor API secret"
                    }
                  />
                </Field>
              </div>
            </section>
            <section className="space-y-3 border-t pt-4">
              <div>
                <h3 className="font-semibold">Response and cursor</h3>
                <p className="text-xs text-muted-foreground">
                  উত্তরের কোথায় ইভেন্টের তালিকা আছে তার ডট পাথ দিন। পুরো উত্তরটিই
                  তালিকা হলে খালি রাখুন।
                </p>
              </div>
              <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2">
                <Field label="Response items path">
                  <Input
                    value={draft.responseItemsPath}
                    onChange={(event) =>
                      update("responseItemsPath", event.target.value)
                    }
                    placeholder="data.records"
                  />
                </Field>
                <Field label="Next cursor response path">
                  <Input
                    value={draft.cursorResponsePath}
                    onChange={(event) =>
                      update("cursorResponsePath", event.target.value)
                    }
                    placeholder="data.nextCursor"
                  />
                </Field>
                <JsonField
                  label="Direction value map"
                  value={draft.directionMapJson}
                  onChange={(value) => update("directionMapJson", value)}
                  className="sm:col-span-2"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => void test()}
                disabled={testing || saving}
              >
                <TestTube2 />
                {testing
                  ? "Testing vendor API..."
                  : "Test request and inspect response"}
              </Button>
              {testResult ? (
                <div className="space-y-4 rounded-xl border p-3 sm:p-4">
                  <div>
                    <h4 className="font-medium">Response mapper</h4>
                    <p className="text-xs text-muted-foreground">
                      {testResult.itemCount}টি ইভেন্ট পাওয়া গেছে। বাঁ পাশে ভেন্ডরের
                      ফিল্ডে টিক দিন, ডান পাশে হাজিরার কোন ফিল্ড সেটি বেছে নিন।
                      সময় yyyy-MM-dd বা dd/MM/yyyy (দিন আগে) হতে হবে।
                    </p>
                  </div>
                  {testResult.mappingErrors?.length ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs break-words text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                      <p className="font-medium">
                        These sample events would be refused:
                      </p>
                      {testResult.mappingErrors.map((problem) => (
                        <p key={problem}>{problem}</p>
                      ))}
                    </div>
                  ) : null}
                  <div className="max-h-80 space-y-2 overflow-y-auto">
                    {testResult.availablePaths.map((path) => {
                      const mapping = mappedByPath.get(path)
                      return (
                        <div
                          key={path}
                          className="grid items-center gap-2 rounded-lg border p-2 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,1fr)]"
                        >
                          <label className="flex min-w-0 items-center gap-2">
                            <Checkbox
                              checked={Boolean(mapping)}
                              onCheckedChange={(checked) =>
                                togglePath(path, checked === true)
                              }
                            />
                            <code className="min-w-0 text-xs break-all">
                              {path}
                            </code>
                          </label>
                          <AppSelect
                            value={mapping?.targetField ?? "__none__"}
                            onValueChange={(value) =>
                              mapTarget(
                                path,
                                value as AttendancePullTargetField
                              )
                            }
                            disabled={!mapping}
                            options={[
                              {
                                value: "__none__",
                                label: "Select internal field",
                                disabled: true,
                              },
                              ...TARGETS,
                            ]}
                            triggerClassName="h-7"
                          />
                        </div>
                      )
                    })}
                  </div>
                  <details>
                    <summary className="cursor-pointer text-xs font-medium">
                      View vendor sample
                    </summary>
                    <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-muted p-3 text-[11px]">
                      {JSON.stringify(testResult.sample, null, 2)}
                    </pre>
                  </details>
                </div>
              ) : null}
              {draft.mappings.length ? (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Saved mappings</h4>
                  {draft.mappings.map((mapping) => (
                    <div
                      key={`${mapping.sourcePath}-${mapping.targetField}`}
                      className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs"
                    >
                      <code className="min-w-0 break-all">
                        {mapping.sourcePath} → {mapping.targetField}
                      </code>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          update(
                            "mappings",
                            draft.mappings.filter((item) => item !== mapping)
                          )
                        }
                      >
                        <Trash2 />
                        <span className="sr-only">Remove mapping</span>
                      </Button>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          </div>
          </ScrollArea>
          <div className={HR_DIALOG_FOOTER_CLASS}>
            <DialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
              <Button type="button" variant="outline" className={HR_CANCEL_BUTTON_CLASS} disabled={saving} onClick={() => onOpenChange(false)}>
                {savedNote ? "Close" : "Cancel"}
              </Button>
              <Button type="button" className={HR_SAVE_BUTTON_CLASS} onClick={save} disabled={saving || testing}>
                {saving ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                Save
              </Button>
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Field({
  label,
  required,
  className,
  link,
  hint,
  children,
}: {
  label: string
  required?: boolean
  className?: string
  link?: React.ReactNode
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div className={`min-w-0 space-y-0.5 ${className ?? ""}`}>
      <div className="flex items-center gap-1">
        <Label className={HR_FIELD_LABEL_CLASS}>
          {label}
          {required ? <span className="text-destructive"> *</span> : null}
        </Label>
        {link}
      </div>
      {children}
      {hint ? (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

function JsonField({
  label,
  value,
  onChange,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  className?: string
}) {
  return (
    <Field label={label} className={className}>
      <Textarea
        className="min-h-28 font-mono text-xs"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
      />
    </Field>
  )
}
