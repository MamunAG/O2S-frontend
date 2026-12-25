"use client"

// Follow a record (any screen's job, order, L/C ...) or change how a follow tells you: a notification, an email or both
// when someone else changes it, deletes it or restores it.

import { FileText, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"

import type { ApiContext } from "../reminders.api"
import type { FollowFormValues, RecordType } from "../reminders.types"
import { ChannelChoice, RecordPicker } from "./record-picker"

const CANCEL_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"

export function FollowFormDialog({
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
  /** "view": the saved follow read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  values: FollowFormValues
  onValuesChange: (values: FollowFormValues) => void
  submitting: boolean
  error: string
  onOpenChange: (open: boolean) => void
  onSubmit: (values: FollowFormValues) => void
  ctx: ApiContext
  types: RecordType[]
  typesLoading: boolean
}) {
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
              <DialogTitle>{mode === "create" ? "Follow a record" : mode === "edit" ? "Edit follow" : "Follow"}</DialogTitle>
              <DialogDescription>{viewing ? APP_RECORD_VIEW_DESCRIPTION : <>We tell you when someone else changes, deletes or restores it.</>}</DialogDescription>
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
                onChange={(entityType, entity) => onValuesChange({ ...values, entityType, entity })}
                required
                locked={mode === "edit"}
                disabled={submitting}
              />
              <ChannelChoice
                notifyInApp={values.notifyInApp}
                notifyEmail={values.notifyEmail}
                onChange={(next) => onValuesChange({ ...values, ...next })}
                disabled={submitting}
              />
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600 dark:bg-white/5 dark:text-slate-300">
                Changes made within 20 seconds of each other come as one message. Your own changes are not sent to you.
                Every message has an unsubscribe link.
              </p>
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
                  {mode === "create" ? "Follow" : "Save changes"}
                </Button>
              )}
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
