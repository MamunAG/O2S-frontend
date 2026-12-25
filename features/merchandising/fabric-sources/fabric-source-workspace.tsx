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

import { ActiveFabricSourcesSection, EmptyState } from "./component/active-fabric-sources-section"
import { FabricSourceFormDialog } from "./component/fabric-source-form-dialog"
import {
  createFabricSource,
  deleteFabricSource,
  fetchFabricSource,
  fetchFabricSources,
  updateFabricSource,
} from "./fabric-source.service"
import {
  EMPTY_FILTERS,
  EMPTY_FORM_VALUES,
  type FabricSourceAccessRules,
  type FabricSourceFilterValues,
  type FabricSourceFormValues,
  type FabricSourceRecord,
  type PaginationMeta,
} from "./fabric-source.types"

// "view": where a save lands (R32): the saved record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

const FABRIC_SOURCE_MENU_NAME = "Fabric Source Setup"

const NO_ACCESS: FabricSourceAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: FabricSourceAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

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
 * Fabric Source Setup. The API has no soft delete for fabric sources, so there is no deleted list or restore:
 * Delete is a confirmed, permanent delete (refused while a GMT budget or booking uses the source).
 */
export function FabricSourceWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [fabricSources, setFabricSources] = useState<FabricSourceRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<FabricSourceFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorError, setEditorError] = useState("")
  const [editorValues, setEditorValues] = useState<FabricSourceFormValues>(EMPTY_FORM_VALUES)
  const [editingId, setEditingId] = useState<string | null>(null)
  // Goes up whenever the dialog opens or closes, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [deleteTarget, setDeleteTarget] = useState<FabricSourceRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: FabricSourceAccessRules; error: string } | null>(null)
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
    const request: Promise<FabricSourceAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: FABRIC_SOURCE_MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your fabric source menu access right now.")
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

    fetchFabricSources({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId })
      .then((active) => {
        if (cancelled) return
        setFabricSources(active.items)
        setMeta(active.meta)
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load fabric sources right now.")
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

  // R32: reads the record from the API into the open dialog: on Edit, and again after every save.
  const loadEditor = useCallback(async (id: string) => {
    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setEditorLoading(true)

    try {
      const token = readToken()
      if (!token) return

      const rec = await fetchFabricSource({ apiUrl, accessToken: token, id, organizationId })
      if (!isCurrent()) return

      setEditorValues({
        name: rec.name ?? "",
        isActive: rec.isActive !== false,
      })
    } catch (caught) {
      if (!isCurrent()) return
      const message = errorMessage(caught, "Unable to load the fabric source record right now.")
      if (!handleAuthFailure(message)) {
        setEditorError(message)
        toast.error(message)
      }
    } finally {
      if (isCurrent()) setEditorLoading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  const openEditDialog = useCallback((id: string) => {
    editorSessionRef.current += 1
    setEditorMode("edit")
    setEditingId(id)
    setEditorValues(EMPTY_FORM_VALUES)
    setEditorError("")
    setEditorOpen(true)
    void loadEditor(id)
  }, [loadEditor])

  // The dialog calls this only with values that pass its checks.
  const submitEditor = useCallback(async (values: FabricSourceFormValues) => {
    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setEditorSubmitting(true)
    setEditorError("")

    try {
      const token = readToken()
      if (!token) return

      let savedId: string | null = null
      if (editorMode === "create") {
        const created = await createFabricSource({ apiUrl, accessToken: token, payload: values, organizationId })
        savedId = String(created.id)
        toast.success("Fabric source created successfully.")
      } else if (editingId != null) {
        await updateFabricSource({ apiUrl, accessToken: token, id: editingId, payload: values, organizationId })
        savedId = editingId
        toast.success("Fabric source updated successfully.")
      }

      triggerRefresh()

      // R32: the dialog stays open on the saved record in view mode (Close | Add New | Edit), read back from the API
      // (what the server stored: codes, defaults, audit fields)
      if (savedId && isCurrent()) {
        setEditorMode("view")
        setEditingId(savedId)
        await loadEditor(savedId)
      }
    } catch (caught) {
      const message = errorMessage(caught, "Unable to save the fabric source right now.")
      if (!handleAuthFailure(message)) {
        if (isCurrent()) setEditorError(message)
        toast.error(message)
      }
    } finally {
      if (isCurrent()) setEditorSubmitting(false)
    }
  }, [apiUrl, editingId, editorMode, handleAuthFailure, loadEditor, organizationId, readToken, triggerRefresh])

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)

    try {
      const token = readToken()
      if (!token) return

      await deleteFabricSource({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
      setDeleteTarget(null)
      toast.success(`${deleteTarget.name} deleted.`)
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the fabric source right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const activeTotal = meta?.total ?? fabricSources.length
  const activeOnPage = fabricSources.filter((fabricSource) => fabricSource.isActive !== false).length

  // The state shown instead of the table, if any.
  const problem =
    access && !access.canView
      ? {
          title: "Fabric source access unavailable",
          description:
            loadedAccess?.error || "You do not have permission to view the fabric source menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load fabric sources", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising master data"
      title="Fabric Source Setup"
      description="GMT বাজেট ও বুকিং-এ ব্যবহৃত ফ্যাব্রিক সোর্স তৈরি, দেখা ও পরিবর্তন করুন।"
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
      createLabel="New fabric source"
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

              <ActiveFabricSourcesSection
                data={fabricSources}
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

      <FabricSourceFormDialog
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
        title="Delete fabric source"
        description={`${deleteTarget?.name ?? "এই ফ্যাব্রিক সোর্স"} স্থায়ীভাবে মুছে যাবে, আর ফেরত আনা যাবে না। কোনো GMT বাজেট বা বুকিং-এ ব্যবহৃত থাকলে মোছা যাবে না।`}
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
