"use client"

// The list / editor / delete state the three payment screens share (Buyer Receipts, Supplier Payments, Commission
// Receipts, backlog M-17): the organization in the top bar, the user's menu access, the active and deleted pages loaded
// together (R2: one effect keyed by requestKey, loading derived from which key last finished), the entry dialog that stays
// open on the stored record, read only, after a save (R32), and soft delete -> restore / delete permanently (R8). Each screen passes a
// module-level config (stable, so the callbacks below stay stable) and renders its own sections and dialog.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import type { ApiContext, Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import type { PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

export type PaymentAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const NO_ACCESS: PaymentAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: PaymentAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

export type PaymentDeletedAction = "restore" | "permanent"

export type PaymentDocumentConfig<TRecord extends { id: string }, TFilters, TValues, TInfo> = {
  /** The O2S menu the page and its API check. */
  menuName: string
  /** "buyer receipt": used in the toasts. */
  noun: string
  emptyFilters: TFilters
  emptyValues: () => TValues
  fetchList: (ctx: ApiContext, params: { page: number; limit: number; filters: TFilters; deletedOnly?: boolean }) => Promise<Page<TRecord>>
  fetchOne: (ctx: ApiContext, id: string) => Promise<TRecord>
  create: (ctx: ApiContext, body: unknown) => Promise<TRecord>
  update: (ctx: ApiContext, id: string, body: unknown) => Promise<unknown>
  remove: (ctx: ApiContext, id: string) => Promise<unknown>
  restore: (ctx: ApiContext, id: string) => Promise<unknown>
  removePermanently: (ctx: ApiContext, id: string) => Promise<unknown>
  toValues: (record: TRecord) => TValues
  toInfo: (record: TRecord) => TInfo
  validate: (values: TValues) => string[]
  payload: (values: TValues) => unknown
  /** The stored document's number, for the "created" toast. */
  numberOf: (record: TRecord) => string
}

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

export function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export function usePaymentDocuments<TRecord extends { id: string }, TFilters, TValues, TInfo>(
  apiUrl: string,
  config: PaymentDocumentConfig<TRecord, TFilters, TValues, TInfo>,
) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [records, setRecords] = useState<TRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<TFilters>(config.emptyFilters)

  const [deletedRecords, setDeletedRecords] = useState<TRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<TFilters>(config.emptyFilters)

  const [editorOpen, setEditorOpen] = useState(false)
  // "view": where a save lands (R32): the stored record read only, with Add New and Edit beside Close.
  const [editorMode, setEditorMode] = useState<"create" | "edit" | "view">("create")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorValues, setEditorValues] = useState<TValues>(config.emptyValues)
  const [editorInfo, setEditorInfo] = useState<TInfo | null>(null)
  const [editorErrors, setEditorErrors] = useState<string[]>([])
  // Goes up whenever the editor opens, closes or reloads, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [deleteTarget, setDeleteTarget] = useState<TRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<TRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<TRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<PaymentDeletedAction | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: PaymentAccessRules; error: string } | null>(null)
  const access = loadedAccess?.rules ?? null

  const requestKey = JSON.stringify([page, limit, activeFilters, deletedPage, deletedLimit, deletedFilters, organizationId, refreshVersion])
  const [loaded, setLoaded] = useState<{ key: string; organizationId: string | undefined; error: string } | null>(null)
  const loading = loaded?.key !== requestKey
  const error = !loading && loaded ? loaded.error : ""

  const handleAuthFailure = useCallback((message: string) => {
    if (!isAuthFailure(message)) return false
    endSession()
    return true
  }, [])

  /** Shows a failure as a toast, unless it ended the session. */
  const reportError = useCallback(
    (caught: unknown, fallback: string) => {
      const message = errorMessage(caught, fallback)
      if (!handleAuthFailure(message)) toast.error(message)
      return message
    },
    [handleAuthFailure],
  )

  /** The stored token, or null after sending the user to sign in. */
  const readToken = useCallback(() => {
    const token = window.localStorage.getItem("access_token")
    if (!token) handleAuthFailure("Your session expired. Please sign in again.")
    return token
  }, [handleAuthFailure])

  const closeEditor = useCallback(() => {
    editorSessionRef.current += 1
    setEditorOpen(false)
    setEditorValues(config.emptyValues())
    setEditorInfo(null)
    setEditorErrors([])
    setEditorLoading(false)
    setEditorSubmitting(false)
    setEditingId(null)
  }, [config])

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = (event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()) || ""
      if (next === selectedOrganizationId) return
      setSelectedOrganizationId(next)
      // the filters, the pages and anything open belong to the organization just left
      setPage(1)
      setActiveFilters(config.emptyFilters)
      setDeletedPage(1)
      setDeletedFilters(config.emptyFilters)
      closeEditor()
      setDeleteTarget(null)
      setRecentlyDeleted(null)
      setPendingTarget(null)
      setPendingMode(null)
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [closeEditor, config, selectedOrganizationId])

  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  // What the user may do here; a global admin skips the menu check.
  useEffect(() => {
    const token = readToken()
    if (!token) return

    let cancelled = false
    const isAdmin = parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin"
    const request: Promise<PaymentAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: config.menuName })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, `Unable to load your ${config.menuName} access right now.`)
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoadedAccess({ key: accessKey, rules: NO_ACCESS, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [accessKey, apiUrl, config, handleAuthFailure, organizationId, readToken])

  const canLoad = loadedAccess?.key === accessKey && loadedAccess.rules.canView

  // Loads the active and the deleted page together; a newer request cancels the older one's result.
  useEffect(() => {
    if (!canLoad) return
    if (!readToken()) return

    let cancelled = false

    Promise.all([
      config.fetchList(ctx, { page, limit, filters: activeFilters }),
      config.fetchList(ctx, { page: deletedPage, limit: deletedLimit, filters: deletedFilters, deletedOnly: true }),
    ])
      .then(([active, deleted]) => {
        if (cancelled) return
        setRecords(active?.items ?? [])
        setMeta(active?.meta ?? null)
        setDeletedRecords(deleted?.items ?? [])
        setDeletedMeta(deleted?.meta ?? null)
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, `Unable to load the ${config.noun}s right now.`)
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, canLoad, config, ctx, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // ---------- editor ----------

  /** Fills the form from the API (R32: after opening and after a save). */
  const loadEditor = useCallback(
    async (id: string) => {
      const session = ++editorSessionRef.current
      setEditorLoading(true)
      setEditorErrors([])
      try {
        const record = await config.fetchOne(ctx, id)
        if (editorSessionRef.current !== session) return
        setEditorValues(config.toValues(record))
        setEditorInfo(config.toInfo(record))
      } catch (caught) {
        if (editorSessionRef.current !== session) return
        const message = reportError(caught, `Unable to load the ${config.noun} right now.`)
        setEditorErrors([message])
      } finally {
        if (editorSessionRef.current === session) setEditorLoading(false)
      }
    },
    [config, ctx, reportError],
  )

  function openCreate() {
    if (!access?.canCreate) {
      toast.error(`You do not have permission to create ${config.noun}s.`)
      return
    }
    closeEditor()
    editorSessionRef.current += 1
    setEditorMode("create")
    setEditorOpen(true)
  }

  const openEdit = useCallback(
    (id: string) => {
      setEditorMode("edit")
      setEditingId(id)
      setEditorInfo(null)
      setEditorOpen(true)
      void loadEditor(id)
    },
    [loadEditor],
  )

  /** The view's Edit (R32): the record just read, as its edit form (only with Update). */
  function startEdit() {
    if (!access?.canUpdate) {
      toast.error(`You do not have permission to update ${config.noun}s.`)
      return
    }
    setEditorErrors([])
    setEditorMode("edit")
  }

  async function submitEditor() {
    const validationErrors = config.validate(editorValues)
    if (validationErrors.length) {
      setEditorErrors(validationErrors)
      toast.error(`Please complete the ${config.noun} before saving.`)
      return
    }
    if (!readToken()) return

    const session = editorSessionRef.current
    setEditorSubmitting(true)
    setEditorErrors([])
    try {
      const payload = config.payload(editorValues)
      let id = editingId
      if (editorMode === "create") {
        const created = await config.create(ctx, payload)
        id = String(created.id)
        toast.success(`${capitalize(config.noun)} ${config.numberOf(created)} created successfully.`)
      } else if (editingId) {
        await config.update(ctx, editingId, payload)
        toast.success(`${capitalize(config.noun)} updated successfully.`)
      }
      triggerRefresh()
      if (editorSessionRef.current !== session || !id) return
      // R32: the dialog stays open on the stored record, read only (Add New / Edit).
      setEditorMode("view")
      setEditingId(id)
      setEditorSubmitting(false)
      await loadEditor(id)
    } catch (caught) {
      if (editorSessionRef.current !== session) return
      const message = errorMessage(caught, `Unable to save the ${config.noun} right now.`)
      if (handleAuthFailure(message)) return
      setEditorErrors([message])
      toast.error(message)
    } finally {
      if (editorSessionRef.current === session) setEditorSubmitting(false)
    }
  }

  // ---------- delete / restore ----------

  async function confirmDelete() {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)
    try {
      await config.remove(ctx, deleteTarget.id)
      setRecentlyDeleted(deleteTarget)
      if (editingId === deleteTarget.id) closeEditor()
      setDeleteTarget(null)
      toast.success(`${capitalize(config.noun)} moved to recently deleted.`)
      triggerRefresh()
    } catch (caught) {
      reportError(caught, `Unable to delete the ${config.noun} right now.`)
    } finally {
      setDeleteWorking(false)
    }
  }

  const openPending = useCallback((record: TRecord, mode: PaymentDeletedAction) => {
    setPendingTarget(record)
    setPendingMode(mode)
  }, [])

  function closePending() {
    setPendingTarget(null)
    setPendingMode(null)
  }

  async function confirmPending() {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)
    try {
      if (pendingMode === "restore") {
        await config.restore(ctx, pendingTarget.id)
        toast.success(`${capitalize(config.noun)} restored successfully.`)
      } else {
        await config.removePermanently(ctx, pendingTarget.id)
        toast.success(`${capitalize(config.noun)} deleted permanently.`)
      }
      const doneId = pendingTarget.id
      setRecentlyDeleted((current) => (current?.id === doneId ? null : current))
      closePending()
      triggerRefresh()
    } catch (caught) {
      reportError(caught, "Unable to complete this action right now.")
    } finally {
      setPendingWorking(false)
    }
  }

  const problem =
    loadedAccess?.key === accessKey && !loadedAccess.rules.canView
      ? {
          title: loadedAccess.error ? "Unable to load access" : "Access denied",
          description: loadedAccess.error || `You do not have permission to view the ${config.menuName} menu for the selected organization.`,
          actionLabel: "Retry",
        }
      : error
        ? { title: `Unable to load ${config.noun}s`, description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  return {
    ctx,
    selectedOrganizationId,
    access,
    problem,
    starting,
    loading,
    triggerRefresh,
    reportError,
    list: {
      records,
      meta,
      page,
      limit,
      filters: activeFilters,
      setPage,
      setLimit,
      setFilters: (next: TFilters) => {
        setActiveFilters(next)
        setPage(1)
      },
      total: meta?.total ?? records.length,
    },
    deleted: {
      records: deletedRecords,
      meta: deletedMeta,
      page: deletedPage,
      limit: deletedLimit,
      filters: deletedFilters,
      setPage: setDeletedPage,
      setLimit: setDeletedLimit,
      setFilters: (next: TFilters) => {
        setDeletedFilters(next)
        setDeletedPage(1)
      },
      total: deletedMeta?.total ?? deletedRecords.length,
    },
    editor: {
      open: editorOpen,
      mode: editorMode,
      id: editingId,
      loading: editorLoading,
      submitting: editorSubmitting,
      values: editorValues,
      setValues: setEditorValues,
      info: editorInfo,
      errors: editorErrors,
      openCreate,
      openEdit,
      /** The view's Edit (R32). */
      startEdit,
      close: closeEditor,
      submit: () => void submitEditor(),
    },
    removal: {
      target: deleteTarget,
      setTarget: setDeleteTarget,
      working: deleteWorking,
      confirm: () => void confirmDelete(),
      recentlyDeleted,
      pendingTarget,
      pendingMode,
      pendingWorking,
      openPending,
      closePending,
      confirmPending: () => void confirmPending(),
    },
  }
}
