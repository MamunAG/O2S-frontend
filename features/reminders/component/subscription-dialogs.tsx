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
  reminderFormProblem,
} from "../reminders.utils"
import { endSessionOnAuthFailure, errorMessage, REMINDERS_QUERY_KEY, useRecordTypes } from "../use-reminders"
import { FollowFormDialog } from "./follow-form-dialog"
import { ReminderFormDialog } from "./reminder-form-dialog"

type Editor =
  | { kind: "reminder"; id: string | null; values: ReminderFormValues }
  | { kind: "follow"; id: string | null; values: FollowFormValues }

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

  async function save(run: () => Promise<unknown>, success: string) {
    setSubmitting(true)
    setError("")
    try {
      await run()
      toast.success(success)
      setEditor(null)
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
    )
  }

  const typeList = types.data ?? []
  const typesLoading = types.isLoading

  const dialogs = (
    <>
      <ReminderFormDialog
        open={editor?.kind === "reminder"}
        mode={editor?.kind === "reminder" && editor.id ? "edit" : "create"}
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
        mode={editor?.kind === "follow" && editor.id ? "edit" : "create"}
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
