"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { ModulePageHeader } from "@/components/module-page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActivePackingListsSection, EmptyState, type PackingListRowAction } from "./component/active-packing-lists-section"
import { DeletedPackingListsSection, type DeletedPackingListActionMode } from "./component/deleted-packing-lists-section"
import type { PackingListFilterLoaders } from "./component/packing-list-filters"
import { PackingListFormDialog } from "./component/packing-list-form-dialog"
import {
  createPackingList,
  deletePackingList,
  downloadPackingList,
  fetchPackingList,
  fetchPackingListFromShipment,
  fetchPackingLists,
  fileSafe,
  loadBuyerOptions as loadBuyers,
  loadPackingShipmentOptions,
  loadStyleOptions as loadStyles,
  permanentlyDeletePackingList,
  restorePackingList,
  saveBlob,
  updatePackingList,
  type ApiContext,
} from "./packing-list.api"
import {
  buildPackingListPayload,
  EMPTY_FILTERS,
  emptyFormValues,
  formErrors,
  packingGroups,
  packingListLabel,
  recordToFormInfo,
  recordToFormValues,
  type PackingListAccessRules,
  type PackingListFilterValues,
  type PackingListFormInfo,
  type PackingListFormValues,
  type PackingListRecord,
  type PaginationMeta,
} from "./packing-list.types"

// "view": where a save lands (R32): the stored record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

type Target = Pick<PackingListRecord, "id" | "packingListNo">

const MENU_NAME = "Packing List"

const NO_ACCESS: PackingListAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: PackingListAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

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

export function PackingListWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [records, setRecords] = useState<PackingListRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<PackingListFilterValues>(EMPTY_FILTERS)

  const [deletedRecords, setDeletedRecords] = useState<PackingListRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<PackingListFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorValues, setEditorValues] = useState<PackingListFormValues>(emptyFormValues)
  const [editorInfo, setEditorInfo] = useState<PackingListFormInfo | null>(null)
  const [editorErrors, setEditorErrors] = useState<string[]>([])
  // Goes up whenever the editor opens, closes, reloads or picks another shipment, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [downloading, setDownloading] = useState<{ id: string; kind: "pdf" | "excel" } | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<Target | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<Target | null>(null)
  const [pendingTarget, setPendingTarget] = useState<Target | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedPackingListActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: PackingListAccessRules; error: string } | null>(null)
  const access = loadedAccess?.rules ?? null

  const requestKey = JSON.stringify([
    page, limit, activeFilters, deletedPage, deletedLimit, deletedFilters, organizationId, refreshVersion,
  ])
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
    setEditorValues(emptyFormValues())
    setEditorInfo(null)
    setEditorErrors([])
    setEditorLoading(false)
    setEditorSubmitting(false)
    setEditingId(null)
  }, [])

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = (event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()) || ""
      if (next === selectedOrganizationId) return
      setSelectedOrganizationId(next)
      // the filters, the pages and anything open belong to the organization just left
      setPage(1)
      setActiveFilters(EMPTY_FILTERS)
      setDeletedPage(1)
      setDeletedFilters(EMPTY_FILTERS)
      closeEditor()
      setDeleteTarget(null)
      setRecentlyDeleted(null)
      setPendingTarget(null)
      setPendingMode(null)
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
    const request: Promise<PackingListAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your Packing List access right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoadedAccess({ key: accessKey, rules: NO_ACCESS, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [accessKey, apiUrl, handleAuthFailure, organizationId, readToken])

  const canLoad = loadedAccess?.key === accessKey && loadedAccess.rules.canView

  // Loads the active and the deleted page together; a newer request cancels the older one's result.
  useEffect(() => {
    if (!canLoad) return
    if (!readToken()) return

    let cancelled = false

    Promise.all([
      fetchPackingLists(ctx, { page, limit, filters: activeFilters }),
      fetchPackingLists(ctx, { page: deletedPage, limit: deletedLimit, filters: deletedFilters, deletedOnly: true }),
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
        const message = errorMessage(caught, "Unable to load packing lists right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, canLoad, ctx, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // ---------- lookups ----------

  const filterLoaders = useMemo<PackingListFilterLoaders>(
    () => ({
      buyer: (params) => loadBuyers(ctx, params),
      style: (params: AppComboboxLoadParams, buyerId?: string) => loadStyles(ctx, params, buyerId),
    }),
    [ctx],
  )

  const loadShipments = useCallback((params: AppComboboxLoadParams) => loadPackingShipmentOptions(ctx, params), [ctx])

  // ---------- editor ----------

  /** Fills the form from the API (R32: after opening and after a save). */
  const loadEditor = useCallback(
    async (id: string) => {
      const session = ++editorSessionRef.current
      setEditorLoading(true)
      setEditorErrors([])
      try {
        const record = await fetchPackingList(ctx, id)
        if (editorSessionRef.current !== session) return
        setEditorValues(recordToFormValues(record))
        setEditorInfo(recordToFormInfo(record))
      } catch (caught) {
        if (editorSessionRef.current !== session) return
        const message = reportError(caught, "Unable to load the packing list right now.")
        setEditorErrors([message])
      } finally {
        if (editorSessionRef.current === session) setEditorLoading(false)
      }
    },
    [ctx, reportError],
  )

  function openCreateDialog() {
    if (!access?.canCreate) {
      toast.error("You do not have permission to create packing lists.")
      return
    }
    closeEditor()
    editorSessionRef.current += 1
    setEditorMode("create")
    setEditorOpen(true)
  }

  const openEditDialog = useCallback(
    (id: string) => {
      setEditorMode("edit")
      setEditingId(id)
      setEditorInfo(null)
      setEditorOpen(true)
      void loadEditor(id)
    },
    [loadEditor],
  )

  /** A new list's shipment: its lines and details from the API; the runs typed so far are dropped (other lines). */
  async function changeShipment(shipment: PackingListFormValues["shipment"]) {
    const session = ++editorSessionRef.current
    setEditorValues((current) => ({ ...current, shipment, cartons: [] }))
    setEditorInfo(null)
    setEditorErrors([])
    if (!shipment) {
      setEditorLoading(false)
      return
    }
    setEditorLoading(true)
    try {
      const record = await fetchPackingListFromShipment(ctx, shipment.value)
      if (editorSessionRef.current !== session) return
      setEditorInfo(recordToFormInfo(record))
    } catch (caught) {
      if (editorSessionRef.current !== session) return
      setEditorErrors([reportError(caught, "Unable to load the shipment right now.")])
    } finally {
      if (editorSessionRef.current === session) setEditorLoading(false)
    }
  }

  async function submitEditor() {
    const lines = editorInfo?.lines ?? []
    const groups = packingGroups(lines)
    const validationErrors = formErrors(editorValues, groups, lines)
    if (validationErrors.length) {
      setEditorErrors(validationErrors)
      toast.error("Please complete the packing list before saving.")
      return
    }
    if (!readToken()) return

    const session = editorSessionRef.current
    setEditorSubmitting(true)
    setEditorErrors([])
    try {
      const payload = buildPackingListPayload(editorValues, groups)
      let id = editingId
      if (editorMode === "create") {
        const created = await createPackingList(ctx, payload)
        id = String(created.id)
        toast.success(`Packing list ${created.packingListNo ?? ""} created successfully.`)
      } else if (editingId) {
        await updatePackingList(ctx, editingId, payload)
        toast.success("Packing list updated successfully.")
      }
      triggerRefresh()
      if (editorSessionRef.current !== session || !id) return
      // R32: the dialog stays open on the stored record, read only (Close | Add New | Edit).
      setEditorMode("view")
      setEditingId(id)
      setEditorSubmitting(false)
      await loadEditor(id)
    } catch (caught) {
      if (editorSessionRef.current !== session) return
      const message = errorMessage(caught, "Unable to save the packing list right now.")
      if (handleAuthFailure(message)) return
      setEditorErrors([message])
      toast.error(message)
    } finally {
      if (editorSessionRef.current === session) setEditorSubmitting(false)
    }
  }

  async function downloadDocument(record: Target, kind: "pdf" | "excel") {
    if (downloading) return
    setDownloading({ id: record.id, kind })
    try {
      const blob = await downloadPackingList(ctx, record.id, kind)
      saveBlob(blob, `packing-list-${fileSafe(record.packingListNo)}.${kind === "pdf" ? "pdf" : "xlsx"}`)
      toast.success(kind === "pdf" ? "Packing list PDF downloaded." : "Packing list Excel downloaded.")
    } catch (caught) {
      reportError(caught, "The packing list could not be downloaded.")
    } finally {
      setDownloading(null)
    }
  }

  // ---------- delete / restore ----------

  async function confirmSoftDelete() {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)
    try {
      await deletePackingList(ctx, deleteTarget.id)
      setRecentlyDeleted(deleteTarget)
      if (editingId === deleteTarget.id) closeEditor()
      setDeleteTarget(null)
      toast.success("Packing list moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      reportError(caught, "Unable to delete the packing list right now.")
    } finally {
      setDeleteWorking(false)
    }
  }

  const openPendingAction = useCallback((record: Target, mode: DeletedPackingListActionMode) => {
    setPendingTarget(record)
    setPendingMode(mode)
  }, [])

  async function confirmPendingAction() {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)
    try {
      if (pendingMode === "restore") {
        await restorePackingList(ctx, pendingTarget.id)
        toast.success("Packing list restored successfully.")
      } else {
        await permanentlyDeletePackingList(ctx, pendingTarget.id)
        toast.success("Packing list deleted permanently.")
      }
      const doneId = pendingTarget.id
      setRecentlyDeleted((current) => (current?.id === doneId ? null : current))
      setPendingTarget(null)
      setPendingMode(null)
      triggerRefresh()
    } catch (caught) {
      reportError(caught, "Unable to complete this action right now.")
    } finally {
      setPendingWorking(false)
    }
  }

  function handleRowAction(record: PackingListRecord, action: PackingListRowAction) {
    if (action === "open") openEditDialog(record.id)
    else if (action === "delete") setDeleteTarget(record)
    else void downloadDocument(record, action)
  }

  // ---------- render ----------

  const activeTotal = meta?.total ?? records.length
  const deletedTotal = deletedMeta?.total ?? deletedRecords.length
  const editorReadOnly = editorMode !== "create" && (!access?.canUpdate || editorInfo?.shipmentStatus === "CANCELLED")
  const editorTarget: Target | null = editingId && editorInfo ? { id: editingId, packingListNo: editorInfo.packingListNo } : null

  const problem =
    loadedAccess?.key === accessKey && !loadedAccess.rules.canView
      ? {
          title: loadedAccess.error ? "Unable to load access" : "Access denied",
          description:
            loadedAccess.error || "You do not have permission to view the Packing List menu for the selected organization and company.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load packing lists", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising orders"
      title="Packing Lists"
      description="টপ বারের কোম্পানির শিপমেন্টের প্যাকিং লিস্ট: কোন কার্টনে কোন PO / স্টাইল / কালারের কোন সাইজ কত পিস (Solid বা Assorted), কার্টনের মাপ ও ওজন। মোট কার্টন, Net / Gross ওজন ও CBM শিপমেন্টের Cargo হয়ে যায়।"
      badges={
        problem
          ? []
          : [
              { label: `Total ${activeTotal}`, variant: "secondary" },
              { label: `Deleted ${deletedTotal}` },
              ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
            ]
      }
      onRefresh={triggerRefresh}
      onCreate={!problem && access?.canCreate ? openCreateDialog : undefined}
      createLabel="New packing list"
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
              <EmptyState title={problem.title} description={problem.description} actionLabel={problem.actionLabel} onAction={triggerRefresh} />
            </>
          ) : (
            <>
              {header}

              {recentlyDeleted && access?.canDelete ? (
                <Card className="border-amber-200 bg-amber-50/80 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted packing list</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                          {packingListLabel(recentlyDeleted)} মুছে ফেলা হয়েছে; এখনো ফিরিয়ে আনা যাবে।
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="rounded-xl border-amber-300 bg-white/70 text-amber-950 hover:bg-white dark:border-amber-400/40 dark:bg-transparent dark:text-amber-50"
                          onClick={() => openPendingAction(recentlyDeleted, "restore")}
                        >
                          <Undo2 className="size-3.5" />
                          Restore
                        </Button>
                        <Button type="button" variant="destructive" className="rounded-xl" onClick={() => openPendingAction(recentlyDeleted, "permanent")}>
                          <Trash2 className="size-3.5" />
                          Delete permanently
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              <ActivePackingListsSection
                data={records}
                meta={meta}
                loading={loading}
                page={page}
                limit={limit}
                filters={activeFilters}
                loaders={filterLoaders}
                access={access ?? NO_ACCESS}
                onFilterChange={(next) => {
                  setActiveFilters(next)
                  setPage(1)
                }}
                onPageChange={setPage}
                onLimitChange={setLimit}
                onAction={handleRowAction}
              />

              <DeletedPackingListsSection
                data={deletedRecords}
                meta={deletedMeta}
                loading={loading}
                page={deletedPage}
                limit={deletedLimit}
                filters={deletedFilters}
                loaders={filterLoaders}
                access={access ?? NO_ACCESS}
                onFilterChange={(next) => {
                  setDeletedFilters(next)
                  setDeletedPage(1)
                }}
                onPageChange={setDeletedPage}
                onLimitChange={setDeletedLimit}
                onOpenAction={openPendingAction}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <PackingListFormDialog
        open={editorOpen}
        mode={editorMode}
        readOnly={editorReadOnly}
        view={
          editorMode === "view"
            ? {
                onAddNew: access?.canCreate ? openCreateDialog : undefined,
                onEdit: () => {
                  setEditorErrors([])
                  setEditorMode("edit")
                },
              }
            : undefined
        }
        loading={editorLoading}
        submitting={editorSubmitting}
        values={editorValues}
        info={editorInfo}
        errors={editorErrors}
        loadShipments={loadShipments}
        onValuesChange={setEditorValues}
        onShipmentChange={(shipment) => void changeShipment(shipment)}
        onExport={editorTarget && !editorLoading ? (kind) => void downloadDocument(editorTarget, kind) : undefined}
        exporting={Boolean(downloading && downloading.id === editingId)}
        onDelete={editorTarget && access?.canDelete && !editorLoading ? () => setDeleteTarget(editorTarget) : undefined}
        configurationCtx={selectedOrganizationId && !editorReadOnly ? ctx : undefined}
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={() => void submitEditor()}
      />

      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete packing list"
        description={`${packingListLabel(deleteTarget)} মুছে ফেলা হবে; ডিলিটেড তালিকা থেকে ফিরিয়ে আনা যাবে। শিপমেন্টের Cargo-র কার্টন, ওজন ও CBM যেমন আছে তেমনই থাকবে। এর নম্বর আর কাউকে দেওয়া হবে না।`}
        confirmLabel="Delete"
        destructive
        working={deleteWorking}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={() => void confirmSoftDelete()}
      />

      <AppConfirmDialog
        open={Boolean(pendingTarget && pendingMode)}
        title={pendingMode === "permanent" ? "Delete packing list permanently" : "Restore packing list"}
        description={
          pendingMode === "permanent"
            ? `${packingListLabel(pendingTarget)} চিরতরে মুছে ফেলা হবে; এটি আর ফিরিয়ে আনা যাবে না।`
            : `${packingListLabel(pendingTarget)} আবার সক্রিয় তালিকায় ফিরে আসবে (শিপমেন্টে আর কোনো প্যাকিং লিস্ট না থাকলে)।`
        }
        confirmLabel={pendingMode === "permanent" ? "Delete permanently" : "Restore"}
        destructive={pendingMode === "permanent"}
        working={pendingWorking}
        onOpenChange={(open) => {
          if (!open) {
            setPendingTarget(null)
            setPendingMode(null)
          }
        }}
        onConfirm={() => void confirmPendingAction()}
      />
    </div>
  )
}
