"use client"

import { useState, type FormEvent, type ReactNode } from "react"
import { FileText, Loader2 } from "lucide-react"

import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppCombobox, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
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
import { Textarea } from "@/components/ui/textarea"

import type { TechnicalSheetFormValues } from "../technical-sheet.types"
import type { OptionLoader, StyleOptionLoader } from "./active-technical-sheets-section"

type TechnicalSheetFormProps = {
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  values: TechnicalSheetFormValues
  onValuesChange: (values: TechnicalSheetFormValues) => void
  /** The buyer and the style picked, kept next to `values`. */
  buyer: AppComboboxOption | null
  onBuyerChange: (option: AppComboboxOption | null) => void
  style: AppComboboxOption | null
  onStyleChange: (option: AppComboboxOption | null) => void
  loadBuyerOptions: OptionLoader
  loadStyleOptions: StyleOptionLoader
  onOpenChange: (open: boolean) => void
  onSubmit: (values: TechnicalSheetFormValues) => void
}

type TechnicalSheetFormDialogProps = TechnicalSheetFormProps & { open: boolean }

type TextFieldName = "technicalSheetNo" | "bodyGsm" | "neckGsm" | "sizeName" | "remarks"

type ValidationError = { field: TextFieldName; label: string; message: string }

// The backend TechnicalSheetValidator's required field and lengths, in the form's order.
const TEXT_FIELDS: Array<{ name: TextFieldName; label: string; required?: boolean; maxLength: number }> = [
  { name: "technicalSheetNo", label: "Technical sheet no", required: true, maxLength: 100 },
  { name: "bodyGsm", label: "Body GSM", maxLength: 50 },
  { name: "neckGsm", label: "Neck GSM", maxLength: 50 },
  { name: "sizeName", label: "Sizes", maxLength: 500 },
  { name: "remarks", label: "Remarks", maxLength: 1000 },
]

const MAX_LENGTH = Object.fromEntries(TEXT_FIELDS.map((field) => [field.name, field.maxLength])) as Record<TextFieldName, number>

// R16 footer buttons; R30: one fixed width on desktop (Save carries the save icon, so 80px).
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"

function fieldId(name: keyof TechnicalSheetFormValues) {
  return `technical-sheet-field-${name}`
}

/** One problem per field at most, in the form's order. */
function validateTechnicalSheet(values: TechnicalSheetFormValues) {
  const errors: ValidationError[] = []

  for (const { name, label, required, maxLength } of TEXT_FIELDS) {
    const value = values[name].trim()

    if (required && !value) {
      errors.push({ field: name, label, message: `${label} is required.` })
    } else if (value.length > maxLength) {
      errors.push({ field: name, label, message: `${label} must be ${maxLength} characters or fewer.` })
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
function TechnicalSheetForm({
  loading,
  submitting,
  error,
  mode,
  onAddNew,
  onEdit,
  editBlockedReason,
  values: draft,
  onValuesChange,
  buyer,
  onBuyerChange,
  style,
  onStyleChange,
  loadBuyerOptions,
  loadStyleOptions,
  onOpenChange,
  onSubmit,
}: TechnicalSheetFormProps) {
  // Problems show once a save was tried, and then follow what is typed.
  const [saveTried, setSaveTried] = useState(false)
  const [buyerOpen, setBuyerOpen] = useState(false)
  const [styleOpen, setStyleOpen] = useState(false)

  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create technical sheet" : mode === "edit" ? "Edit technical sheet" : "Technical sheet details"
  const description =
    mode === "create"
      ? "একটি বায়ারের স্টাইলের টেকনিক্যাল শিট যোগ করুন; GMT কস্টিং ও বাজেট এটি বেছে নেয়।"
      : "নির্বাচিত টেকনিক্যাল শিটটি পরিবর্তন করুন।"

  const errors = saveTried && !loading ? validateTechnicalSheet(draft) : []
  const errorOf = (name: TextFieldName) => errors.find((entry) => entry.field === name)?.message
  const buyerId = draft.buyerId

  function update<K extends keyof TechnicalSheetFormValues>(key: K, value: TechnicalSheetFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return

    const [firstError] = validateTechnicalSheet(draft)
    if (!firstError) {
      onSubmit(draft)
      return
    }

    setSaveTried(true)
    const input = document.getElementById(fieldId(firstError.field))
    input?.focus({ preventScroll: true })
    input?.scrollIntoView({ behavior: "smooth", block: "center" })
  }

  function textField(name: Exclude<TextFieldName, "remarks">, label: string, placeholder: string, required = false) {
    return (
      <div className="min-w-0 space-y-0.5">
        <FieldLabel htmlFor={fieldId(name)} required={required}>{label}</FieldLabel>
        <Input
          id={fieldId(name)}
          value={draft[name]}
          onChange={(event) => update(name, event.target.value)}
          placeholder={placeholder}
          maxLength={MAX_LENGTH[name]}
          disabled={disabled}
          aria-invalid={Boolean(errorOf(name))}
        />
        <FieldErrorMessage message={errorOf(name)} />
      </div>
    )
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
                <Skeleton className="h-11 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-2xl" />
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  {textField("technicalSheetNo", "Technical sheet no", "Input sheet no", true)}
  
                  <div className="min-w-0 space-y-0.5">
                    <FieldLabel htmlFor={fieldId("technicalDate")}>Date</FieldLabel>
                    <AppDatePicker
                      id={fieldId("technicalDate")}
                      value={draft.technicalDate}
                      onValueChange={(technicalDate) => update("technicalDate", technicalDate)}
                      placeholder="Pick a date"
                      disabled={disabled}
                      className="w-full"
                    />
                  </div>
  
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1">
                      <FieldLabel htmlFor={fieldId("buyerId")}>Buyer</FieldLabel>
                      <AppListPageLink href="/merchandising/masters/buyers" label="buyer" />
                    </div>
                    <AppCombobox
                      open={buyerOpen}
                      onOpenChange={setBuyerOpen}
                      value={buyer}
                      onValueChange={(option) => {
                        onBuyerChange(option)
                        // the style must be the buyer's, so a new buyer clears it
                        if ((option?.value ?? "") !== draft.buyerId) onStyleChange(null)
                        onValuesChange({
                          ...draft,
                          buyerId: option?.value ?? "",
                          styleId: (option?.value ?? "") === draft.buyerId ? draft.styleId : "",
                        })
                        setBuyerOpen(false)
                      }}
                      loadItems={loadBuyerOptions}
                      initialLimit={10}
                      searchLimit={10}
                      placeholder="Search buyer"
                      emptyMessage="No buyers found."
                      showClear={Boolean(draft.buyerId)}
                      disabled={disabled}
                      inputClassName="w-full min-w-0"
                      inputProps={{ id: fieldId("buyerId") }}
                    />
                  </div>
  
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1">
                      <FieldLabel htmlFor={fieldId("styleId")}>Style</FieldLabel>
                      <AppListPageLink href="/merchandising/masters/styles" label="style" />
                    </div>
                    <AppCombobox
                      // a new buyer is a new style list
                      key={buyerId || "all-buyers"}
                      open={styleOpen}
                      onOpenChange={setStyleOpen}
                      value={style}
                      onValueChange={(option) => {
                        onStyleChange(option)
                        update("styleId", option?.value ?? "")
                        setStyleOpen(false)
                      }}
                      loadItems={(params) => loadStyleOptions(params, buyerId || undefined)}
                      initialLimit={10}
                      searchLimit={10}
                      placeholder={buyerId ? "Search the buyer's styles" : "Search style"}
                      emptyMessage="No styles found."
                      showClear={Boolean(draft.styleId)}
                      disabled={disabled}
                      inputClassName="w-full min-w-0"
                      inputProps={{ id: fieldId("styleId") }}
                    />
                  </div>
  
                  {textField("bodyGsm", "Body GSM", "e.g. 180")}
                  {textField("neckGsm", "Neck GSM", "e.g. 220")}
                </div>
  
                {textField("sizeName", "Sizes", "e.g. S, M, L, XL")}
  
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel htmlFor={fieldId("remarks")}>Remarks</FieldLabel>
                  <Textarea
                    id={fieldId("remarks")}
                    value={draft.remarks}
                    onChange={(event) => update("remarks", event.target.value)}
                    placeholder="Input remarks"
                    rows={4}
                    maxLength={MAX_LENGTH.remarks}
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("remarks"))}
                  />
                  <FieldErrorMessage message={errorOf("remarks")} />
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

export function TechnicalSheetFormDialog({ open, ...form }: TechnicalSheetFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] overflow-hidden p-0 sm:max-w-2xl">
        <TechnicalSheetForm {...form} />
      </DialogContent>
    </Dialog>
  )
}
