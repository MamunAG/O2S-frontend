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

import type { GmtCostScopeFormValues } from "../gmt-cost-scope.types"

type GmtCostScopeFormProps = {
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  values: GmtCostScopeFormValues
  onValuesChange: (values: GmtCostScopeFormValues) => void
  onOpenChange: (open: boolean) => void
  onSubmit: (values: GmtCostScopeFormValues) => void
}

type GmtCostScopeFormDialogProps = GmtCostScopeFormProps & { open: boolean }

type TextFieldName = "name" | "costDescription" | "sortOrder"

type FlagName = Exclude<keyof GmtCostScopeFormValues, TextFieldName>

type ValidationError = { field: TextFieldName; label: string; message: string }

// The backend GmtCostScopeValidator's required fields and lengths, in the form's order.
const TEXT_FIELDS: Array<{ name: TextFieldName; label: string; required?: boolean; maxLength: number }> = [
  { name: "name", label: "GMT cost scope name", required: true, maxLength: 150 },
  { name: "costDescription", label: "Description", maxLength: 500 },
]

// The API's sort order is a 32-bit integer.
const MAX_SORT_ORDER = 2147483647

const ROLES: Array<{ name: FlagName; label: string; hint: string }> = [
  { name: "isProcessCost", label: "Process cost", hint: "A fabric process (knitting, dyeing, washing): the fabric cost's process rows." },
  { name: "isGmtProcess", label: "Garment process", hint: "A garment process (cutting, sewing): the GMT wastage rows." },
  { name: "isOtherTypeCost", label: "Other cost", hint: "A cost such as CM, test or freight: the other cost rows." },
  { name: "isCommission", label: "Commission", hint: "The commission rows." },
]

function fieldId(name: keyof GmtCostScopeFormValues) {
  return `gmt-cost-scope-field-${name}`
}

/** One problem per field at most, in the form's order. */
function validateGmtCostScope(values: GmtCostScopeFormValues) {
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
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
    </div>
  )
}

/** Rendered only while the dialog is open, so each opening starts without validation messages. */
function GmtCostScopeForm({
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
}: GmtCostScopeFormProps) {
  // Problems show once a save was tried, and then follow what is typed.
  const [saveTried, setSaveTried] = useState(false)

  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create GMT cost scope" : mode === "edit" ? "Edit GMT cost scope" : "GMT cost scope details"
  const description =
    mode === "create"
      ? "Add a merchandising GMT cost scope master record."
      : "Update the selected merchandising GMT cost scope record."

  const errors = saveTried && !loading ? validateGmtCostScope(draft) : []
  const errorOf = (name: TextFieldName) => errors.find((entry) => entry.field === name)?.message

  function update<K extends keyof GmtCostScopeFormValues>(key: K, value: GmtCostScopeFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  function updateRole(name: FlagName, checked: boolean) {
    onValuesChange({
      ...draft,
      [name]: checked,
      // Only a commission can be a percentage.
      ...(name === "isCommission" && !checked ? { isCommissionPercentage: false } : {}),
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return

    const [firstError] = validateGmtCostScope(draft)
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
                <Skeleton className="h-28 w-full rounded-2xl" />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("name")} required>GMT cost scope name</FieldLabel>
                  <Input
                    id={fieldId("name")}
                    value={draft.name}
                    onChange={(event) => update("name", event.target.value)}
                    placeholder="Input GMT cost scope name"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("name"))}
                  />
                  <FieldErrorMessage message={errorOf("name")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("costDescription")}>Description</FieldLabel>
                  <Textarea
                    id={fieldId("costDescription")}
                    value={draft.costDescription}
                    onChange={(event) => update("costDescription", event.target.value)}
                    placeholder="Input description"
                    rows={4}
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("costDescription"))}
                  />
                  <FieldErrorMessage message={errorOf("costDescription")} />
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
  
                <div
                  role="group"
                  aria-labelledby="gmt-cost-scope-roles"
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3"
                >
                  <p id="gmt-cost-scope-roles" className="text-sm font-medium">Where it is used</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Turn on every place in GMT Costing and Budget that lists it. With none on, no picker shows it.
                  </p>
                  <div className="mt-4 space-y-4">
                    {ROLES.map((role) => (
                      <SwitchRow
                        key={role.name}
                        id={fieldId(role.name)}
                        label={role.label}
                        hint={role.hint}
                        checked={draft[role.name]}
                        disabled={disabled}
                        onCheckedChange={(checked) => updateRole(role.name, checked)}
                      />
                    ))}
                    <SwitchRow
                      id={fieldId("isCommissionPercentage")}
                      label="Commission as a percentage"
                      hint="Entered as a % of the FOB instead of a value. Only for a commission."
                      checked={draft.isCommissionPercentage}
                      disabled={disabled || !draft.isCommission}
                      onCheckedChange={(checked) => updateRole("isCommissionPercentage", checked)}
                    />
                  </div>
                </div>
  
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                  <SwitchRow
                    id={fieldId("isActive")}
                    label="Active"
                    hint="Active GMT cost scopes can be used in merchandising records."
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
              {mode === "create" ? "Save GMT cost scope" : "Save changes"}
            </Button>
          )}
        </DialogFooter>
      </div>
    </form>
  )
}

export function GmtCostScopeFormDialog({ open, ...form }: GmtCostScopeFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
        <GmtCostScopeForm {...form} />
      </DialogContent>
    </Dialog>
  )
}
