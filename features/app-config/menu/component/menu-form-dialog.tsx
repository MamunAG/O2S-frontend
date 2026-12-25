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

import type { MenuFormValues } from "../menu.types"

type MenuFormProps = {
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  values: MenuFormValues
  onValuesChange: (values: MenuFormValues) => void
  /** The module picked, kept next to `values`. */
  moduleOption: AppComboboxOption | null
  onModuleOptionChange: (option: AppComboboxOption | null) => void
  loadModuleOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onOpenChange: (open: boolean) => void
  onSubmit: (values: MenuFormValues) => void
}

type MenuFormDialogProps = MenuFormProps & { open: boolean }

type TextFieldName = "menuName"

type FieldName = TextFieldName | "moduleId" | "displayOrder"

type ValidationError = { field: FieldName; label: string; message: string }

// The backend MenuValidator's required fields and lengths, in the form's order.
const TEXT_FIELDS: Array<{ name: TextFieldName; label: string; required?: boolean; maxLength: number }> = [
  { name: "menuName", label: "Menu name", required: true, maxLength: 150 },
]

// The API's serial no is a 32-bit integer.
const MAX_DISPLAY_ORDER = 2147483647

function fieldId(name: keyof MenuFormValues) {
  return `menu-field-${name}`
}

/** One problem per field at most, in the form's order. */
function validateMenu(values: MenuFormValues) {
  const errors: ValidationError[] = []

  for (const { name, label, required, maxLength } of TEXT_FIELDS) {
    const value = values[name].trim()

    if (required && !value) {
      errors.push({ field: name, label, message: `${label} is required.` })
    } else if (value.length > maxLength) {
      errors.push({ field: name, label, message: `${label} must be ${maxLength} characters or fewer.` })
    }
  }

  // Listed first: the form's first field.
  if (!values.moduleId) {
    errors.unshift({ field: "moduleId", label: "Module", message: "Module is required." })
  }

  const displayOrder = values.displayOrder.trim()
  if (displayOrder && (!/^[0-9]+$/.test(displayOrder) || Number(displayOrder) > MAX_DISPLAY_ORDER)) {
    errors.push({ field: "displayOrder", label: "Display order", message: "Display order must be a whole number, 0 or more." })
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
function MenuForm({
  loading,
  submitting,
  error,
  mode,
  onAddNew,
  onEdit,
  editBlockedReason,
  values: draft,
  onValuesChange,
  moduleOption,
  onModuleOptionChange,
  loadModuleOptions,
  onOpenChange,
  onSubmit,
}: MenuFormProps) {
  // Problems show once a save was tried, and then follow what is typed.
  const [saveTried, setSaveTried] = useState(false)
  const [moduleOpen, setModuleOpen] = useState(false)

  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create menu" : mode === "edit" ? "Edit menu" : "Menu details"
  const description =
    mode === "create"
      ? "Add a menu master record."
      : "Update the selected menu master record."

  const errors = saveTried && !loading ? validateMenu(draft) : []
  const errorOf = (name: FieldName) => errors.find((entry) => entry.field === name)?.message

  function update<K extends keyof MenuFormValues>(key: K, value: MenuFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return

    const [firstError] = validateMenu(draft)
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
                  <div className="flex items-center gap-1">
                    <FieldLabel htmlFor={fieldId("moduleId")} required>Module</FieldLabel>
                    <AppListPageLink href="/app-config/core/module-entry" label="module" />
                  </div>
                  <AppCombobox
                    open={moduleOpen}
                    onOpenChange={setModuleOpen}
                    value={moduleOption}
                    onValueChange={(option) => {
                      onModuleOptionChange(option)
                      update("moduleId", option?.value ?? "")
                      setModuleOpen(false)
                    }}
                    loadItems={loadModuleOptions}
                    initialLimit={10}
                    searchLimit={10}
                    placeholder="Select a module"
                    emptyMessage="No modules found."
                    showClear={Boolean(draft.moduleId)}
                    disabled={disabled}
                    inputClassName="w-full min-w-0"
                    contentClassName="rounded-lg"
                    inputProps={{ id: fieldId("moduleId"), "aria-invalid": Boolean(errorOf("moduleId")) }}
                  />
                  <FieldErrorMessage message={errorOf("moduleId")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("menuName")} required>Menu name</FieldLabel>
                  <Input
                    id={fieldId("menuName")}
                    value={draft.menuName}
                    onChange={(event) => update("menuName", event.target.value)}
                    placeholder="Dashboard"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("menuName"))}
                  />
                  <FieldErrorMessage message={errorOf("menuName")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("displayOrder")}>Display order</FieldLabel>
                  <Input
                    id={fieldId("displayOrder")}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={draft.displayOrder}
                    onChange={(event) => update("displayOrder", event.target.value)}
                    placeholder="0"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("displayOrder"))}
                  />
                  <FieldErrorMessage message={errorOf("displayOrder")} />
                </div>
  
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <FieldLabel htmlFor={fieldId("isActive")}>Active</FieldLabel>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Active menus are visible in the application.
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
              {mode === "create" ? "Save menu" : "Save changes"}
            </Button>
          )}
        </DialogFooter>
      </div>
    </form>
  )
}

export function MenuFormDialog({ open, ...form }: MenuFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
        <MenuForm {...form} />
      </DialogContent>
    </Dialog>
  )
}
