"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { ModulePageHeader } from "@/components/module-page-header"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActiveGmtPartsSection, EmptyState } from "./component/active-gmt-parts-section"
import { GmtPartFormDialog } from "./component/gmt-part-form-dialog"
import { createGmtPart, deleteGmtPart, fetchGmtPart, fetchGmtParts, updateGmtPart } from "./gmt-part.service"
import {
  EMPTY_FILTERS,
  EMPTY_FORM_VALUES,
  type GmtPartAccessRules,
  type GmtPartFilterValues,
  type GmtPartFormValues,
  type GmtPartRecord,
  type PaginationMeta,
} from "./gmt-part.types"

// "view": where a save lands (R32): the saved record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

const GMT_PART_MENU_NAME = "GMT Part Setup"

const NO_ACCESS: GmtPartAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: GmtPartAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

function PageSkeleton() {
  return (
    <>
      <Card className={CARD_CLASS}>
        <CardContent className="px-3 py-2 sm:px-4">
          <div className="space-y-2">
            <div className="h-6 w-56 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-full max-w-md rounded-full bg-slate-200 dark:bg-slate-800" />
          </div>
        </CardContent>
      </Card>
      <Card className={CARD_CLASS}>
        <CardContent className="p-6">
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
            <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-900" />
          </div>
        </CardContent>
      </Card>
    </>
  )
}

/**
 * GMT Part Setup. The API has no soft delete for GMT parts, so there is no deleted list or restore:
 * Delete is a confirmed, permanent delete (refused while a costing or budget uses the part).
 */
export function GmtPartWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [gmtParts, setGmtParts] = useState<GmtPartRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<GmtPartFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorError, setEditorError] = useState("")
  const [editorValues, setEditorValues] = useState<GmtPartFormValues>(EMPTY_FORM_VALUES)
  const [editingId, setEditingId] = useState<string | null>(null)
  // Goes up whenever the dialog opens or closes, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [deleteTarget, setDeleteTarget] = useState<GmtPartRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: GmtPartAccessRules; error: string } | null>(null)
  const access = loadedAccess?.rules ?? null

  const requestKey = JSON.stringify([page, limit, activeFilters, organizationId, refreshVersion])
  const [loaded, setLoaded] = useState<{ key: string; organizationId: string | undefined; error: string } | null>(null)
  const loading = loaded?.key !== requestKey
  const error = !loading && loaded ? loaded.error : ""

  const handleAuthFailure = useCallback((message: string) => {
    if (!isAuthFailure(message)) return false

    endSession()
    return true
  }, [])

  /** The stored token, or null after sending the user to sign in. */
  const readToken = useCallback(() => {
    const token = window.localStorage.getItem("access_token")
    if (!token) handleAuthFailure("Your session expired. Please sign in again.")
    return token
  }, [handleAuthFailure])

  const closeEditor = useCallback(() => {
    editorSessionRef.current += 1
    setEditorOpen(false)
    setEditorValues(EMPTY_FORM_VALUES)
    setEditorError("")
    setEditorLoading(false)
    setEditorSubmitting(false)
    setEditingId(null)
  }, [])

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = (event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()) || ""
      if (next === selectedOrganizationId) return
      setSelectedOrganizationId(next)
      // the page, the filters and anything open belong to the organization just left
      setPage(1)
      setActiveFilters(EMPTY_FILTERS)
      closeEditor()
      setDeleteTarget(null)
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [closeEditor, selectedOrganizationId])

  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  // What the user may do here; a global admin skips the menu check.
  useEffect(() => {
    const token = readToken()
    if (!token) return

    let cancelled = false
    const isAdmin = parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin"
    const request: Promise<GmtPartAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: GMT_PART_MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your GMT part menu access right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoadedAccess({ key: accessKey, rules: NO_ACCESS, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [accessKey, apiUrl, handleAuthFailure, organizationId, readToken])

  const canLoad = loadedAccess?.key === accessKey && loadedAccess.rules.canView

  // Loads the list; a newer request cancels the older one's result.
  useEffect(() => {
    if (!canLoad) return

    const token = readToken()
    if (!token) return

    let cancelled = false

    fetchGmtParts({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId })
      .then((active) => {
        if (cancelled) return
        setGmtParts(active.items)
        setMeta(active.meta)
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load GMT parts right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, apiUrl, canLoad, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  function openCreateDialog() {
    editorSessionRef.current += 1
    setEditorMode("create")
    setEditorError("")
    setEditingId(null)
    setEditorValues(EMPTY_FORM_VALUES)
    setEditorOpen(true)
  }

  // R32: loads a record into the open dialog, as its edit form or (after a save) its read-only view
  const openRecord = useCallback(async (id: string, mode: EditorMode) => {
    const session = ++editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setEditorMode(mode)
    setEditingId(id)
    setEditorValues(EMPTY_FORM_VALUES)
    setEditorOpen(true)
    setEditorLoading(true)
    setEditorError("")

    try {
      const token = readToken()
      if (!token) return

      const rec = await fetchGmtPart({ apiUrl, accessToken: token, id, organizationId })
      if (!isCurrent()) return

      setEditorValues({
        partName: rec.partName ?? "",
        description: rec.description ?? "",
        sortOrder: String(rec.sortOrder ?? 0),
        isRibPart: rec.isRibPart === true,
        isCollarCuffPart: rec.isCollarCuffPart === true,
        isActive: rec.isActive !== false,
      })
    } catch (caught) {
      if (!isCurrent()) return
      const message = errorMessage(caught, "Unable to load the GMT part record right now.")
      if (!handleAuthFailure(message)) {
        setEditorError(message)
        toast.error(message)
      }
    } finally {
      if (isCurrent()) setEditorLoading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  const openEditDialog = useCallback((id: string) => openRecord(id, "edit"), [openRecord])

  // The dialog calls this only with values that pass its checks.
  const submitEditor = useCallback(async (values: GmtPartFormValues) => {
    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setEditorSubmitting(true)
    setEditorError("")

    try {
      const token = readToken()
      if (!token) return

      let savedId: string | null = null
      if (editorMode === "create") {
        const created = await createGmtPart({ apiUrl, accessToken: token, payload: values, organizationId })
        toast.success("GMT part created successfully.")
        savedId = String(created.id)
      } else if (editingId != null) {
        await updateGmtPart({ apiUrl, accessToken: token, id: editingId, payload: values, organizationId })
        toast.success("GMT part updated successfully.")
        savedId = editingId
      }

      // R32: the dialog stays open on the saved record, read only (Close | Add New | Edit), read back from the API
      if (isCurrent() && savedId) {
        setEditorSubmitting(false)
        void openRecord(savedId, "view")
      }
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to save the GMT part right now.")
      if (!handleAuthFailure(message)) {
        if (isCurrent()) setEditorError(message)
        toast.error(message)
      }
    } finally {
      if (isCurrent()) setEditorSubmitting(false)
    }
  }, [apiUrl, openRecord, editingId, editorMode, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)

    try {
      const token = readToken()
      if (!token) return

      await deleteGmtPart({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
      setDeleteTarget(null)
      toast.success(`${deleteTarget.partName} deleted.`)
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the GMT part right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const activeTotal = meta?.total ?? gmtParts.length
  const activeOnPage = gmtParts.filter((gmtPart) => gmtPart.isActive !== false).length

  // The state shown instead of the table, if any.
  const problem =
    access && !access.canView
      ? {
          title: "GMT part access unavailable",
          description: loadedAccess?.error || "You do not have permission to view the GMT parts menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load GMT parts", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising master data"
      title="GMT Parts"
      description="Create, review, and maintain the garment parts GMT costing, budget and booking use."
      badges={
        problem
          ? []
          : [
              { label: `Total ${activeTotal}`, variant: "secondary" },
              { label: `Active ${activeOnPage}` },
            ]
      }
      onRefresh={triggerRefresh}
      onCreate={!problem && access?.canCreate ? openCreateDialog : undefined}
      createLabel="New GMT part"
    />
  )

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className={PAGE_CLASS}>
          {starting ? (
            <PageSkeleton />
          ) : problem ? (
            <>
              {header}
              <EmptyState
                title={problem.title}
                description={problem.description}
                actionLabel={problem.actionLabel}
                onAction={triggerRefresh}
              />
            </>
          ) : (
            <>
              {header}

              <ActiveGmtPartsSection
                data={gmtParts}
                meta={meta}
                loading={loading}
                page={page}
                limit={limit}
                filters={activeFilters}
                access={access ?? NO_ACCESS}
                onFilterChange={(next) => {
                  setActiveFilters(next)
                  setPage(1)
                }}
                onPageChange={setPage}
                onLimitChange={setLimit}
                onEdit={openEditDialog}
                onDelete={setDeleteTarget}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <GmtPartFormDialog
        open={editorOpen}
        loading={editorLoading}
        submitting={editorSubmitting}
        error={editorError}
        mode={editorMode}
        values={editorValues}
        onValuesChange={setEditorValues}
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={submitEditor}
        onAddNew={access?.canCreate ? openCreateDialog : undefined}
        onEdit={() => {
          setEditorError("")
          setEditorMode("edit")
        }}
        editBlockedReason={access?.canUpdate === false ? "You do not have permission to update this record." : ""}
      />

      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete GMT part"
        description={`This permanently deletes ${deleteTarget?.partName ?? "this GMT part"}; it cannot be restored. A part a costing or budget still uses cannot be deleted.`}
        confirmLabel="Delete"
        working={deleteWorking}
        destructive
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
