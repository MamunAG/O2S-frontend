"use client"

import { useRef, useState, type FormEvent, type ReactNode } from "react"
import { Loader2, Upload, FileText } from "lucide-react"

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

import { MATERIAL_IMAGE_MAX_SIZE_LABEL } from "../material.constants"
import type { MaterialFormValues } from "../material.types"

type LoadOptions = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

type MaterialFormProps = {
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  values: MaterialFormValues
  onValuesChange: (values: MaterialFormValues) => void
  /** The unit and the group picked, kept next to `values`. */
  unit: AppComboboxOption | null
  onUnitChange: (option: AppComboboxOption | null) => void
  loadUnitOptions: LoadOptions
  materialGroup: AppComboboxOption | null
  onMaterialGroupChange: (option: AppComboboxOption | null) => void
  loadMaterialGroupOptions: LoadOptions
  imagePreviewUrl: string
  imageUploading: boolean
  onImageUpload: (file: File | null | undefined) => void
  onOpenChange: (open: boolean) => void
  onSubmit: (values: MaterialFormValues) => void
}

type MaterialFormDialogProps = MaterialFormProps & { open: boolean }

type TextFieldName = "name" | "code" | "description"

type ValidationError = { field: TextFieldName; label: string; message: string }

// The backend MaterialValidator's required fields and lengths, in the form's order.
const TEXT_FIELDS: Array<{ name: TextFieldName; label: string; required?: boolean; maxLength: number }> = [
  { name: "name", label: "Name", required: true, maxLength: 200 },
  { name: "code", label: "Code", maxLength: 50 },
  { name: "description", label: "Description", maxLength: 1000 },
]

function fieldId(name: keyof MaterialFormValues) {
  return `material-field-${name}`
}

/** One problem per field at most, in the form's order. */
function validateMaterial(values: MaterialFormValues) {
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
function MaterialForm({
  loading,
  submitting,
  error,
  mode,
  onAddNew,
  onEdit,
  editBlockedReason,
  values: draft,
  onValuesChange,
  unit,
  onUnitChange,
  loadUnitOptions,
  materialGroup,
  onMaterialGroupChange,
  loadMaterialGroupOptions,
  imagePreviewUrl,
  imageUploading,
  onImageUpload,
  onOpenChange,
  onSubmit,
}: MaterialFormProps) {
  // Problems show once a save was tried, and then follow what is typed.
  const [saveTried, setSaveTried] = useState(false)
  const [unitOpen, setUnitOpen] = useState(false)
  const [materialGroupOpen, setMaterialGroupOpen] = useState(false)
  const imageInputRef = useRef<HTMLInputElement | null>(null)

  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create material" : mode === "edit" ? "Edit material" : "Material details"
  const description =
    mode === "create"
      ? "Add a material master record."
      : "Update the selected material master record."

  const errors = saveTried && !loading ? validateMaterial(draft) : []
  const errorOf = (name: TextFieldName) => errors.find((entry) => entry.field === name)?.message

  function update<K extends keyof MaterialFormValues>(key: K, value: MaterialFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled || imageUploading) return

    const [firstError] = validateMaterial(draft)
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
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <FieldLabel htmlFor={fieldId("name")} required>Name</FieldLabel>
                    <Input
                      id={fieldId("name")}
                      value={draft.name}
                      onChange={(event) => update("name", event.target.value)}
                      placeholder="Input material name"
                      disabled={disabled}
                      aria-invalid={Boolean(errorOf("name"))}
                    />
                    <FieldErrorMessage message={errorOf("name")} />
                  </div>
  
                  <div className="space-y-2">
                    <FieldLabel htmlFor={fieldId("code")}>Code</FieldLabel>
                    <Input
                      id={fieldId("code")}
                      value={draft.code}
                      onChange={(event) => update("code", event.target.value)}
                      placeholder="MAT-001"
                      disabled={disabled}
                      aria-invalid={Boolean(errorOf("code"))}
                    />
                    <FieldErrorMessage message={errorOf("code")} />
                  </div>
                </div>
  
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <div className="flex items-center gap-1">
                      <FieldLabel htmlFor={fieldId("unitId")}>Unit</FieldLabel>
                      <AppListPageLink href="/app-config/data/units" label="unit" />
                    </div>
                    <AppCombobox
                      open={unitOpen}
                      onOpenChange={setUnitOpen}
                      value={unit}
                      onValueChange={(option) => {
                        onUnitChange(option)
                        update("unitId", option?.value ?? "")
                        setUnitOpen(false)
                      }}
                      loadItems={loadUnitOptions}
                      initialLimit={10}
                      searchLimit={10}
                      placeholder="Search unit"
                      emptyMessage="No units found."
                      showClear={Boolean(draft.unitId)}
                      disabled={disabled}
                      inputClassName="w-full min-w-0"
                      contentClassName="rounded-lg"
                      inputProps={{ id: fieldId("unitId") }}
                    />
                  </div>
  
                  <div className="space-y-2">
                    <div className="flex items-center gap-1">
                      <FieldLabel htmlFor={fieldId("materialGroupId")}>Material group</FieldLabel>
                      <AppListPageLink href="/app-config/data/material-groups" label="material group" />
                    </div>
                    <AppCombobox
                      open={materialGroupOpen}
                      onOpenChange={setMaterialGroupOpen}
                      value={materialGroup}
                      onValueChange={(option) => {
                        onMaterialGroupChange(option)
                        update("materialGroupId", option?.value ?? "")
                        setMaterialGroupOpen(false)
                      }}
                      loadItems={loadMaterialGroupOptions}
                      initialLimit={10}
                      searchLimit={10}
                      placeholder="Search material group"
                      emptyMessage="No material groups found."
                      showClear={Boolean(draft.materialGroupId)}
                      disabled={disabled}
                      inputClassName="w-full min-w-0"
                      contentClassName="rounded-lg"
                      inputProps={{ id: fieldId("materialGroupId") }}
                    />
                  </div>
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("description")}>Description</FieldLabel>
                  <Input
                    id={fieldId("description")}
                    value={draft.description}
                    onChange={(event) => update("description", event.target.value)}
                    placeholder="Input material description"
                    disabled={disabled}
                    aria-invalid={Boolean(errorOf("description"))}
                  />
                  <FieldErrorMessage message={errorOf("description")} />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel htmlFor={fieldId("imageId")}>Material image</FieldLabel>
                  <div className="flex flex-col gap-2 rounded-md border border-slate-200 p-2 dark:border-white/10">
                    {imagePreviewUrl ? (
                      <div className="flex h-32 items-center justify-center rounded-md bg-slate-50/70 dark:bg-white/3">
                        {/* eslint-disable-next-line @next/next/no-img-element -- O2S file URLs are not configured for next/image */}
                        <img src={imagePreviewUrl} alt="Uploaded material preview" className="h-full w-auto max-w-full rounded object-contain" />
                      </div>
                    ) : (
                      <div className="flex h-32 items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-white/3 dark:text-slate-400">
                        No image uploaded yet.
                      </div>
                    )}
  
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full rounded-xl"
                      onClick={() => imageInputRef.current?.click()}
                      disabled={imageUploading || disabled}
                    >
                      {imageUploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                      Upload image
                    </Button>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Max file size {MATERIAL_IMAGE_MAX_SIZE_LABEL}.</p>
                  </div>
  
                  <input
                    id={fieldId("imageId")}
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                      onImageUpload(event.currentTarget.files?.[0])
                      event.currentTarget.value = ""
                    }}
                  />
                </div>
  
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <FieldLabel htmlFor={fieldId("isActive")}>Active</FieldLabel>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Active materials can be used in other application records.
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
              disabled={disabled || imageUploading}
              className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
            >
              {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
              {mode === "create" ? "Save material" : "Save changes"}
            </Button>
          )}
        </DialogFooter>
      </div>
    </form>
  )
}

export function MaterialFormDialog({ open, ...form }: MaterialFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-2xl">
        <MaterialForm {...form} />
      </DialogContent>
    </Dialog>
  )
}
