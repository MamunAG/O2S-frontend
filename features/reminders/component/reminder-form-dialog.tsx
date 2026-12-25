"use client"

// New / edit reminder: what it is about (a record of any screen, or nothing), when (the device's day and time), whether
// it repeats, and how to be told (notification, email or both). Saving re-arms it (PENDING at its new time).

import { FileText, Link2, Loader2, X } from "lucide-react"

import { AppDatePicker } from "@/components/app-date-picker"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"

import type { ApiContext } from "../reminders.api"
import { REPEAT_OPTIONS, type RecordType, type ReminderFormValues, type ReminderRepeat } from "../reminders.types"
import { localDate } from "../reminders.utils"
import { ChannelChoice, FieldLabel, RecordPicker } from "./record-picker"

const CANCEL_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"

export function ReminderFormDialog({
  open,
  mode,
  onAddNew,
  onEdit,
  values,
  onValuesChange,
  submitting,
  error,
  onOpenChange,
  onSubmit,
  ctx,
  types,
  typesLoading,
}: {
  open: boolean
  /** "view": the saved reminder read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  values: ReminderFormValues
  onValuesChange: (values: ReminderFormValues) => void
  submitting: boolean
  error: string
  onOpenChange: (open: boolean) => void
  onSubmit: (values: ReminderFormValues) => void
  ctx: ApiContext
  types: RecordType[]
  typesLoading: boolean
}) {
  function update<K extends keyof ReminderFormValues>(key: K, value: ReminderFormValues[K]) {
    onValuesChange({ ...values, [key]: value })
  }

  const today = localDate(new Date())

  // R32: view mode is read only.
  const viewing = mode === "view"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
        <form
          className="flex max-h-[95dvh] flex-col sm:max-h-[calc(100vh-2rem)]"
          onSubmit={(event) => {
            event.preventDefault()
            if (!viewing) onSubmit(values)
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pl-6 pr-10 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{mode === "create" ? "New reminder" : mode === "edit" ? "Edit reminder" : "Reminder"}</DialogTitle>
              <DialogDescription>{viewing ? APP_RECORD_VIEW_DESCRIPTION : <>We remind you at this time by notification, email or both.</>}</DialogDescription>
            </DialogHeader>
            {error ? (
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
            <div className="space-y-3 px-6 py-4">
              <RecordPicker
                ctx={ctx}
                types={types}
                typesLoading={typesLoading}
                entityType={values.entityType}
                entity={values.entity}
                onChange={(entityType, entity) =>
                  // another record: the page row it hung on (a TNA task) no longer applies, the API fills the record's own
                  onValuesChange({
                    ...values,
                    entityType,
                    entity,
                    ...(entity?.id === values.entity?.id ? {} : { pageName: "", otherPageId: "" }),
                  })
                }
                disabled={submitting}
              />

              <div className="min-w-0 space-y-0.5">
                <FieldLabel required={!values.entity} htmlFor="reminderTitle">
                  Title
                </FieldLabel>
                <Input
                  id="reminderTitle"
                  value={values.title}
                  maxLength={200}
                  onChange={(event) => update("title", event.target.value)}
                  placeholder={values.entity ? `Left empty: ${values.entity.label}` : "e.g. Call the buyer about the PP sample"}
                  disabled={submitting}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel required>Day</FieldLabel>
                  <AppDatePicker
                    value={values.date}
                    onValueChange={(date) => update("date", date)}
                    min={today}
                    required
                    disabled={submitting}
                    className="h-9 w-full sm:h-7"
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel required htmlFor="reminderTime">
                    Time
                  </FieldLabel>
                  <Input
                    id="reminderTime"
                    type="time"
                    value={values.time}
                    onChange={(event) => update("time", event.target.value)}
                    disabled={submitting}
                    className="h-9 sm:h-7"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel htmlFor="reminderRepeat">Repeat</FieldLabel>
                  <AppSelect
                    triggerId="reminderRepeat"
                    value={values.repeatType}
                    onValueChange={(next) =>
                      onValuesChange({ ...values, repeatType: next as ReminderRepeat, repeatUntil: next === "NONE" ? "" : values.repeatUntil })
                    }
                    options={REPEAT_OPTIONS}
                    disabled={submitting}
                  />
                </div>
                {values.repeatType !== "NONE" ? (
                  <div className="min-w-0 space-y-0.5">
                    <FieldLabel>Repeat until</FieldLabel>
                    <AppDatePicker
                      value={values.repeatUntil}
                      onValueChange={(date) => update("repeatUntil", date)}
                      min={values.date || today}
                      placeholder="No end"
                      disabled={submitting}
                      className="h-9 w-full sm:h-7"
                    />
                  </div>
                ) : null}
              </div>

              <ChannelChoice
                notifyInApp={values.notifyInApp}
                notifyEmail={values.notifyEmail}
                onChange={(next) => onValuesChange({ ...values, ...next })}
                disabled={submitting}
              />

              <div className="min-w-0 space-y-0.5">
                <FieldLabel htmlFor="reminderNote">Note</FieldLabel>
                <Textarea
                  id="reminderNote"
                  rows={3}
                  maxLength={1000}
                  value={values.note}
                  onChange={(event) => update("note", event.target.value)}
                  placeholder="What to do, who to call ..."
                  disabled={submitting}
                />
              </div>

              {values.link ? (
                <div className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 dark:border-white/10 dark:text-slate-300">
                  <Link2 className="size-3.5 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 truncate" title={values.link}>
                    Opens {values.link}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="size-6 rounded-full"
                    onClick={() => update("link", "")}
                    disabled={submitting}
                  >
                    <X className="size-3.5" />
                    <span className="sr-only">Open the record&apos;s list instead</span>
                  </Button>
                </div>
              ) : null}
            </div>
          </ScrollArea>
          </fieldset>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter>
              <Button type="button" variant="outline" className={CANCEL_CLASS} onClick={() => onOpenChange(false)} disabled={submitting}>
                {viewing ? "Close" : "Cancel"}
              </Button>
              {viewing && onEdit ? (
                <AppRecordViewActions onAddNew={onAddNew} onEdit={onEdit} addNewClassName={CANCEL_CLASS} editClassName={SAVE_CLASS} />
              ) : (
                <Button type="submit" className={SAVE_CLASS} disabled={submitting}>
                  {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                  {mode === "create" ? "Save reminder" : "Save changes"}
                </Button>
              )}
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
