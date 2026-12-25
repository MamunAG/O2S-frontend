"use client"

import { useState, type FormEvent, type ReactNode } from "react"
import { FileText, Loader2 } from "lucide-react"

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

import type { SpecialTreatmentFormValues } from "../special-treatment.types"

type SpecialTreatmentFormProps = {
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  values: SpecialTreatmentFormValues
  onValuesChange: (values: SpecialTreatmentFormValues) => void
  onOpenChange: (open: boolean) => void
  onSubmit: (values: SpecialTreatmentFormValues) => void
}

type SpecialTreatmentFormDialogProps = SpecialTreatmentFormProps & { open: boolean }

type FieldName = "treatment" | "code" | "sortOrder"

type ValidationError = { field: FieldName; label: string; message: string }

// The backend SpecialTreatmentValidator: treatment required (≤ 200), code ≤ 50, sort order 0 or more.
const TREATMENT_MAX_LENGTH = 200
const CODE_MAX_LENGTH = 50
// The API's sort order is a 32-bit integer.
const MAX_SORT_ORDER = 2147483647

// R16 footer buttons; R30: one fixed width on desktop (Save carries the save icon, so 80px).
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"

function fieldId(name: keyof SpecialTreatmentFormValues) {
  return `special-treatment-field-${name}`
}

/** One problem per field at most, in the form's order. */
function validateSpecialTreatment(values: SpecialTreatmentFormValues) {
  const errors: ValidationError[] = []
  const treatment = values.treatment.trim()
  const code = values.code.trim()
  const sortOrder = values.sortOrder.trim()

  if (!treatment) {
    errors.push({ field: "treatment", label: "Treatment", message: "Treatment is required." })
  } else if (treatment.length > TREATMENT_MAX_LENGTH) {
    errors.push({ field: "treatment", label: "Treatment", message: `Treatment must be ${TREATMENT_MAX_LENGTH} characters or fewer.` })
  }

  if (code.length > CODE_MAX_LENGTH) {
    errors.push({ field: "code", label: "Code", message: `Code must be ${CODE_MAX_LENGTH} characters or fewer.` })
  }

  if (sortOrder && (!/^\d+$/.test(sortOrder) || Number(sortOrder) > MAX_SORT_ORDER)) {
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
    <label htmlFor={htmlFor} className="block text-sm font-medium">
      {children}
      {required ? <span className="text-destructive"> *</span> : null}
    </label>
  )
}

function FieldErrorMessage({ message }: { message?: string }) {
  if (!message) return null

  return <p className="text-[11px] leading-5 text-red-600 dark:text-red-300">{message}</p>
}

/** Rendered only while the dialog is open, so each opening starts without validation messages. */
function SpecialTreatmentForm({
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
}: SpecialTreatmentFormProps) {
  // Problems show once a save was tried, and then follow what is typed.
  const [saveTried, setSaveTried] = useState(false)

  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create special treatment" : mode === "edit" ? "Edit special treatment" : "Special treatment details"
  const description =
    mode === "create"
      ? "GMT বাজেটে বেছে নেওয়ার জন্য একটি স্পেশাল ট্রিটমেন্ট (ওয়াশ, প্রিন্ট …) যোগ করুন।"
      : "নির্বাচিত স্পেশাল ট্রিটমেন্টটি পরিবর্তন করুন।"

  const errors = saveTried && !loading ? validateSpecialTreatment(draft) : []
  const errorOf = (name: FieldName) => errors.find((entry) => entry.field === name)?.message

  function update<K extends keyof SpecialTreatmentFormValues>(key: K, value: SpecialTreatmentFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return

    const [firstError] = validateSpecialTreatment(draft)
    if (!firstError) {
      onSubmit(draft)
      return
    }

    setSaveTried(true)
    document.getElementById(fieldId(firstError.field))?.focus({ preventScroll: true })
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
      </div>

      {/* R32: view mode disables every control in the body. */}
      <fieldset disabled={viewing} className="contents">
        <ScrollArea
          className="min-h-0 w-full min-w-0 max-w-full flex-1"
          viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
        >
          <div className="space-y-4 px-6 py-5">
            {loading ? (
              <div className="space-y-4 py-2">
                <Skeleton className="h-11 w-full rounded-xl" />
                <Skeleton className="h-11 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-2xl" />
              </div>
            ) : (
              <>
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel htmlFor={fieldId("treatment")} required>Treatment</FieldLabel>
                  <Input
                    id={fieldId("treatment")}
                    value={draft.treatment}
                    onChange={(event) => update("treatment", event.target.value)}
                    placeholder="e.g. Enzyme wash, Peach finish"
                    maxLength={TREATMENT_MAX_LENGTH}
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("treatment"))}
                  />
                  <FieldErrorMessage message={errorOf("treatment")} />
                </div>
  
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-0.5">
                    <FieldLabel htmlFor={fieldId("code")}>Code</FieldLabel>
                    <Input
                      id={fieldId("code")}
                      value={draft.code}
                      onChange={(event) => update("code", event.target.value)}
                      placeholder="Input code"
                      maxLength={CODE_MAX_LENGTH}
                      disabled={disabled}
                      aria-invalid={Boolean(errorOf("code"))}
                    />
                    <FieldErrorMessage message={errorOf("code")} />
                  </div>
  
                  <div className="min-w-0 space-y-0.5">
                    <FieldLabel htmlFor={fieldId("sortOrder")}>Sort order</FieldLabel>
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
                    <FieldErrorMessage message={errorOf("sortOrder")} />
                  </div>
                </div>
  
                <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                  <div className="min-w-0 space-y-0.5">
                    <FieldLabel htmlFor={fieldId("isActive")}>Active</FieldLabel>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      সক্রিয় স্পেশাল ট্রিটমেন্টই GMT বাজেটে বেছে নেওয়া যায়।
                    </p>
                  </div>
                  <Switch
                    id={fieldId("isActive")}
                    className="shrink-0"
                    checked={draft.isActive}
                    onCheckedChange={(checked) => update("isActive", checked)}
                    disabled={disabled}
                  />
                </div>
              </>
            )}
          </div>
        </ScrollArea>
      </fieldset>

      <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className={CANCEL_BUTTON_CLASS}>
            {viewing ? "Close" : "Cancel"}
          </Button>
          {viewing && onEdit ? (
            <AppRecordViewActions
              onAddNew={onAddNew}
              onEdit={onEdit}
              editBlockedReason={editBlockedReason}
              disabled={loading}
              addNewClassName="size-4 animate-spin sm:size-3.5 sm:w-20"
              editClassName="size-4 animate-spin sm:size-3.5 sm:w-20"
            />
          ) : (
            <Button type="submit" disabled={disabled} className={SAVE_BUTTON_CLASS}>
              {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5 sm:w-20" /> : <FileText className="size-4 sm:size-3.5" />}
              {mode === "create" ? "Save" : "Update"}
            </Button>
          )}
        </DialogFooter>
      </div>
    </form>
  )
}

export function SpecialTreatmentFormDialog({ open, ...form }: SpecialTreatmentFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] overflow-hidden p-0 sm:max-w-md">
        <SpecialTreatmentForm {...form} />
      </DialogContent>
    </Dialog>
  )
}
