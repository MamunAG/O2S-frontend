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

import type { FabricSourceFormValues } from "../fabric-source.types"

type FabricSourceFormProps = {
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  values: FabricSourceFormValues
  onValuesChange: (values: FabricSourceFormValues) => void
  onOpenChange: (open: boolean) => void
  onSubmit: (values: FabricSourceFormValues) => void
}

type FabricSourceFormDialogProps = FabricSourceFormProps & { open: boolean }

type ValidationError = { field: "name"; label: string; message: string }

// The backend FabricSourceValidator: name required, at most 150 characters.
const NAME_MAX_LENGTH = 150

// R16 footer buttons; R30: one fixed width on desktop (Save carries the save icon, so 80px).
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"

function fieldId(name: keyof FabricSourceFormValues) {
  return `fabric-source-field-${name}`
}

function validateFabricSource(values: FabricSourceFormValues) {
  const errors: ValidationError[] = []
  const name = values.name.trim()

  if (!name) {
    errors.push({ field: "name", label: "Fabric source", message: "Fabric source is required." })
  } else if (name.length > NAME_MAX_LENGTH) {
    errors.push({ field: "name", label: "Fabric source", message: `Fabric source must be ${NAME_MAX_LENGTH} characters or fewer.` })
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

/** Rendered only while the dialog is open, so each opening starts without validation messages. */
function FabricSourceForm({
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
}: FabricSourceFormProps) {
  // Problems show once a save was tried, and then follow what is typed.
  const [saveTried, setSaveTried] = useState(false)

  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create fabric source" : mode === "edit" ? "Edit fabric source" : "Fabric source details"
  const description =
    mode === "create"
      ? "বাজেট ও বুকিং-এ ফ্যাব্রিক কোথা থেকে আসবে (ইন-হাউস, লোকাল পারচেজ, ইমপোর্ট …) তা যোগ করুন।"
      : "নির্বাচিত ফ্যাব্রিক সোর্সটি পরিবর্তন করুন।"

  const errors = saveTried && !loading ? validateFabricSource(draft) : []
  const nameError = errors.find((entry) => entry.field === "name")?.message

  function update<K extends keyof FabricSourceFormValues>(key: K, value: FabricSourceFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return

    const [firstError] = validateFabricSource(draft)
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
                <Skeleton className="h-16 w-full rounded-2xl" />
              </div>
            ) : (
              <>
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel htmlFor={fieldId("name")} required>Fabric source</FieldLabel>
                  <Input
                    id={fieldId("name")}
                    value={draft.name}
                    onChange={(event) => update("name", event.target.value)}
                    placeholder="e.g. In-house, Local purchase, Import"
                    maxLength={NAME_MAX_LENGTH}
                    disabled={disabled}
                    aria-invalid={Boolean(nameError)}
                  />
                  {nameError ? <p className="text-[11px] leading-5 text-red-600 dark:text-red-300">{nameError}</p> : null}
                </div>
  
                <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                  <div className="min-w-0 space-y-0.5">
                    <FieldLabel htmlFor={fieldId("isActive")}>Active</FieldLabel>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      সক্রিয় ফ্যাব্রিক সোর্সই GMT বাজেট ও বুকিং-এ বেছে নেওয়া যায়।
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

export function FabricSourceFormDialog({ open, ...form }: FabricSourceFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] overflow-hidden p-0 sm:max-w-md">
        <FabricSourceForm {...form} />
      </DialogContent>
    </Dialog>
  )
}
