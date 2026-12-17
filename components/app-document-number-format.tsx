// A document number format (Job No, a leave application number, ...) the organization sets from the screen's
// Configuration popover. It is the organization's page setting (SUP_PAGE_CONFIGURATION_INFO, user and company empty,
// R29) under "<page-name>-document-number-format" ("Job" -> "job-document-number-format"), which the API's
// DocumentNumberGenerator reads before its default format. Only an organization admin (or a global admin) saves it.
//
// The input keeps every {{Placeholder}} whole: a click on an option below the input puts it at the caret, text around
// it is typed freely, and removing any character of a placeholder removes the whole placeholder.

"use client"

import { type ReactNode, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { FileText, Loader2, RotateCcw } from "lucide-react"
import { toast } from "sonner"

import { AppConfigurationTrigger, appConfigurationPopoverSide, type AppConfigurationPlacement } from "@/components/app-configuration-trigger"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { parseStoredAuthUser } from "@/lib/auth-session"
import { isOrganizationAdmin } from "@/lib/iam-access"
import { usePageConfiguration, useSavePageConfiguration } from "@/lib/page-configuration"
import { cn } from "@/lib/utils"

/** The placeholders the API fills in (DocumentNumberFormat.Placeholders), with what each one becomes. */
export const DOCUMENT_NUMBER_PLACEHOLDERS: Array<{ name: string; label: string; sample: (now: Date) => string }> = [
  { name: "OrganizationWiseSerial", label: "Organization serial", sample: () => "1" },
  { name: "GrossSerial", label: "Gross serial (every organization)", sample: () => "1" },
  { name: "LoggedInOrganizationPrefix", label: "Organization prefix", sample: () => "ORG" },
  { name: "Day", label: "Day", sample: (now) => pad(now.getDate()) },
  {
    name: "Month",
    label: "Month name",
    sample: (now) => now.toLocaleString("en-US", { month: "short" }).toUpperCase(),
  },
  { name: "Month_Number", label: "Month number", sample: (now) => pad(now.getMonth() + 1) },
  { name: "Year_4_digit", label: "Year, 4 digits", sample: (now) => String(now.getFullYear()) },
  { name: "Year_2_digit", label: "Year, 2 digits", sample: (now) => String(now.getFullYear()).slice(-2) },
]

/** The longest format the API saves (DocumentNumberFormat.MaxTemplateLength). */
export const DOCUMENT_NUMBER_FORMAT_MAX_LENGTH = 100

const PLACEHOLDER_NAMES = new Set(DOCUMENT_NUMBER_PLACEHOLDERS.map((p) => p.name))
const PLACEHOLDER = /\{\{[^{}]*\}\}/g

function pad(value: number) {
  return String(value).padStart(2, "0")
}

/** "Job" -> "job-document-number-format", "Leave Management" -> "leave-management-document-number-format" (as the API). */
export function documentNumberFormatKey(pageName: string) {
  const kebab = pageName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return `${kebab}-document-number-format`
}

/** The format with today's date, serial 1 and "ORG" for the organization prefix. */
export function previewDocumentNumber(format: string, now = new Date()) {
  return format.replace(PLACEHOLDER, (token) => {
    const placeholder = DOCUMENT_NUMBER_PLACEHOLDERS.find((p) => `{{${p.name}}}` === token)
    return placeholder ? placeholder.sample(now) : token
  })
}

/** Why the API would refuse this format (DocumentNumberFormat.Problem, minus the column length), or "". */
export function documentNumberFormatProblem(format: string) {
  const text = format.trim()
  if (!text) return ""
  if (text.length > DOCUMENT_NUMBER_FORMAT_MAX_LENGTH)
    return `The number format is at most ${DOCUMENT_NUMBER_FORMAT_MAX_LENGTH} characters.`
  const unknown = [...text.matchAll(PLACEHOLDER)].map((m) => m[0].slice(2, -2)).filter((name) => !PLACEHOLDER_NAMES.has(name))
  if (unknown.length > 0) return `Unknown placeholder ${unknown.map((name) => `{{${name}}}`).join(", ")}.`
  if (/[{}]/.test(text.replace(PLACEHOLDER, ""))) return "Remove the brace that is not part of a placeholder."
  if (!text.includes("{{OrganizationWiseSerial}}") && !text.includes("{{GrossSerial}}"))
    return "Add a serial: {{OrganizationWiseSerial}} or {{GrossSerial}}."
  return ""
}

function placeholderRanges(text: string) {
  return [...text.matchAll(PLACEHOLDER)].map((m) => ({ start: m.index, end: m.index + m[0].length }))
}

/**
 * Replaces previous[from, to) with `inserted`, keeping placeholders whole: a removal that touches any character of a
 * placeholder removes all of it, and text typed inside one goes right after it. Returns the new text and the caret.
 */
export function editDocumentNumberFormat(previous: string, from: number, to: number, inserted: string) {
  let start = from
  let end = to
  for (const range of placeholderRanges(previous)) {
    if (start < end) {
      if (start < range.end && end > range.start) {
        start = Math.min(start, range.start)
        end = Math.max(end, range.end)
      }
    } else if (start > range.start && start < range.end) {
      start = range.end
      end = range.end
    }
  }
  return { value: previous.slice(0, start) + inserted + previous.slice(end), caret: start + inserted.length }
}

/** The edit the browser made (previous -> next) as one replaced range, then kept placeholder-whole. */
export function applyDocumentNumberFormatChange(previous: string, next: string) {
  const shorter = Math.min(previous.length, next.length)
  let head = 0
  while (head < shorter && previous[head] === next[head]) head++
  let tail = 0
  while (tail < shorter - head && previous[previous.length - 1 - tail] === next[next.length - 1 - tail]) tail++
  return editDocumentNumberFormat(previous, head, previous.length - tail, next.slice(head, next.length - tail))
}

/** The input with its placeholder options under it. Controlled: `value` / `onValueChange`. */
export function DocumentNumberFormatInput({
  id,
  value,
  onValueChange,
  onEnter,
  disabled = false,
  placeholder,
}: {
  id?: string
  value: string
  onValueChange: (value: string) => void
  onEnter?: () => void
  disabled?: boolean
  placeholder?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  // where the caret goes after React writes the new value (it would jump to the end otherwise)
  const pendingCaret = useRef<number | null>(null)
  // the selection last seen in the input; null until it is used, so an option is then added at the end
  const selection = useRef<{ start: number; end: number } | null>(null)

  useLayoutEffect(() => {
    const input = inputRef.current
    const caret = pendingCaret.current
    if (!input || caret === null) return
    pendingCaret.current = null
    input.focus()
    input.setSelectionRange(caret, caret)
    selection.current = { start: caret, end: caret }
  })

  const remember = () => {
    const input = inputRef.current
    if (input) selection.current = { start: input.selectionStart ?? input.value.length, end: input.selectionEnd ?? input.value.length }
  }

  const commit = (next: { value: string; caret: number }) => {
    pendingCaret.current = next.caret
    onValueChange(next.value)
  }

  const insert = (name: string) => {
    const at = selection.current ?? { start: value.length, end: value.length }
    commit(editDocumentNumberFormat(value, at.start, at.end, `{{${name}}}`))
  }

  const now = new Date()

  return (
    <div className="min-w-0 space-y-1.5">
      <Input
        ref={inputRef}
        id={id}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        maxLength={DOCUMENT_NUMBER_FORMAT_MAX_LENGTH}
        spellCheck={false}
        autoComplete="off"
        className="h-7 w-full min-w-0 rounded-md px-2 font-mono text-xs"
        onChange={(event) => commit(applyDocumentNumberFormatChange(value, event.target.value))}
        onSelect={remember}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault()
            onEnter?.()
          }
        }}
      />
      <div className="flex flex-wrap gap-1" role="group" aria-label="Number format options">
        {DOCUMENT_NUMBER_PLACEHOLDERS.map((placeholderOption) => (
          <button
            key={placeholderOption.name}
            type="button"
            disabled={disabled}
            title={`${placeholderOption.label}: ${placeholderOption.sample(now)}`}
            // keep the focus (and the caret) in the input
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insert(placeholderOption.name)}
            className={cn(
              "inline-flex min-w-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-700",
              "hover:border-blue-500/60 hover:bg-blue-500/10 hover:text-blue-700 disabled:pointer-events-none disabled:opacity-50",
              "dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:text-blue-200",
              value.includes(`{{${placeholderOption.name}}}`) && "border-blue-500/60 text-blue-700 dark:text-blue-200",
            )}
          >
            {`{{${placeholderOption.name}}}`}
            <span className="font-sans text-slate-400">{placeholderOption.sample(now)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * The organization's format for one page: `value` is the saved format ("" = none, the API's default applies),
 * `canEdit` whether the caller may change it, `save` writes it (only when it changed).
 */
export function useDocumentNumberFormat(ctx: ApiContext, pageName: string) {
  const key = documentNumberFormatKey(pageName)
  const options = { scope: "organization" } as const
  const query = usePageConfiguration(ctx, key, options)
  const mutation = useSavePageConfiguration(ctx, key, options)
  const admin = useQuery({
    queryKey: ["organization-admin", ctx.organizationId],
    queryFn: () =>
      isOrganizationAdmin({
        apiUrl: ctx.apiUrl,
        accessToken: window.localStorage.getItem("access_token") ?? "",
        user: parseStoredAuthUser(window.localStorage.getItem("auth_user")),
        organizationId: ctx.organizationId,
      }),
    enabled: Boolean(ctx.apiUrl && ctx.organizationId),
    staleTime: 60_000,
  })
  const value = query.data?.[key]?.trim() ?? ""
  const { mutateAsync } = mutation

  const save = useCallback(
    async (format: string) => {
      const next = format.trim()
      if (next === value) return false
      await mutateAsync({ values: { [key]: next } })
      return true
    },
    [key, mutateAsync, value],
  )

  return {
    key,
    value,
    ready: !query.isLoading,
    error: query.error,
    saving: mutation.isPending,
    canEdit: admin.data === true,
    save,
  }
}

function DocumentNumberFormatEditor({
  saved,
  defaultFormat,
  canEdit,
  saving,
  onSave,
}: {
  saved: string
  defaultFormat: string
  canEdit: boolean
  saving: boolean
  onSave: (format: string) => Promise<void>
}) {
  const [draft, setDraft] = useState(saved)
  const problem = documentNumberFormatProblem(draft)
  const shown = draft.trim() || defaultFormat
  const preview = useMemo(() => previewDocumentNumber(shown), [shown])
  const changed = draft.trim() !== saved

  const submit = () => {
    if (!canEdit || saving || !changed || problem) return
    void onSave(draft)
  }

  return (
    <div className="space-y-2">
      <div className="min-w-0 space-y-0.5">
        <label htmlFor="document-number-format" className="block text-xs font-medium">
          Number format
        </label>
        <DocumentNumberFormatInput
          id="document-number-format"
          value={draft}
          onValueChange={setDraft}
          onEnter={submit}
          disabled={!canEdit || saving}
          placeholder={defaultFormat}
        />
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        নিচের অপশনে ক্লিক করলে সেটি কার্সরের জায়গায় বসবে; বাকি লেখা (যেমন JOB-, /) নিজে টাইপ করুন। {"{{…}}"} অপশনের
        কোনো অক্ষর মুছলে পুরো অপশনটি মুছে যাবে। একটি সিরিয়াল ({"{{OrganizationWiseSerial}}"} বা {"{{GrossSerial}}"})
        লাগবেই। খালি রেখে Save করলে: {defaultFormat}।
      </p>
      <p className="min-w-0 break-words text-[11px]">
        <span className="text-slate-500 dark:text-slate-400">উদাহরণ (সিরিয়াল 1, প্রিফিক্স ORG): </span>
        <span className="font-mono font-medium">{preview}</span>
      </p>
      {problem ? <p className="text-[11px] text-red-600 dark:text-red-400">{problem}</p> : null}
      {canEdit ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-lg"
            disabled={saving || !draft}
            onClick={() => setDraft("")}
            title="Clear the format; Save then goes back to the default"
          >
            <RotateCcw className="size-3" /> Default
          </Button>
          <Button type="button" size="sm" className="rounded-lg" disabled={saving || !changed || Boolean(problem)} onClick={submit}>
            {saving ? <Loader2 className="size-3 animate-spin" /> : <FileText className="size-3" />}
            Save
          </Button>
        </div>
      ) : (
        <p className="text-[11px] text-amber-700 dark:text-amber-300">শুধু অর্গানাইজেশনের অ্যাডমিন এটি পরিবর্তন করতে পারেন।</p>
      )}
    </div>
  )
}

/**
 * A dialog footer's Configuration button (R29: left side, styled as Cancel, opening upward) with the page's document
 * number format. `pageName` is the API's format name (the screen's menu name: "Job"); `defaultFormat` is what the API
 * uses while no format is saved; `onSaved` runs after a save (e.g. to read the next number again).
 */
export function DocumentNumberFormatPopover({
  ctx,
  pageName,
  title,
  defaultFormat,
  onSaved,
  children,
  placement = "footer",
}: {
  ctx: ApiContext
  pageName: string
  title: string
  defaultFormat: string
  onSaved?: () => void
  /** The page's other settings, shown under the number format in the same popover. */
  children?: ReactNode
  /** `footer` (default, from sm up) or `header`: the mobile icon beside the dialog's title. A dialog renders both. */
  placement?: AppConfigurationPlacement
}) {
  const format = useDocumentNumberFormat(ctx, pageName)
  const { save } = format

  const saveFormat = useCallback(
    async (draft: string) => {
      try {
        if (!(await save(draft))) return
        const next = draft.trim()
        toast.success(
          next
            ? `The number format is now ${next} for everyone in this organization.`
            : `The number format is back to ${defaultFormat} for everyone in this organization.`,
        )
        onSaved?.()
      } catch (caught) {
        toast.error(caught instanceof Error ? caught.message : "The number format could not be saved.")
      }
    },
    [defaultFormat, onSaved, save],
  )

  return (
    <Popover>
      <PopoverTrigger asChild>
        <AppConfigurationTrigger placement={placement} />
      </PopoverTrigger>
      <PopoverContent side={appConfigurationPopoverSide(placement)} align="start" className="w-96 max-w-[calc(100vw-2rem)] space-y-3 p-3 text-xs">
        <p className="font-semibold">{title}</p>
        {!format.ready ? (
          <div className="flex items-center gap-2 text-slate-500">
            <Loader2 className="size-3.5 animate-spin" /> Loading…
          </div>
        ) : format.error ? (
          <p className="text-[11px] text-red-600 dark:text-red-400">
            {format.error instanceof Error ? format.error.message : "The number format could not be loaded."}
          </p>
        ) : (
          // mounted when the popover opens, so the draft starts from the saved format; a refused save keeps the draft
          <DocumentNumberFormatEditor
            saved={format.value}
            defaultFormat={defaultFormat}
            canEdit={format.canEdit}
            saving={format.saving}
            onSave={saveFormat}
          />
        )}
        {children}
      </PopoverContent>
    </Popover>
  )
}
