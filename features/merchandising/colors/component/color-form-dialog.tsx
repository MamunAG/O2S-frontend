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
import { useIsMobile } from "@/hooks/use-mobile"

import type { ColorFormValues } from "../color.types"
import { getSwatchColor, isValidHexColorCode, normalizeHexColorCode } from "../color-hex"

type ColorFormProps = {
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  values: ColorFormValues
  onValuesChange: (values: ColorFormValues) => void
  onOpenChange: (open: boolean) => void
  onSubmit: (values: ColorFormValues) => void
}

type ColorFormDialogProps = ColorFormProps & { open: boolean }

type TextFieldName = Exclude<keyof ColorFormValues, "isActive">

type ValidationError = { field: TextFieldName; label: string; message: string }

const MOBILE_MAX_SUMMARY_ERRORS = 3

// The backend ColorValidator's required fields and lengths, in the form's order.
const TEXT_FIELDS: Array<{ name: TextFieldName; label: string; required?: boolean; maxLength: number }> = [
  { name: "colorName", label: "Color name", required: true, maxLength: 100 },
  { name: "colorDisplayName", label: "Display name", maxLength: 100 },
  { name: "colorDescription", label: "Description", maxLength: 1000 },
  { name: "colorHexCode", label: "Hex color code", maxLength: 9 },
]

function fieldId(name: keyof ColorFormValues) {
  return `color-field-${name}`
}

/** One problem per field at most, in the form's order. */
function validateColor(values: ColorFormValues) {
  const errors: ValidationError[] = []

  for (const { name, label, required, maxLength } of TEXT_FIELDS) {
    const value = values[name].trim()

    if (required && !value) {
      errors.push({ field: name, label, message: `${label} is required.` })
    } else if (value.length > maxLength) {
      errors.push({ field: name, label, message: `${label} must be ${maxLength} characters or fewer.` })
    } else if (name === "colorHexCode" && value && !isValidHexColorCode(value)) {
      errors.push({ field: name, label, message: "Hex color code must be a valid 6-digit hex value." })
    }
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

/** Rendered only while the dialog is open, so each opening starts without validation messages. */
function ColorForm({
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
}: ColorFormProps) {
  const isMobile = useIsMobile()
  // Problems show once a save was tried, and then follow what is typed.
  const [saveTried, setSaveTried] = useState(false)

  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create color" : mode === "edit" ? "Edit color" : "Color details"
  const description =
    mode === "create"
      ? "Add a merchandising color master record."
      : "Update the selected merchandising color master record."

  const errors = saveTried && !loading ? validateColor(draft) : []
  const visibleErrors = isMobile ? errors.slice(0, MOBILE_MAX_SUMMARY_ERRORS) : errors
  const hiddenErrorCount = errors.length - visibleErrors.length
  const errorOf = (name: TextFieldName) => errors.find((entry) => entry.field === name)?.message

  function update<K extends keyof ColorFormValues>(key: K, value: ColorFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return

    const [firstError] = validateColor(draft)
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
    <form className="flex max-h-[95dvh] flex-col sm:max-h-[calc(100vh-2rem)]" noValidate onSubmit={handleSubmit}>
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
              {visibleErrors.map((entry) => (
                <li key={entry.field} className="flex gap-2">
                  <span className="shrink-0 font-medium">{entry.label}:</span>
                  <span className="min-w-0 flex-1">{entry.message}</span>
                </li>
              ))}
              {hiddenErrorCount > 0 ? <li className="font-medium">+{hiddenErrorCount} more</li> : null}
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
                <Skeleton className="h-11 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("colorName")} required>Color name</FieldLabel>
                  <Input
                    id={fieldId("colorName")}
                    value={draft.colorName}
                    onChange={(event) => update("colorName", event.target.value)}
                    placeholder="Input color name"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("colorName"))}
                  />
                  <FieldErrorMessage message={errorOf("colorName")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("colorDisplayName")}>Display name</FieldLabel>
                  <Input
                    id={fieldId("colorDisplayName")}
                    value={draft.colorDisplayName}
                    onChange={(event) => update("colorDisplayName", event.target.value)}
                    placeholder="Input color display name"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("colorDisplayName"))}
                  />
                  <FieldErrorMessage message={errorOf("colorDisplayName")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("colorDescription")}>Description</FieldLabel>
                  <Textarea
                    id={fieldId("colorDescription")}
                    value={draft.colorDescription}
                    onChange={(event) => update("colorDescription", event.target.value)}
                    placeholder="Input description"
                    rows={4}
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("colorDescription"))}
                  />
                  <FieldErrorMessage message={errorOf("colorDescription")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("colorHexCode")}>Hex color code</FieldLabel>
                  <div className="flex items-center gap-3">
                    <Input
                      id={fieldId("colorHexCode")}
                      value={draft.colorHexCode}
                      onChange={(event) => update("colorHexCode", event.target.value)}
                      placeholder="Input hex color code"
                      className="min-w-0 flex-1"
                      disabled={disabled}
                      aria-invalid={Boolean(errorOf("colorHexCode"))}
                    />
                    <label
                      htmlFor="colorHexCodePicker"
                      className="relative size-8 shrink-0 cursor-pointer rounded-full border border-slate-200 shadow-sm transition-transform hover:scale-105 dark:border-white/10"
                      style={{ backgroundColor: getSwatchColor(draft.colorHexCode) }}
                    >
                      <span className="sr-only">Pick a color</span>
                      <Input
                        id="colorHexCodePicker"
                        type="color"
                        aria-label="Pick a color"
                        value={getSwatchColor(draft.colorHexCode)}
                        onChange={(event) => update("colorHexCode", normalizeHexColorCode(event.target.value))}
                        className="sr-only"
                        disabled={disabled}
                      />
                    </label>
                  </div>
                  <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                    Optional. Use a 6-digit hex value such as #1E88E5.
                  </p>
                  <FieldErrorMessage message={errorOf("colorHexCode")} />
                </div>
  
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <FieldLabel htmlFor={fieldId("isActive")}>Active</FieldLabel>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Active colors are available for use in merchandising flows.
                      </p>
                    </div>
                    <Switch
                      id={fieldId("isActive")}
                      checked={draft.isActive}
                      onCheckedChange={(checked) => update("isActive", checked)}
                      disabled={disabled}
                    />
                  </div>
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
              {mode === "create" ? "Save color" : "Save changes"}
            </Button>
          )}
        </DialogFooter>
      </div>
    </form>
  )
}

export function ColorFormDialog({ open, ...form }: ColorFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
        <ColorForm {...form} />
      </DialogContent>
    </Dialog>
  )
}
