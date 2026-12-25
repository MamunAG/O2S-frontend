"use client"

import { useMemo, useState } from "react"
import { FileText, Loader2, Plus, TestTube2, Trash2 } from "lucide-react"
import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import {
  APP_RECORD_VIEW_DESCRIPTION,
  AppRecordViewActions,
} from "@/components/app-record-view-actions"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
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
import { cn } from "@/lib/utils"
import type {
  AttendancePullIntegration,
  AttendancePullMapping,
  AttendancePullPayload,
  AttendancePullSecretLocation,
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

type SecretDraft = {
  /** The row's key on screen; the saved secret's id is `id`. */
  rowId: string
  id: string
  location: AttendancePullSecretLocation
  key: string
  value: string
}

export type AttendancePullDraft = {
  name: string
  source: string
  company: AppComboboxOption | null
  endpointUrl: string
  method: "GET" | "POST"
  headersJson: string
  queryJson: string
  bodyJson: string
  secrets: SecretDraft[]
  responseItemsPath: string
  mappings: AttendancePullMapping[]
  directionMapJson: string
  cursorResponsePath: string
  scheduleIntervalMinutes: string
  isActive: boolean
}

// The punch fields O2S reads from each vendor item (the API's AttendancePullTargetFields), the required ones first.
// `required`: "always" = needed to activate; "employee" = one of Employee code / Employee UUID is.
const TARGETS: Array<{
  value: AttendancePullTargetField
  label: string
  required?: "always" | "employee"
  placeholder: string
  hint: string
}> = [
  {
    value: "punchedAt",
    label: "Punch date/time",
    required: "always",
    placeholder: "e.g. check_time",
    hint: "পাঞ্চের তারিখ ও সময়, yyyy-MM-dd বা dd/MM/yyyy (দিন আগে); অফসেট ছাড়া সময় সংস্থার এইচআর টাইমজোনে পড়া হয়।",
  },
  {
    value: "employeeCode",
    label: "Employee code",
    required: "employee",
    placeholder: "e.g. emp_no",
    hint: "O2S-এর Employee code-এর সাথে হুবহু মিলতে হবে (ছোট-বড় অক্ষর যেকোনো)।",
  },
  {
    value: "employeeId",
    label: "Employee UUID",
    required: "employee",
    placeholder: "e.g. employee.id",
    hint: "O2S-এর কর্মীর আইডি; ভেন্ডর তা না রাখলে Employee code দিন।",
  },
  {
    value: "externalEventId",
    label: "External event ID",
    placeholder: "e.g. log_id",
    hint: "একই পাঞ্চ দুবার যোগ হওয়া আটকায়; খালি রাখলে আইটেমের পুরো লেখা থেকে একটি আইডি বানানো হয়।",
  },
  {
    value: "direction",
    label: "Direction",
    placeholder: "e.g. state",
    hint: "নিচের Direction value map দিয়ে IN / OUT হয়; না মিললে UNKNOWN।",
  },
  {
    value: "deviceIdentifier",
    label: "Device identifier",
    placeholder: "e.g. terminal_sn",
    hint: "কোন ডিভাইস থেকে পাঞ্চটি এসেছে (ঐচ্ছিক)।",
  },
  {
    value: "metadata",
    label: "Metadata",
    placeholder: "e.g. extra",
    hint: "ভেন্ডরের যে অবজেক্টটি পাঞ্চের সাথে রেখে দিতে চান (ঐচ্ছিক)।",
  },
]

const MAPPING_GRID_ID = "attendance-pull-mapping"
const MAPPING_PATHS_LIST_ID = "attendance-pull-mapping-paths"
const MAPPING_COLUMNS: AppGridColumn[] = [
  { id: "field", width: 240 },
  { id: "path", width: 220 },
  { id: "sample", width: 220, fill: true },
]
const HEAD_CLASS =
  "bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-white/5 dark:text-slate-400"
const TD_CLASS = "px-1.5 py-1 align-top"
const DIRECTION_VALUES = ["IN", "OUT", "UNKNOWN"]

// The API takes at most this many (AttendancePullMapping.MaxSecrets).
const MAX_SECRETS = 10
const SECRET_GRID_ID = "attendance-pull-secrets"
const SECRET_COLUMNS: AppGridColumn[] = [
  { id: "location", width: 170 },
  { id: "key", width: 220 },
  { id: "value", width: 260, fill: true },
  { id: "actions", width: 36, resizable: false },
]
const SECRET_LOCATIONS: Array<{ value: AttendancePullSecretLocation; label: string }> = [
  { value: "HEADER", label: "Header" },
  { value: "QUERY", label: "Request parameter" },
  { value: "BODY", label: "Request body" },
]

let secretRows = 0
function emptySecret(): SecretDraft {
  secretRows += 1
  return { rowId: `new-${secretRows}`, id: "", location: "HEADER", key: "", value: "" }
}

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
    secrets: [emptySecret()],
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
    secrets: (record.secrets ?? []).map((secret) => ({
      rowId: secret.id,
      id: secret.id,
      location: secret.location,
      key: secret.key,
      value: "",
    })),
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
  // An added row left empty is no secret; a saved one is only removed with its button.
  const secrets = draft.secrets
    .map((secret) => ({ ...secret, key: secret.key.trim(), value: secret.value.trim() }))
    .filter((secret) => secret.id || secret.key || secret.value)
  for (const secret of secrets) {
    if (!secret.key) throw new Error("Every secret needs a key.")
    if (!secret.id && !secret.value) throw new Error(`The secret ${secret.key} needs a value.`)
  }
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
    secrets: secrets.map((secret) => ({
      id: secret.id || undefined,
      location: secret.location,
      key: secret.key,
      value: secret.value || undefined,
    })),
    responseItemsPath: draft.responseItemsPath.trim() || null,
    // A row typed and then cleared to blanks maps nothing.
    mappings: draft.mappings
      .map((mapping) => ({ ...mapping, sourcePath: mapping.sourcePath.trim() }))
      .filter((mapping) => mapping.sourcePath),
    directionMap,
    cursorResponsePath: draft.cursorResponsePath.trim() || null,
    scheduleIntervalMinutes: draft.scheduleIntervalMinutes
      ? Number(draft.scheduleIntervalMinutes)
      : null,
    isActive: draft.isActive,
  }
}

/**
 * The value at a vendor path in one item, read as the API reads it (AttendancePull.ReadPath): keys split by dots,
 * an array's item by its index (`logs.0.time` or `logs[0].time`). undefined = not there; null counts as not there too.
 */
function readVendorPath(item: unknown, path: string): unknown {
  const keys = path.trim().replace(/\[(\d+)\]/g, ".$1").split(".").filter(Boolean)
  if (!keys.length) return undefined
  let current: unknown = item
  for (const key of keys) {
    if (Array.isArray(current)) {
      current = /^\d+$/.test(key) ? current[Number(key)] : undefined
    } else if (current && typeof current === "object" && Object.hasOwn(current, key)) {
      current = (current as Record<string, unknown>)[key]
    } else {
      return undefined
    }
    if (current == null) return undefined
  }
  return current
}

function sampleText(value: unknown) {
  return typeof value === "string" ? value : typeof value === "object" ? JSON.stringify(value) : String(value)
}

/** The Direction value map as typed, or {} while it is not a JSON object yet (Save reports that). */
function readDirectionMap(json: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(json)
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** What a vendor direction becomes (AttendancePull.TryMapPunch): the map's value, else the value itself, else UNKNOWN. */
function mappedDirection(raw: string, map: Record<string, unknown>) {
  const mapped = map[raw]
  const direction = (typeof mapped === "string" ? mapped : raw).trim().toUpperCase()
  return DIRECTION_VALUES.includes(direction) ? direction : "UNKNOWN"
}

export function AttendancePullIntegrationDialog({
  open,
  integration,
  initialDraft,
  saving,
  testing,
  error,
  viewing,
  loadCompanies,
  onAddNew,
  onEdit,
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
  /** After a save (R32): the dialog stays open on the saved integration, read only, with Add New and Edit. */
  viewing: boolean
  onAddNew: () => void
  onEdit: () => void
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
  const setSecret = (rowId: string, patch: Partial<SecretDraft>) =>
    update("secrets", draft.secrets.map((secret) => (secret.rowId === rowId ? { ...secret, ...patch } : secret)))
  // One vendor path per O2S field (the API maps each field once); an empty box maps nothing.
  const pathByTarget = useMemo(
    () => new Map(draft.mappings.map((mapping) => [mapping.targetField, mapping.sourcePath])),
    [draft.mappings]
  )
  const setPath = (targetField: AttendancePullTargetField, sourcePath: string) => {
    const others = draft.mappings.filter((mapping) => mapping.targetField !== targetField)
    update("mappings", sourcePath ? [...others, { sourcePath, targetField }] : others)
  }
  const mapped = (targetField: AttendancePullTargetField) => Boolean(pathByTarget.get(targetField)?.trim())
  const missing = [
    mapped("punchedAt") ? null : "Punch date/time",
    mapped("employeeCode") || mapped("employeeId") ? null : "Employee code or Employee UUID",
  ].filter((item): item is string => item !== null)
  const sampleItem = testResult?.sample[0]
  const directionMap = useMemo(() => readDirectionMap(draft.directionMapJson), [draft.directionMapJson])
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
              <DialogTitle>{viewing ? integration?.name || "Vendor API details" : integration ? "Edit vendor API" : "Add vendor API"}</DialogTitle>
              <DialogDescription>
                {viewing
                  ? APP_RECORD_VIEW_DESCRIPTION
                  : "ভেন্ডরের API থেকে হাজিরার ইভেন্ট টেনে আনুন এবং তার উত্তরকে পাঞ্চে ম্যাপ করুন।"}
              </DialogDescription>
            </DialogHeader>
            {error || localError ? <p className={HR_DIALOG_ERROR_CLASS}>{error || localError}</p> : null}
          </div>
          <ScrollArea className={HR_SCROLL_AREA_CLASS} viewportClassName={HR_SCROLL_VIEWPORT_CLASS}>
          <fieldset disabled={viewing} className="contents">
          <div className="space-y-5 px-6 py-4">
            <section className="space-y-3">
              <div>
                <h3 className="font-semibold">Endpoint and schedule</h3>
                <p className="text-xs text-muted-foreground">
                  পাবলিক ভেন্ডর API-র জন্য HTTPS ঠিকানা দিন; প্রাইভেট নেটওয়ার্কের ঠিকানা চালাতে সার্ভারে আলাদা সেটিং
                  লাগে।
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
                      চালু থাকলে সার্ভার Repeat every-তে দেওয়া বিরতিতে নিজে থেকেই এই ইন্টিগ্রেশন চালাবে; চালু করতে
                      Punch date/time আর Employee code বা Employee UUID ম্যাপ করা লাগবে।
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
                  ভেন্ডরের নিজের প্যারামিটার নামগুলোই লিখুন। JSON-এর মানে {"{{now}}"}, {"{{lastSuccessAt}}"},{" "}
                  {"{{cursor}}"} ও {"{{organizationId}}"} লেখা যায়; প্রতিবার চালানোর সময় এগুলোর জায়গায় আসল মান
                  বসে। {"{{lastSuccessAt}}"} হলো সর্বশেষ সফল সিঙ্ক শুরুর সময় ({"{{lastRunAt}}"} একই মান দেয়)।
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
              </div>
            </section>
            <section className="space-y-3 border-t pt-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 basis-64">
                  <h3 className="font-semibold">Secrets</h3>
                  <p className="text-xs text-muted-foreground">
                    ভেন্ডর যত API key, secret বা token চায় প্রতিটি আলাদা সারিতে দিন (সর্বোচ্চ ১০টি)। মানগুলো
                    এনক্রিপ্ট করে রাখা হয়, সেভের পর আর দেখানো হয় না। Request body শুধু POST অনুরোধে পাঠানো হয়।
                  </p>
                </div>
                {viewing ? null : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={APP_FORM_SECTION_BUTTON_CLASS}
                    onClick={() => update("secrets", [...draft.secrets, emptySecret()])}
                    disabled={draft.secrets.length >= MAX_SECRETS}
                  >
                    <Plus className="size-3" />
                    Add secret
                  </Button>
                )}
              </div>
              {draft.secrets.length ? (
                <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
                  <AppGridTable gridId={SECRET_GRID_ID} columns={SECRET_COLUMNS} className="text-left text-xs">
                    <thead className={HEAD_CLASS}>
                      <tr>
                        <AppGridTh column="location" className="px-1.5 py-1.5">Location</AppGridTh>
                        <AppGridTh column="key" className="px-1.5 py-1.5">Key</AppGridTh>
                        <AppGridTh column="value" className="px-1.5 py-1.5">Value</AppGridTh>
                        <AppGridTh column="actions" className="sticky right-0 z-10 border-l bg-slate-50 px-0.5 py-1.5 dark:bg-slate-900">
                          <span className="sr-only">Actions</span>
                        </AppGridTh>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                      {draft.secrets.map((secret, index) => (
                        <tr key={secret.rowId} className="bg-white dark:bg-transparent">
                          <td className={TD_CLASS}>
                            {viewing ? (
                              SECRET_LOCATIONS.find((item) => item.value === secret.location)?.label
                            ) : (
                              <AppSelect
                                value={secret.location}
                                onValueChange={(value) =>
                                  setSecret(secret.rowId, { location: value as AttendancePullSecretLocation })
                                }
                                options={SECRET_LOCATIONS}
                              />
                            )}
                          </td>
                          <td className={TD_CLASS}>
                            {viewing ? (
                              <span className="font-mono break-all">{secret.key}</span>
                            ) : (
                              <Input
                                value={secret.key}
                                maxLength={200}
                                onChange={(event) => setSecret(secret.rowId, { key: event.target.value })}
                                placeholder="e.g. X-API-Key"
                                aria-label={`Key of secret ${index + 1}`}
                                autoComplete="off"
                                className="h-7 w-full font-mono text-xs"
                                {...appGridCell(SECRET_GRID_ID, index, 0)}
                              />
                            )}
                          </td>
                          <td className={TD_CLASS}>
                            {viewing ? (
                              <span className="text-muted-foreground">Saved securely</span>
                            ) : (
                              <Input
                                type="password"
                                value={secret.value}
                                onChange={(event) => setSecret(secret.rowId, { value: event.target.value })}
                                placeholder={secret.id ? "Saved securely; leave blank to keep it" : "Vendor API secret"}
                                aria-label={`Value of secret ${index + 1}`}
                                autoComplete="new-password"
                                className="h-7 w-full text-xs"
                                {...appGridCell(SECRET_GRID_ID, index, 1)}
                              />
                            )}
                          </td>
                          <td className="sticky right-0 z-10 border-l bg-white px-0.5 py-1 text-center align-top dark:bg-slate-950">
                            {viewing ? null : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-7 text-destructive"
                                aria-label={`Remove secret ${secret.key || index + 1}`}
                                title="Remove"
                                onClick={() =>
                                  update("secrets", draft.secrets.filter((item) => item.rowId !== secret.rowId))
                                }
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </AppGridTable>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">কোনো secret যোগ করা নেই।</p>
              )}
            </section>
            <section className="space-y-3 border-t pt-4">
              <div>
                <h3 className="font-semibold">Response and cursor</h3>
                <p className="text-xs text-muted-foreground">
                  উত্তরের যেখানে পাঞ্চের তালিকা আছে তার ডট পাথ লিখুন (যেমন data.records); পুরো উত্তরটাই তালিকা হলে
                  খালি রাখুন।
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
              </div>
            </section>
            <section className="space-y-3 border-t pt-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 basis-64">
                  <h3 className="font-semibold">Field mapping</h3>
                  <p className="text-xs text-muted-foreground">
                    প্রতিটি O2S ঘরের পাশে ভেন্ডরের প্রপার্টির নাম লিখুন, যেমন emp_no বা employee.code (তালিকার ভেতরে
                    logs.0.time)। Test request চালালে ভেন্ডরের প্রপার্টিগুলো বাছাইয়ের জন্য আসবে আর পাশে প্রথম আইটেমের
                    মান দেখা যাবে।
                  </p>
                </div>
                {viewing ? null : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={APP_FORM_SECTION_BUTTON_CLASS}
                    onClick={() => void test()}
                    disabled={testing || saving}
                  >
                    {testing ? <Loader2 className="size-3 animate-spin" /> : <TestTube2 className="size-3" />}
                    {testing ? "Testing..." : "Test request"}
                  </Button>
                )}
              </div>
              {testResult ? (
                <p className="text-xs text-muted-foreground">
                  {testResult.itemCount
                    ? `${testResult.itemCount}টি আইটেম পাওয়া গেছে, ${testResult.availablePaths.length}টি প্রপার্টি; Sample value প্রথম আইটেম থেকে।`
                    : "ভেন্ডরের উত্তরে কোনো আইটেম পাওয়া যায়নি; Response items path ঠিক আছে কিনা দেখুন।"}
                </p>
              ) : null}
              {testResult?.mappingErrors?.length ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs break-words text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                  <p className="font-medium">These sample events would be refused:</p>
                  {testResult.mappingErrors.map((problem) => (
                    <p key={problem}>{problem}</p>
                  ))}
                </div>
              ) : null}
              {missing.length ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                  এখনো ম্যাপ করা হয়নি: {missing.join(", ")}। এগুলো ছাড়া সেভ করা যায়, কিন্তু Active recurring sync
                  চালু করা যায় না।
                </p>
              ) : null}
              <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
                <AppGridTable gridId={MAPPING_GRID_ID} columns={MAPPING_COLUMNS} className="text-left text-xs">
                  <thead className={HEAD_CLASS}>
                    <tr>
                      <AppGridTh column="field" className="px-1.5 py-1.5">O2S field</AppGridTh>
                      <AppGridTh column="path" className="px-1.5 py-1.5">Vendor property</AppGridTh>
                      <AppGridTh column="sample" className="px-1.5 py-1.5">Sample value</AppGridTh>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                    {TARGETS.map((target, index) => {
                      const path = pathByTarget.get(target.value) ?? ""
                      const value = sampleItem !== undefined && path.trim() ? readVendorPath(sampleItem, path) : undefined
                      const text = value === undefined ? "" : sampleText(value)
                      const shown = target.value === "direction" && text ? `${text} → ${mappedDirection(text, directionMap)}` : text
                      return (
                        <tr key={target.value} className="bg-white dark:bg-transparent">
                          <td className={TD_CLASS}>
                            <span className="block font-medium text-slate-900 dark:text-slate-100">
                              {target.label}
                              {target.required === "always" ? <span className="text-destructive"> *</span> : null}
                              {target.required === "employee" ? (
                                <span className="font-normal text-destructive" title="Employee code or Employee UUID is required">
                                  {" "}* (either)
                                </span>
                              ) : null}
                            </span>
                            <span className="block text-[11px] text-muted-foreground">{target.hint}</span>
                          </td>
                          <td className={TD_CLASS}>
                            {viewing ? (
                              <span className="font-mono break-all">{path || "-"}</span>
                            ) : (
                              <Input
                                value={path}
                                maxLength={500}
                                list={testResult?.availablePaths.length ? MAPPING_PATHS_LIST_ID : undefined}
                                onChange={(event) => setPath(target.value, event.target.value)}
                                placeholder={target.placeholder}
                                aria-label={`Vendor property for ${target.label}`}
                                className="h-7 w-full font-mono text-xs"
                                {...appGridCell(MAPPING_GRID_ID, index, 0)}
                              />
                            )}
                          </td>
                          <td className={cn(TD_CLASS, "pt-2")}>
                            {!testResult || !path.trim() ? (
                              <span className="text-muted-foreground">-</span>
                            ) : value === undefined ? (
                              <span className="text-amber-700 dark:text-amber-300">Not in the sample</span>
                            ) : (
                              <span className="block truncate font-mono" title={shown}>
                                {shown}
                              </span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </AppGridTable>
              </div>
              {testResult?.availablePaths.length ? (
                <datalist id={MAPPING_PATHS_LIST_ID}>
                  {testResult.availablePaths.map((path) => (
                    <option key={path} value={path} />
                  ))}
                </datalist>
              ) : null}
              <JsonField
                label="Direction value map"
                value={draft.directionMapJson}
                onChange={(value) => update("directionMapJson", value)}
                hint='ভেন্ডর ঢোকা / বের হওয়া যে মানে পাঠায় তাকে IN বা OUT-এ বদলানোর তালিকা: বাঁয়ে ভেন্ডরের মান, ডানে IN / OUT, যেমন {"0":"IN","1":"OUT"}। তালিকায় না থাকা মান নিজেই IN বা OUT হলে সেটিই নেওয়া হয়, নইলে UNKNOWN। Direction ম্যাপ করা না থাকলে এটি কাজে লাগে না।'
              />
              {testResult ? (
                <details>
                  <summary className="cursor-pointer text-xs font-medium">
                    View vendor sample
                  </summary>
                  <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-muted p-3 text-[11px]">
                    {JSON.stringify(testResult.sample, null, 2)}
                  </pre>
                </details>
              ) : null}
            </section>
          </div>
          </fieldset>
          </ScrollArea>
          <div className={HR_DIALOG_FOOTER_CLASS}>
            <DialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
              <Button type="button" variant="outline" className={HR_CANCEL_BUTTON_CLASS} disabled={saving} onClick={() => onOpenChange(false)}>
                {viewing ? "Close" : "Cancel"}
              </Button>
              {viewing ? (
                <AppRecordViewActions
                  onAddNew={onAddNew}
                  onEdit={onEdit}
                  addNewClassName={HR_CANCEL_BUTTON_CLASS}
                  editClassName={HR_SAVE_BUTTON_CLASS}
                />
              ) : (
                <Button type="button" className={HR_SAVE_BUTTON_CLASS} onClick={save} disabled={saving || testing}>
                  {saving ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                  Save
                </Button>
              )}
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
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

function JsonField({
  label,
  value,
  onChange,
  hint,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  className?: string
}) {
  return (
    <Field label={label} className={className} hint={hint}>
      <Textarea
        className="min-h-28 font-mono text-xs"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
      />
    </Field>
  )
}
