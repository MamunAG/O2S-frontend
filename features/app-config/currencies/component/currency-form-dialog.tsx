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

import type { CurrencyFormValues } from "../currency.types"

type CurrencyFormProps = {
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  values: CurrencyFormValues
  onValuesChange: (values: CurrencyFormValues) => void
  onOpenChange: (open: boolean) => void
  onSubmit: (values: CurrencyFormValues) => void
}

type CurrencyFormDialogProps = CurrencyFormProps & { open: boolean }

type TextFieldName = "currencyName" | "currencyCode" | "symbol"

type FieldName = TextFieldName | "rate"

type ValidationError = { field: FieldName; label: string; message: string }

// The backend CurrencyValidator's required fields and lengths, in the form's order.
const TEXT_FIELDS: Array<{ name: TextFieldName; label: string; required?: boolean; maxLength: number }> = [
  { name: "currencyName", label: "Currency name", required: true, maxLength: 100 },
  { name: "currencyCode", label: "Currency code", required: true, maxLength: 10 },
  { name: "symbol", label: "Symbol", required: true, maxLength: 10 },
]

function fieldId(name: keyof CurrencyFormValues) {
  return `currency-field-${name}`
}

/** One problem per field at most, in the form's order. */
function validateCurrency(values: CurrencyFormValues) {
  const errors: ValidationError[] = []

  for (const { name, label, required, maxLength } of TEXT_FIELDS) {
    const value = values[name].trim()

    if (required && !value) {
      errors.push({ field: name, label, message: `${label} is required.` })
    } else if (value.length > maxLength) {
      errors.push({ field: name, label, message: `${label} must be ${maxLength} characters or fewer.` })
    }
  }

  const rate = values.rate.trim()
  if (!rate) {
    errors.push({ field: "rate", label: "Exchange rate", message: "Exchange rate is required." })
  } else if (!Number.isFinite(Number(rate)) || Number(rate) <= 0) {
    errors.push({ field: "rate", label: "Exchange rate", message: "Exchange rate must be greater than 0." })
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
function CurrencyForm({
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
}: CurrencyFormProps) {
  // Problems show once a save was tried, and then follow what is typed.
  const [saveTried, setSaveTried] = useState(false)

  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create currency" : mode === "edit" ? "Edit currency" : "Currency details"
  const description =
    mode === "create"
      ? "Add a currency master record."
      : "Update the selected currency master record."

  const errors = saveTried && !loading ? validateCurrency(draft) : []
  const errorOf = (name: FieldName) => errors.find((entry) => entry.field === name)?.message

  function update<K extends keyof CurrencyFormValues>(key: K, value: CurrencyFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return

    const [firstError] = validateCurrency(draft)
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
                <Skeleton className="h-11 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("currencyName")} required>Currency name</FieldLabel>
                  <Input
                    id={fieldId("currencyName")}
                    value={draft.currencyName}
                    onChange={(event) => update("currencyName", event.target.value)}
                    placeholder="Input currency name"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("currencyName"))}
                  />
                  <FieldErrorMessage message={errorOf("currencyName")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("currencyCode")} required>Currency code</FieldLabel>
                  <Input
                    id={fieldId("currencyCode")}
                    value={draft.currencyCode}
                    onChange={(event) => update("currencyCode", event.target.value)}
                    placeholder="Input currency code"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("currencyCode"))}
                  />
                  <FieldErrorMessage message={errorOf("currencyCode")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("rate")} required>Exchange rate</FieldLabel>
                  <Input
                    id={fieldId("rate")}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={draft.rate}
                    onChange={(event) => update("rate", event.target.value)}
                    placeholder="Input exchange rate"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("rate"))}
                  />
                  <FieldErrorMessage message={errorOf("rate")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("symbol")} required>Symbol</FieldLabel>
                  <Input
                    id={fieldId("symbol")}
                    value={draft.symbol}
                    onChange={(event) => update("symbol", event.target.value)}
                    placeholder="Input symbol"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("symbol"))}
                  />
                  <FieldErrorMessage message={errorOf("symbol")} />
                </div>
  
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <FieldLabel htmlFor={fieldId("isDefault")}>Default</FieldLabel>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Mark as the default currency.
                      </p>
                    </div>
                    <Switch
                      id={fieldId("isDefault")}
                      checked={draft.isDefault}
                      onCheckedChange={(checked) => update("isDefault", checked)}
                      disabled={disabled}
                    />
                  </div>
                </div>
  
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <FieldLabel htmlFor={fieldId("isActive")}>Active</FieldLabel>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Active currencies are available across app configuration flows.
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
              {mode === "create" ? "Save currency" : "Save changes"}
            </Button>
          )}
        </DialogFooter>
      </div>
    </form>
  )
}

export function CurrencyFormDialog({ open, ...form }: CurrencyFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
        <CurrencyForm {...form} />
      </DialogContent>
    </Dialog>
  )
}
