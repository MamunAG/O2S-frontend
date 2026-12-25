"use client"

import type { ReactNode } from "react"
import { Loader2, FileText } from "lucide-react"

import { AppDatePicker } from "@/components/app-date-picker"
import { AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppSelect } from "@/components/app-select"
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
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

// The HR dialogs' shared look (R16, R25, R30): compact header / footer bars, full-size buttons on a phone only, one
// width for Cancel and the main button on desktop, a body that scrolls inside a block of the dialog's width.
// R30's width: the footer's buttons sit in equal grid columns as wide as the longest label (at least 80px), so
// "Save salary structure" fits and Cancel matches it (a fixed sm:w-20 cut the longer labels off).
export const HR_DIALOG_FORM_CLASS = "flex max-h-[95dvh] flex-col sm:max-h-[calc(100vh-2rem)]"
export const HR_DIALOG_HEADER_CLASS = "border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10"
export const HR_DIALOG_ERROR_CLASS =
  "mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
export const HR_DIALOG_FOOTER_CLASS = "border-t border-slate-200/70 px-6 py-2 dark:border-white/10"
/** On `DialogFooter` / `AlertDialogFooter`: from `sm` up, equal columns as wide as the longest button. */
export const HR_DIALOG_BUTTONS_CLASS = "sm:ml-auto sm:grid sm:w-fit sm:auto-cols-fr sm:grid-flow-col"
export const HR_CANCEL_BUTTON_CLASS =
  "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:w-full sm:min-w-20 sm:px-3 sm:text-xs/relaxed"
export const HR_SAVE_BUTTON_CLASS =
  "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:w-full sm:min-w-20 sm:px-3 sm:text-xs/relaxed"
export const HR_SCROLL_AREA_CLASS = "min-h-0 w-full min-w-0 max-w-full flex-1"
export const HR_SCROLL_VIEWPORT_CLASS =
  "overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
export const HR_FIELD_LABEL_CLASS = "block text-sm font-medium"

export type HrFormValue = string | number | boolean | File | null | undefined
export type HrFormValues = Record<string, HrFormValue>
export type HrFormField = {
  name: string
  label: string
  kind?:
    | "text"
    | "number"
    | "date"
    | "time"
    | "datetime-local"
    | "textarea"
    | "select"
    | "switch"
    | "file"
  required?: boolean
  placeholder?: string
  description?: string
  options?: Array<{ value: string; label: string }>
  min?: number
  max?: number
  step?: number
  accept?: string
  className?: string
  disabled?: boolean
}

export function HrFormFields({
  fields,
  values,
  disabled,
  onChange,
}: {
  fields: HrFormField[]
  values: HrFormValues
  disabled?: boolean
  onChange: (name: string, value: HrFormValue) => void
}) {
  return fields.map((field) => {
    const value = values[field.name]
    const fieldDisabled = disabled || field.disabled
    if (field.kind === "switch")
      return (
        <div
          key={field.name}
          className={cn(
            "flex min-w-0 items-center justify-between gap-4 rounded-xl border bg-slate-50/70 px-3 py-2 dark:bg-white/[0.03]",
            field.className
          )}
        >
          <div className="min-w-0">
            <p className="text-sm font-medium">{field.label}</p>
            {field.description ? (
              <p className="text-xs text-muted-foreground">
                {field.description}
              </p>
            ) : null}
          </div>
          <Switch
            checked={Boolean(value)}
            onCheckedChange={(checked) => onChange(field.name, checked)}
            disabled={fieldDisabled}
          />
        </div>
      )
    return (
      <div key={field.name} className={cn("min-w-0 space-y-0.5", field.className)}>
        <label htmlFor={field.name} className={HR_FIELD_LABEL_CLASS}>
          {field.label}
          {field.required ? " *" : ""}
        </label>
        {field.kind === "textarea" ? (
          <Textarea
            id={field.name}
            rows={4}
            value={String(value ?? "")}
            placeholder={field.placeholder}
            disabled={fieldDisabled}
            onChange={(event) => onChange(field.name, event.target.value)}
          />
        ) : field.kind === "select" ? (
          <AppSelect
            triggerId={field.name}
            triggerClassName="h-7 w-full"
            value={String(value ?? "")}
            onValueChange={(next) => onChange(field.name, next)}
            options={field.options ?? []}
            placeholder={
              field.placeholder ?? `Select ${field.label.toLowerCase()}`
            }
            disabled={fieldDisabled}
          />
        ) : field.kind === "date" ? (
          <AppDatePicker
            id={field.name}
            value={typeof value === "string" ? value : ""}
            onValueChange={(next) => onChange(field.name, next)}
            required={field.required}
            disabled={fieldDisabled}
            placeholder={field.placeholder}
            className="h-7 w-full"
          />
        ) : field.kind === "file" ? (
          <Input
            id={field.name}
            type="file"
            accept={field.accept}
            disabled={fieldDisabled}
            onChange={(event) =>
              onChange(field.name, event.target.files?.[0] ?? null)
            }
          />
        ) : (
          <Input
            id={field.name}
            type={field.kind ?? "text"}
            min={field.min}
            max={field.max}
            step={field.step}
            value={
              typeof value === "string" || typeof value === "number"
                ? value
                : ""
            }
            placeholder={field.placeholder}
            disabled={fieldDisabled}
            onChange={(event) =>
              onChange(
                field.name,
                field.kind === "number"
                  ? event.target.value === ""
                    ? ""
                    : Number(event.target.value)
                  : event.target.value
              )
            }
          />
        )}
        {field.description ? (
          <p className="text-xs text-muted-foreground">{field.description}</p>
        ) : null}
      </div>
    )
  })
}

export function HrFormDialog({
  open,
  title,
  description,
  fields,
  values,
  submitting,
  error,
  submitLabel = "Save",
  onOpenChange,
  onChange,
  onSubmit,
  children,
  readOnly,
  contentClassName,
  fillHeight,
  footerActions,
  view,
}: {
  open: boolean
  title: string
  description: string
  fields?: HrFormField[]
  values: HrFormValues
  submitting?: boolean
  error?: string
  submitLabel?: string
  onOpenChange: (open: boolean) => void
  onChange: (name: string, value: HrFormValue) => void
  onSubmit: () => void
  children?: ReactNode
  /** View only (R32's view mode): every control disabled, Close instead of Cancel, no submit button. */
  readOnly?: boolean
  /** Sizing only, for a dialog that holds a grid (e.g. `sm:max-w-5xl`). */
  contentClassName?: string
  /**
   * The dialog opens at its full height and stays there, so it never jumps while a list in it loads. From `sm` up the
   * body is a column: a child with `sm:min-h-* sm:flex-1` takes the rest of it.
   */
  fillHeight?: boolean
  /**
   * More footer buttons after Close / Cancel (and the submit button), in the same equal columns: e.g. a view's Add new
   * and Edit. Give them `HR_CANCEL_BUTTON_CLASS` / `HR_SAVE_BUTTON_CLASS`.
   */
  footerActions?: ReactNode
  /**
   * R32's view mode in one prop: read only, with Add New and Edit beside Close (`AppRecordViewActions`). Implies
   * `readOnly`.
   */
  view?: { onAddNew?: () => void; onEdit?: () => void; editBlockedReason?: string }
}) {
  const viewing = readOnly || Boolean(view)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("overflow-hidden p-0 sm:max-w-3xl", contentClassName)}>
        <form
          className={cn(HR_DIALOG_FORM_CLASS, fillHeight && "h-[95dvh] sm:h-[calc(100vh-2rem)]")}
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          <div className={HR_DIALOG_HEADER_CLASS}>
            <DialogHeader className="gap-0.5">
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{description}</DialogDescription>
            </DialogHeader>
            {error ? <p className={HR_DIALOG_ERROR_CLASS}>{error}</p> : null}
          </div>
          <ScrollArea
            className={HR_SCROLL_AREA_CLASS}
            viewportClassName={cn(HR_SCROLL_VIEWPORT_CLASS, fillHeight && "sm:[&>div]:!h-full")}
          >
            {/* A fieldset, so view mode (R32) disables every control inside it, the page's own ones included. */}
            <fieldset
              disabled={viewing}
              className={cn(
                "m-0 grid min-w-0 gap-x-3 gap-y-2 border-0 px-6 py-4 sm:grid-cols-2",
                fillHeight && "sm:flex sm:h-full sm:flex-col sm:*:shrink-0"
              )}
            >
              <HrFormFields fields={fields ?? []} values={values} disabled={submitting || viewing} onChange={onChange} />
              {children}
            </fieldset>
          </ScrollArea>
          <div className={HR_DIALOG_FOOTER_CLASS}>
            <DialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
              <Button
                type="button"
                variant="outline"
                className={HR_CANCEL_BUTTON_CLASS}
                disabled={submitting}
                onClick={() => onOpenChange(false)}
              >
                {viewing ? "Close" : "Cancel"}
              </Button>
              {viewing ? null : (
                <Button type="submit" className={HR_SAVE_BUTTON_CLASS} disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="size-4 animate-spin sm:size-3.5" />
                  ) : (
                    <FileText className="size-4 sm:size-3.5" />
                  )}
                  {submitLabel}
                </Button>
              )}
              {view ? (
                <AppRecordViewActions
                  onAddNew={view.onAddNew}
                  onEdit={view.onEdit}
                  editBlockedReason={view.editBlockedReason}
                  disabled={submitting}
                  addNewClassName={HR_CANCEL_BUTTON_CLASS}
                  editClassName={HR_SAVE_BUTTON_CLASS}
                />
              ) : null}
              {footerActions}
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
