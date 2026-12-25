"use client"

import { useCallback, useState } from "react"
import { toast } from "sonner"

import { hrRequest } from "./hr-api"
import type { HrPaginatedResponse, HrPaginationMeta } from "./hr.types"
import { useHrLoad } from "./use-hr-load"
import { useHrWorkspace } from "./use-hr-workspace"

export type HrCrudOptions<TRecord, TValues> = {
  apiUrl: string
  /** The code-crafter route the adapter's `crudRules` turns into the O2S routes, e.g. "/api/v1/hr/shifts". */
  resource: string
  /** Lower case, for messages: "shift". */
  label: string
  /** The active list's filters (the O2S `<Thing>Params` names, R3); "" = not filtered. */
  filters: Record<string, string>
  emptyValues: TValues
  valuesFrom: (record: TRecord) => TValues
  /** The body to save, or a sentence saying what is missing. */
  payload: (values: TValues) => Record<string, unknown> | string
}

type Page<T> = { items: T[]; meta: HrPaginationMeta | null }
const EMPTY_PAGE = { items: [], meta: null }

/**
 * A standard HR CRUD page (R2, R8, R32): the active page and the deleted page loaded together per request key, an
 * editor that stays open after Save on the saved record in view mode (read back from the API; `openCreate` is its Add
 * New, `startEdit` its Edit), soft delete with the recently-deleted banner, restore and permanent delete.
 */
export function useHrCrud<TRecord extends { id: string }, TValues>(options: HrCrudOptions<TRecord, TValues>) {
  const { apiUrl, resource, label, filters, emptyValues, valuesFrom, payload } = options
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [deletedPage, setDeletedPage] = useState(1)

  const requestKey = organizationId
    ? JSON.stringify([organizationId, page, limit, filters, deletedPage, refreshVersion])
    : null
  const lists = useHrLoad<{ active: Page<TRecord>; deleted: Page<TRecord> }>(
    requestKey,
    async () => {
      const ctx = context()
      const [active, deleted] = await Promise.all([
        hrRequest<HrPaginatedResponse<TRecord>>(ctx, resource, { query: { page, limit, ...filters } }),
        hrRequest<HrPaginatedResponse<TRecord>>(ctx, resource, {
          query: { page: deletedPage, limit: 5, deletedOnly: true },
        }),
      ])
      return { active, deleted }
    },
    { active: EMPTY_PAGE, deleted: EMPTY_PAGE },
    (caught) => handleError(caught, `Unable to load ${label} records right now.`),
  )

  // --- editor ---
  const [editorOpen, setEditorOpen] = useState(false)
  // "view": where a save lands (R32): the saved record read only, with Add New and Edit beside Close.
  const [editorMode, setEditorMode] = useState<"create" | "edit" | "view">("create")
  const [editingId, setEditingId] = useState("")
  const [values, setValues] = useState<TValues>(emptyValues)
  const [editorLoading, setEditorLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [editorError, setEditorError] = useState("")

  const loadEditor = useCallback(
    async (id: string) => {
      setEditorLoading(true)
      try {
        const record = await hrRequest<TRecord>(context(), `${resource}/${id}`)
        setValues(valuesFrom(record))
      } catch (caught) {
        setEditorError(handleError(caught, `Unable to load the ${label}.`, false))
      } finally {
        setEditorLoading(false)
      }
    },
    [context, handleError, label, resource, valuesFrom],
  )

  function openCreate() {
    setEditorMode("create")
    setEditingId("")
    setValues(emptyValues)
    setEditorError("")
    setEditorOpen(true)
  }

  function openEdit(id: string) {
    setEditorMode("edit")
    setEditingId(id)
    setEditorError("")
    setEditorOpen(true)
    void loadEditor(id)
  }

  /** The view's Edit (R32): the record just read, as its edit form. */
  function startEdit() {
    setEditorError("")
    setEditorMode("edit")
  }

  function update<K extends keyof TValues>(name: K, value: TValues[K]) {
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function submit() {
    const body = payload(values)
    if (typeof body === "string") {
      setEditorError(body)
      return
    }
    setSubmitting(true)
    setEditorError("")
    try {
      if (editorMode === "create") {
        const created = await hrRequest<TRecord>(context(), resource, { method: "POST", body: JSON.stringify(body) })
        if (!created?.id) throw new Error(`The ${label} was saved but the server did not return it.`)
        toast.success(`${capitalize(label)} created successfully.`)
        // R32: stay open on the new record, read only (Add New / Edit), as the server stored it
        setEditorMode("view")
        setEditingId(String(created.id))
        await loadEditor(String(created.id))
      } else {
        await hrRequest<TRecord>(context(), `${resource}/${editingId}`, { method: "PATCH", body: JSON.stringify(body) })
        toast.success(`${capitalize(label)} updated successfully.`)
        setEditorMode("view")
        await loadEditor(editingId)
      }
      triggerRefresh()
    } catch (caught) {
      setEditorError(handleError(caught, `Unable to save the ${label}.`, false))
    } finally {
      setSubmitting(false)
    }
  }

  // --- delete, restore, permanent delete ---
  const [deleteTarget, setDeleteTarget] = useState<TRecord | null>(null)
  const [recentlyDeleted, setRecentlyDeleted] = useState<TRecord | null>(null)
  const [pending, setPending] = useState<{ mode: "restore" | "permanent"; record: TRecord } | null>(null)
  const [working, setWorking] = useState(false)

  async function confirmDelete() {
    if (!deleteTarget) return
    setWorking(true)
    try {
      await hrRequest(context(), `${resource}/${deleteTarget.id}`, { method: "DELETE", allowEmpty: true })
      toast.success(`${capitalize(label)} deleted. It can still be restored.`)
      setRecentlyDeleted(deleteTarget)
      setDeleteTarget(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, `Unable to delete the ${label}.`)
    } finally {
      setWorking(false)
    }
  }

  async function confirmPending() {
    if (!pending) return
    setWorking(true)
    try {
      if (pending.mode === "restore") {
        await hrRequest(context(), `${resource}/${pending.record.id}/restore`, { method: "POST", allowEmpty: true })
        toast.success(`${capitalize(label)} restored successfully.`)
      } else {
        await hrRequest(context(), `${resource}/${pending.record.id}/permanent`, { method: "DELETE", allowEmpty: true })
        toast.success(`${capitalize(label)} deleted permanently.`)
      }
      if (recentlyDeleted?.id === pending.record.id) setRecentlyDeleted(null)
      setPending(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, `Unable to ${pending.mode === "restore" ? "restore" : "delete"} the ${label}.`)
    } finally {
      setWorking(false)
    }
  }

  return {
    organizationId,
    context,
    handleError,
    triggerRefresh,
    loading: lists.loading,
    active: lists.data.active,
    deleted: lists.data.deleted,
    page,
    setPage,
    limit,
    setLimit,
    deletedPage,
    setDeletedPage,
    editor: {
      open: editorOpen,
      mode: editorMode,
      values,
      loading: editorLoading,
      submitting,
      error: editorError,
      setOpen: setEditorOpen,
      openCreate,
      openEdit,
      /** The view's Edit (R32). */
      startEdit,
      update,
      /** Replaces every value at once (forms that edit a nested settings object). */
      replace: setValues,
      submit,
    },
    removal: { target: deleteTarget, ask: setDeleteTarget, confirm: confirmDelete, working },
    pending: { value: pending, ask: setPending, confirm: confirmPending, working },
    recentlyDeleted,
  }
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}
