"use client"

import { useState, type FormEvent, type ReactNode } from "react"
import { Loader2, FileText } from "lucide-react"

import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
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
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

import type { GmtPartFormValues } from "../gmt-part.types"

type GmtPartFormProps = {
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  values: GmtPartFormValues
  onValuesChange: (values: GmtPartFormValues) => void
  onOpenChange: (open: boolean) => void
  onSubmit: (values: GmtPartFormValues) => void
}

type GmtPartFormDialogProps = GmtPartFormProps & { open: boolean }

type TextFieldName = "partName" | "description" | "sortOrder"

type ValidationError = { field: TextFieldName; label: string; message: string }

// The backend GmtPartValidator's required fields and lengths, in the form's order.
const TEXT_FIELDS: Array<{ name: "partName" | "description"; label: string; required?: boolean; maxLength: number }> = [
  { name: "partName", label: "Part name", required: true, maxLength: 150 },
  { name: "description", label: "Description", maxLength: 500 },
]

// The API's sort order is a 32-bit integer.
const MAX_SORT_ORDER = 2147483647

function fieldId(name: keyof GmtPartFormValues) {
  return `gmt-part-field-${name}`
}

/** One problem per field at most, in the form's order. */
function validateGmtPart(values: GmtPartFormValues) {
  const errors: ValidationError[] = []

  for (const { name, label, required, maxLength } of TEXT_FIELDS) {
    const value = values[name].trim()

    if (required && !value) {
      errors.push({ field: name, label, message: `${label} is required.` })
    } else if (value.length > maxLength) {
      errors.push({ field: name, label, message: `${label} must be ${maxLength} characters or fewer.` })
    }
  }

  const sortOrder = values.sortOrder.trim()
  if (!/^\d+$/.test(sortOrder) || Number(sortOrder) > MAX_SORT_ORDER) {
    errors.push({ field: "sortOrder", label: "Sort order", message: "Sort order must be a whole number, 0 or more." })
  }

  return errors
}

function FieldLabel({
  children,
  htmlFor,
  required = false,
}: {
  children: ReactNode
  htmlFor: string
  required?: boolean
}) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium">
      {children}
      {required ? <span className="text-destructive"> *</span> : null}
    </label>
  )
}

function FieldErrorMessage({ message }: { message?: string }) {
  if (!message) return null

  return <p className="text-[11px] leading-5 text-red-600 dark:text-red-300">{message}</p>
}

/** One labelled switch with a line saying what it does. */
function SwitchRow({
  id,
  label,
  hint,
  checked,
  disabled,
  onCheckedChange,
}: {
  id: string
  label: string
  hint: string
  checked: boolean
  disabled: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>
      </div>
      <Switch id={id} className="shrink-0" checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
    </div>
  )
}

/** Rendered only while the dialog is open, so each opening starts without validation messages. */
function GmtPartForm({
  loading,
  submitting,
  error,
  mode,
  onAddNew,
  onEdit,
  editBlockedReason,
  values: draft,
  onValuesChange,
  onOpenChange,
  onSubmit,
}: GmtPartFormProps) {
  // Problems show once a save was tried, and then follow what is typed.
  const [saveTried, setSaveTried] = useState(false)

  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create GMT part" : mode === "edit" ? "Edit GMT part" : "GMT part details"
  const description =
    mode === "create"
      ? "Add a garment part (body, sleeve, collar, ...) for GMT costing, budget and booking."
      : "Update the selected GMT part."

  const errors = saveTried && !loading ? validateGmtPart(draft) : []
  const errorOf = (name: TextFieldName) => errors.find((entry) => entry.field === name)?.message

  function update<K extends keyof GmtPartFormValues>(key: K, value: GmtPartFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return

    const [firstError] = validateGmtPart(draft)
    if (!firstError) {
      onSubmit(draft)
      return
    }

    setSaveTried(true)
    const input = document.getElementById(fieldId(firstError.field))
    input?.focus({ preventScroll: true })
    input?.scrollIntoView({ behavior: "smooth", block: "center" })
  }

  return (
    <form className="flex max-h-[95dvh] min-w-0 flex-col sm:max-h-[calc(100vh-2rem)]" noValidate onSubmit={handleSubmit}>
      <div className="border-b border-slate-200/70 py-1 pl-6 pr-10 dark:border-white/10">
        <DialogHeader className="gap-0.5">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{viewing ? APP_RECORD_VIEW_DESCRIPTION : description}</DialogDescription>
        </DialogHeader>

        {!loading && error ? (
          <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
            {error}
          </div>
        ) : null}

        {errors.length > 0 ? (
          <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
            <p className="font-medium">Please fix the following:</p>
            <ul className="mt-1 space-y-1">
              {errors.map((entry) => (
                <li key={entry.field} className="flex gap-2">
                  <span className="shrink-0 font-medium">{entry.label}:</span>
                  <span className="min-w-0 flex-1">{entry.message}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {/* R32: view mode disables every control in the body. */}
      <fieldset disabled={viewing} className="contents">
        <ScrollArea className="min-h-0 flex-1">
          <div className="space-y-4 px-6 py-5">
            {loading ? (
              <div className="space-y-4 py-2">
                <Skeleton className="h-11 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
                <Skeleton className="h-11 w-full rounded-xl" />
                <Skeleton className="h-20 w-full rounded-2xl" />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("partName")} required>Part name</FieldLabel>
                  <Input
                    id={fieldId("partName")}
                    value={draft.partName}
                    onChange={(event) => update("partName", event.target.value)}
                    placeholder="e.g. Body, Sleeve, Collar"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("partName"))}
                  />
                  <FieldErrorMessage message={errorOf("partName")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("description")}>Description</FieldLabel>
                  <Textarea
                    id={fieldId("description")}
                    value={draft.description}
                    onChange={(event) => update("description", event.target.value)}
                    placeholder="Input description"
                    rows={4}
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("description"))}
                  />
                  <FieldErrorMessage message={errorOf("description")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("sortOrder")} required>Sort order</FieldLabel>
                  <Input
                    id={fieldId("sortOrder")}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={draft.sortOrder}
                    onChange={(event) => update("sortOrder", event.target.value)}
                    placeholder="0"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("sortOrder"))}
                  />
                  <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                    Lists and pickers show the lowest number first, then by name.
                  </p>
                  <FieldErrorMessage message={errorOf("sortOrder")} />
                </div>
  
                <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                  <SwitchRow
                    id={fieldId("isRibPart")}
                    label="Rib Part"
                    hint="Reported as rib fabric."
                    checked={draft.isRibPart}
                    disabled={disabled}
                    onCheckedChange={(checked) => update("isRibPart", checked)}
                  />
                  <SwitchRow
                    id={fieldId("isCollarCuffPart")}
                    label="Collar-Cuff Part"
                    hint="Reported as collar / cuff fabric."
                    checked={draft.isCollarCuffPart}
                    disabled={disabled}
                    onCheckedChange={(checked) => update("isCollarCuffPart", checked)}
                  />
                  <SwitchRow
                    id={fieldId("isActive")}
                    label="Active"
                    hint="Active GMT parts can be picked in GMT costing, budget and booking."
                    checked={draft.isActive}
                    disabled={disabled}
                    onCheckedChange={(checked) => update("isActive", checked)}
                  />
                </div>
              </>
            )}
          </div>
        </ScrollArea>
      </fieldset>

      <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
          >
            {viewing ? "Close" : "Cancel"}
          </Button>
          {viewing && onEdit ? (
            <AppRecordViewActions
              onAddNew={onAddNew}
              onEdit={onEdit}
              editBlockedReason={editBlockedReason}
              disabled={loading}
              addNewClassName="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
              editClassName="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
            />
          ) : (
            <Button
              type="submit"
              disabled={disabled}
              className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
            >
              {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
              {mode === "create" ? "Save GMT part" : "Save changes"}
            </Button>
          )}
        </DialogFooter>
      </div>
    </form>
  )
}

export function GmtPartFormDialog({ open, ...form }: GmtPartFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] overflow-hidden p-0 sm:max-w-xl">
        <GmtPartForm {...form} />
      </DialogContent>
    </Dialog>
  )
}
