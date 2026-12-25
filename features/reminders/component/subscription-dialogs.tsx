"use client"

// The reminder and follow dialogs with their saving, for every place that opens them: the Reminders page, the top
// bar's "Remind / follow" menu and the home card. A save refreshes every reminders query (lists, summary, home card).

import { useCallback, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { createReminder, followRecord, updateFollow, updateReminder, type ApiContext } from "../reminders.api"
import type { FollowFormValues, ReminderFormValues } from "../reminders.types"
import {
  buildFollowPayload,
  buildReminderPayload,
  emptyFollowForm,
  emptyReminderForm,
  followFormProblem,
  followToForm,
  reminderFormProblem,
  reminderToForm,
} from "../reminders.utils"
import { endSessionOnAuthFailure, errorMessage, REMINDERS_QUERY_KEY, useRecordTypes } from "../use-reminders"
import { FollowFormDialog } from "./follow-form-dialog"
import { ReminderFormDialog } from "./reminder-form-dialog"

// viewing: where a save lands (R32): the saved reminder / follow read only, with Add New and Edit beside Close.
type Editor =
  | { kind: "reminder"; id: string | null; values: ReminderFormValues; viewing?: boolean }
  | { kind: "follow"; id: string | null; values: FollowFormValues; viewing?: boolean }

export function useSubscriptionDialogs(ctx: ApiContext) {
  const client = useQueryClient()
  const [editor, setEditor] = useState<Editor | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const types = useRecordTypes(ctx, editor != null)

  const openReminder = useCallback((values?: Partial<ReminderFormValues>, id: string | null = null) => {
    setError("")
    setEditor({ kind: "reminder", id, values: { ...emptyReminderForm(), ...values } })
  }, [])

  const openFollow = useCallback((values?: Partial<FollowFormValues>, id: string | null = null) => {
    setError("")
    setEditor({ kind: "follow", id, values: { ...emptyFollowForm(), ...values } })
  }, [])

  const close = useCallback(() => {
    if (!submitting) setEditor(null)
  }, [submitting])

  async function save<T>(run: () => Promise<T>, success: string, viewOf: (saved: T) => Editor) {
    setSubmitting(true)
    setError("")
    try {
      const saved = await run()
      toast.success(success)
      // R32: the dialog stays open on what the API stored, read only (Close | Add New | Edit)
      setEditor(saved ? viewOf(saved) : null)
      await client.invalidateQueries({ queryKey: [REMINDERS_QUERY_KEY] })
    } catch (failure) {
      if (endSessionOnAuthFailure(failure)) return
      const message = errorMessage(failure, "Unable to save.")
      setError(message)
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  function submitReminder(id: string | null, values: ReminderFormValues) {
    const problem = reminderFormProblem(values)
    if (problem) {
      setError(problem)
      return
    }
    const body = buildReminderPayload(values)
    void save(
      () => (id ? updateReminder(ctx, id, body) : createReminder(ctx, body)),
      id ? "Reminder saved." : "Reminder set.",
      (saved) => ({ kind: "reminder", id: String(saved.id), values: reminderToForm(saved), viewing: true }),
    )
  }

  function submitFollow(id: string | null, values: FollowFormValues) {
    const problem = followFormProblem(values)
    if (problem) {
      setError(problem)
      return
    }
    const body = buildFollowPayload(values)
    void save(
      () => (id ? updateFollow(ctx, id, body) : followRecord(ctx, body)),
      id ? "Follow saved." : `You follow ${values.entity?.label ?? "the record"} now.`,
      (saved) => ({ kind: "follow", id: String(saved.id), values: followToForm(saved), viewing: true }),
    )
  }

  const typeList = types.data ?? []
  const typesLoading = types.isLoading

  const dialogs = (
    <>
      <ReminderFormDialog
        open={editor?.kind === "reminder"}
        mode={editor?.kind === "reminder" && editor.id ? (editor.viewing ? "view" : "edit") : "create"}
        onAddNew={() => openReminder()}
        onEdit={() => setEditor((current) => (current ? { ...current, viewing: false } : current))}
        values={editor?.kind === "reminder" ? editor.values : emptyReminderForm()}
        onValuesChange={(values) => setEditor((current) => (current?.kind === "reminder" ? { ...current, values } : current))}
        submitting={submitting}
        error={error || (types.error ? errorMessage(types.error, "Unable to load the record types.") : "")}
        onOpenChange={(open) => (open ? undefined : close())}
        onSubmit={(values) => editor?.kind === "reminder" && submitReminder(editor.id, values)}
        ctx={ctx}
        types={typeList}
        typesLoading={typesLoading}
      />
      <FollowFormDialog
        open={editor?.kind === "follow"}
        mode={editor?.kind === "follow" && editor.id ? (editor.viewing ? "view" : "edit") : "create"}
        onAddNew={() => openFollow()}
        onEdit={() => setEditor((current) => (current ? { ...current, viewing: false } : current))}
        values={editor?.kind === "follow" ? editor.values : emptyFollowForm()}
        onValuesChange={(values) => setEditor((current) => (current?.kind === "follow" ? { ...current, values } : current))}
        submitting={submitting}
        error={error || (types.error ? errorMessage(types.error, "Unable to load the record types.") : "")}
        onOpenChange={(open) => (open ? undefined : close())}
        onSubmit={(values) => editor?.kind === "follow" && submitFollow(editor.id, values)}
        ctx={ctx}
        types={typeList}
        typesLoading={typesLoading}
      />
    </>
  )

  return { openReminder, openFollow, dialogs, types: typeList }
}
