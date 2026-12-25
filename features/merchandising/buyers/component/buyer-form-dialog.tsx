"use client"

import { useState, type FormEvent, type ReactNode } from "react"
import { Loader2, FileText } from "lucide-react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppListPageLink } from "@/components/app-list-page-link"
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

import {
  commissionRateProblem,
  CommissionRateFields,
} from "@/features/merchandising/commission/component/commission-rate-fields"

import type { BuyerFormValues } from "../buyer.types"

type BuyerFormProps = {
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  values: BuyerFormValues
  onValuesChange: (values: BuyerFormValues) => void
  country: AppComboboxOption | null
  onCountryChange: (country: AppComboboxOption | null) => void
  loadCountryOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onOpenChange: (open: boolean) => void
  onSubmit: (values: BuyerFormValues) => void
}

type BuyerFormDialogProps = BuyerFormProps & { open: boolean }

type TextFieldName = Exclude<keyof BuyerFormValues, "countryId" | "isActive" | "commissionType" | "commissionRate" | "commissionPaidBy">

type ValidationError = { field: TextFieldName | "commissionRate"; label: string; message: string }

const MOBILE_MAX_SUMMARY_ERRORS = 3
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+$/

// The backend BuyerValidator's required fields and lengths, in the form's order.
const TEXT_FIELDS: Array<{ name: TextFieldName; label: string; required?: boolean; maxLength: number }> = [
  { name: "name", label: "Buyer name", required: true, maxLength: 150 },
  { name: "displayName", label: "Buyer display name", required: true, maxLength: 150 },
  { name: "contact", label: "Buyer contact", maxLength: 100 },
  { name: "email", label: "Buyer email", maxLength: 150 },
  { name: "address", label: "Buyer address", maxLength: 500 },
  { name: "remarks", label: "Remarks", maxLength: 1000 },
]

function fieldId(name: keyof BuyerFormValues) {
  return `buyer-field-${name}`
}

/** One problem per field at most, in the form's order. */
function validateBuyer(values: BuyerFormValues) {
  const errors: ValidationError[] = []

  for (const { name, label, required, maxLength } of TEXT_FIELDS) {
    const value = values[name].trim()

    if (required && !value) {
      errors.push({ field: name, label, message: `${label} is required.` })
    } else if (value.length > maxLength) {
      errors.push({ field: name, label, message: `${label} must be ${maxLength} characters or fewer.` })
    } else if (name === "email" && value && !EMAIL_PATTERN.test(value)) {
      errors.push({ field: name, label, message: "Please enter a valid email address." })
    }
  }

  const commissionProblem = commissionRateProblem(values)
  if (commissionProblem) errors.push({ field: "commissionRate", label: "Commission", message: commissionProblem })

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
function BuyerForm({
  loading,
  submitting,
  error,
  mode,
  onAddNew,
  onEdit,
  editBlockedReason,
  values: draft,
  onValuesChange,
  country,
  onCountryChange,
  loadCountryOptions,
  onOpenChange,
  onSubmit,
}: BuyerFormProps) {
  const isMobile = useIsMobile()
  const [countryOpen, setCountryOpen] = useState(false)
  // Problems show once a save was tried, and then follow what is typed.
  const [saveTried, setSaveTried] = useState(false)

  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create buyer" : mode === "edit" ? "Edit buyer" : "Buyer details"
  const description = mode === "create" ? "Add a buyer master record." : "Update the selected buyer master record."

  const errors = saveTried && !loading ? validateBuyer(draft) : []
  const visibleErrors = isMobile ? errors.slice(0, MOBILE_MAX_SUMMARY_ERRORS) : errors
  const hiddenErrorCount = errors.length - visibleErrors.length
  const errorOf = (name: ValidationError["field"]) => errors.find((entry) => entry.field === name)?.message

  function update<K extends keyof BuyerFormValues>(key: K, value: BuyerFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return

    const [firstError] = validateBuyer(draft)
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
    <form className="flex h-full max-h-[95dvh] flex-col sm:max-h-[calc(100vh-2rem)]" noValidate onSubmit={handleSubmit}>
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
                <Skeleton className="h-11 w-full rounded-xl" />
                <Skeleton className="h-11 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("name")} required>Buyer name</FieldLabel>
                  <Input
                    id={fieldId("name")}
                    value={draft.name}
                    onChange={(event) => update("name", event.target.value)}
                    placeholder="Input buyer name"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("name"))}
                  />
                  <FieldErrorMessage message={errorOf("name")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("displayName")} required>Buyer display name</FieldLabel>
                  <Input
                    id={fieldId("displayName")}
                    value={draft.displayName}
                    onChange={(event) => update("displayName", event.target.value)}
                    placeholder="Input buyer display name"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("displayName"))}
                  />
                  <FieldErrorMessage message={errorOf("displayName")} />
                </div>
  
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <FieldLabel htmlFor={fieldId("contact")}>Buyer contact</FieldLabel>
                    <Input
                      id={fieldId("contact")}
                      value={draft.contact}
                      onChange={(event) => update("contact", event.target.value)}
                      placeholder="Input buyer contact"
                      disabled={disabled}
                      aria-invalid={Boolean(errorOf("contact"))}
                    />
                    <FieldErrorMessage message={errorOf("contact")} />
                  </div>
  
                  <div className="space-y-2">
                    <FieldLabel htmlFor={fieldId("email")}>Buyer email</FieldLabel>
                    <Input
                      id={fieldId("email")}
                      value={draft.email}
                      onChange={(event) => update("email", event.target.value)}
                      type="email"
                      placeholder="buyer@example.com"
                      disabled={disabled}
                      aria-invalid={Boolean(errorOf("email"))}
                    />
                    <FieldErrorMessage message={errorOf("email")} />
                  </div>
                </div>
  
                <div className="space-y-2">
                  <div className="flex items-center gap-1">
                    <FieldLabel htmlFor={fieldId("countryId")}>Country</FieldLabel>
                    <AppListPageLink href="/app-config/data/countries" label="country" />
                  </div>
                  <AppCombobox
                    open={countryOpen}
                    onOpenChange={setCountryOpen}
                    value={country}
                    onValueChange={(option) => {
                      onCountryChange(option)
                      update("countryId", option?.value ?? "")
                      setCountryOpen(false)
                    }}
                    loadItems={loadCountryOptions}
                    initialLimit={10}
                    searchLimit={10}
                    inputProps={{ id: fieldId("countryId") }}
                    placeholder="Search country"
                    loadingMessage="Loading countries..."
                    emptyMessage="No countries match your search."
                    showClear={Boolean(draft.countryId)}
                    disabled={disabled}
                    inputClassName="w-full min-w-0"
                    contentClassName="rounded-lg"
                    header={
                      <div className="border-b border-slate-200/80 px-3 py-2.5 dark:border-white/10">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
                          Country
                        </p>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                          Search and select the buyer country.
                        </p>
                      </div>
                    }
                  />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("address")}>Buyer address</FieldLabel>
                  <Textarea
                    id={fieldId("address")}
                    value={draft.address}
                    onChange={(event) => update("address", event.target.value)}
                    placeholder="Input buyer address"
                    rows={4}
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("address"))}
                  />
                  <FieldErrorMessage message={errorOf("address")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("remarks")}>Remarks</FieldLabel>
                  <Textarea
                    id={fieldId("remarks")}
                    value={draft.remarks}
                    onChange={(event) => update("remarks", event.target.value)}
                    placeholder="Optional remarks"
                    rows={4}
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("remarks"))}
                  />
                  <FieldErrorMessage message={errorOf("remarks")} />
                </div>
  
                <div className="space-y-2">
                  <CommissionRateFields
                    idPrefix="buyer-field-"
                    values={{ commissionType: draft.commissionType, commissionRate: draft.commissionRate, commissionPaidBy: draft.commissionPaidBy }}
                    onChange={(next) => onValuesChange({ ...draft, ...next })}
                    disabled={disabled}
                    labelClassName="text-sm font-medium"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    বায়ারের কমিশন: ইনভয়েস মূল্যের শতাংশ বা প্রতি পিসে নির্দিষ্ট অঙ্ক; কে দেবে (বায়ার নাকি কোম্পানি)। কোনো জবে আলাদা রেট দেওয়া যায়।
                  </p>
                  <FieldErrorMessage message={errorOf("commissionRate")} />
                </div>
  
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <FieldLabel htmlFor={fieldId("isActive")}>Active</FieldLabel>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Active buyers can be used in merchandising records.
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
              {mode === "create" ? "Save buyer" : "Save changes"}
            </Button>
          )}
        </DialogFooter>
      </div>
    </form>
  )
}

export function BuyerFormDialog({ open, ...form }: BuyerFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent className="h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl p-0 sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-2xl sm:rounded-lg">
        <BuyerForm {...form} />
      </DialogContent>
    </Dialog>
  )
}
