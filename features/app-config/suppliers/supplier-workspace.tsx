"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Loader2, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import { AppBulkUploadMenu } from "@/components/app-bulk-upload-menu"
import { ModulePageHeader } from "@/components/module-page-header"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { isOrganizationAdmin } from "@/lib/iam-access"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActiveSuppliersSection, EmptyState } from "./component/active-suppliers-section"
import { SupplierFormDialog } from "./component/supplier-form-dialog"
import { SupplierUploadDialog } from "./component/supplier-upload-dialog"
import { DeletedSuppliersSection, type DeletedSupplierActionMode } from "./component/deleted-suppliers-section"
import {
  createSupplier,
  downloadSupplierUploadTemplate,
  fetchSupplier,
  fetchSuppliers,
  permanentlyDeleteSupplier,
  restoreSupplier,
  saveSupplierUpload,
  softDeleteSupplier,
  SupplierUploadForbiddenError,
  SupplierUploadReportError,
  updateSupplier,
  verifySupplierUpload,
} from "./supplier.service"
import {
  EMPTY_FILTERS,
  EMPTY_FORM_VALUES,
  type SupplierAccessRules,
  type SupplierFilterValues,
  type SupplierFormValues,
  type SupplierRecord,
  type SupplierUploadState,
  type SupplierUploadVerified,
  type PaginationMeta,
} from "./supplier.types"

// "view": where a save lands (R32): the saved record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

const SUPPLIER_MENU_NAME = "Supplier Entry"

const NO_ACCESS: SupplierAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: SupplierAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

/** The name shown in dialogs and the recently-deleted banner. */
function getSupplierLabel(supplier: SupplierRecord) {
  return supplier.name
}

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

function DeleteConfirmDialog({
  open,
  supplier,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  supplier: SupplierRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete supplier</AlertDialogTitle>
          <AlertDialogDescription>
            This will soft delete{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {supplier ? getSupplierLabel(supplier) : "this supplier"}
            </span>
            . You can restore it from the deleted list before removing it permanently.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={working}>
            {working ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function DeletedActionDialog({
  open,
  action,
  supplier,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  action: DeletedSupplierActionMode
  supplier: SupplierRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const title = action === "restore" ? "Restore supplier" : "Delete supplier permanently"
  const description =
    action === "restore"
      ? "Bring this supplier back into the active list."
      : "This will permanently remove the supplier record and cannot be undone."

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {description}{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {supplier ? getSupplierLabel(supplier) : "this supplier"}
            </span>
            .
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant={action === "restore" ? "default" : "destructive"} onClick={onConfirm} disabled={working}>
            {working ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {action === "restore" ? "Restore" : "Delete permanently"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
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
      <Card className={CARD_CLASS}>
        <CardContent className="px-3 py-2 sm:px-4">
          <div className="h-5 w-44 rounded-full bg-slate-200 dark:bg-slate-800" />
        </CardContent>
      </Card>
    </>
  )
}

export function SupplierWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<SupplierFilterValues>(EMPTY_FILTERS)

  const [deletedSuppliers, setDeletedSuppliers] = useState<SupplierRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<SupplierFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorError, setEditorError] = useState("")
  const [editorValues, setEditorValues] = useState<SupplierFormValues>(EMPTY_FORM_VALUES)
  const [editingId, setEditingId] = useState<string | null>(null)
  // Goes up whenever the dialog opens or closes, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [deleteTarget, setDeleteTarget] = useState<SupplierRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<SupplierRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<SupplierRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedSupplierActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)
  const [downloadingTemplate, setDownloadingTemplate] = useState(false)
  const [upload, setUpload] = useState<SupplierUploadState | null>(null)
  // Goes up whenever the upload dialog starts on a file or closes, so a slow answer for an earlier one is dropped.
  const uploadSessionRef = useRef(0)

  const organizationId = selectedOrganizationId || undefined

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{
    key: string
    rules: SupplierAccessRules
    canSaveUpload: boolean
    error: string
  } | null>(null)
  const access = loadedAccess?.rules ?? null

  const requestKey = JSON.stringify([
    page, limit, activeFilters, deletedPage, deletedLimit, deletedFilters, organizationId, refreshVersion,
  ])
  const [loaded, setLoaded] = useState<{ key: string; organizationId: string | undefined; error: string } | null>(null)
  const loading = loaded?.key !== requestKey
  const error = !loading && loaded ? loaded.error : ""

  const handleAuthFailure = useCallback(
    (message: string) => {
      if (!isAuthFailure(message)) return false

      endSession()
      return true
    },
    [],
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
    setEditorValues(EMPTY_FORM_VALUES)
    setEditorError("")
    setEditorLoading(false)
    setEditorSubmitting(false)
    setEditingId(null)
  }, [])

  const closeUpload = useCallback(() => {
    uploadSessionRef.current += 1
    setUpload(null)
  }, [])

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = (event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()) || ""
      if (next === selectedOrganizationId) return
      setSelectedOrganizationId(next)
      // the pages, the filters and anything open belong to the organization just left
      setPage(1)
      setActiveFilters(EMPTY_FILTERS)
      setDeletedPage(1)
      setDeletedFilters(EMPTY_FILTERS)
      closeEditor()
      closeUpload()
      setDeleteTarget(null)
      setRecentlyDeleted(null)
      setPendingTarget(null)
      setPendingMode(null)
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [closeEditor, closeUpload, selectedOrganizationId])

  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  // What the user may do here; a global admin skips the menu check.
  useEffect(() => {
    const token = readToken()
    if (!token) return

    let cancelled = false
    const user = parseStoredAuthUser(window.localStorage.getItem("auth_user"))
    const request: Promise<SupplierAccessRules> =
      user?.role === "admin"
        ? Promise.resolve(FULL_ACCESS)
        : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: SUPPLIER_MENU_NAME })

    // Saving an uploaded file is for the organization's admins, whatever the menu grants.
    Promise.all([request, isOrganizationAdmin({ apiUrl, accessToken: token, user, organizationId: organizationId ?? "" })])
      .then(([rules, canSaveUpload]) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, canSaveUpload, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your supplier menu access right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoadedAccess({ key: accessKey, rules: NO_ACCESS, canSaveUpload: false, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [accessKey, apiUrl, handleAuthFailure, organizationId, readToken])

  const canLoad = loadedAccess?.key === accessKey && loadedAccess.rules.canView
  const canSeeDeleted = Boolean(access?.canView)

  // Loads the active and the deleted page together; a newer request cancels the older one's result.
  useEffect(() => {
    if (!canLoad) return

    const token = readToken()
    if (!token) return

    let cancelled = false

    Promise.all([
      fetchSuppliers({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId }),
      canSeeDeleted
        ? fetchSuppliers({
            apiUrl,
            accessToken: token,
            page: deletedPage,
            limit: deletedLimit,
            filters: deletedFilters,
            deletedOnly: true,
            organizationId,
          })
        : null,
    ])
      .then(([active, deleted]) => {
        if (cancelled) return
        setSuppliers(active.items)
        setMeta(active.meta)
        setDeletedSuppliers(deleted?.items ?? [])
        setDeletedMeta(deleted?.meta ?? null)
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load suppliers right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, apiUrl, canLoad, canSeeDeleted, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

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

      const rec = await fetchSupplier({ apiUrl, accessToken: token, id, organizationId })
      if (!isCurrent()) return

      setEditorValues({
        name: rec.name ?? "",
        code: rec.code ?? "",
        contact: rec.contact ?? "",
        email: rec.email ?? "",
        address: rec.address ?? "",
        remarks: rec.remarks ?? "",
        isActive: rec.isActive !== false,
      })
    } catch (caught) {
      if (!isCurrent()) return
      const message = errorMessage(caught, "Unable to load the supplier record right now.")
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
  const submitEditor = useCallback(async (values: SupplierFormValues) => {
    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setEditorSubmitting(true)
    setEditorError("")

    try {
      const token = readToken()
      if (!token) return

      let savedId: string | null = null
      if (editorMode === "create") {
        const created = await createSupplier({ apiUrl, accessToken: token, payload: values, organizationId })
        toast.success("Supplier created successfully.")
        savedId = String(created.id)
      } else if (editingId != null) {
        await updateSupplier({ apiUrl, accessToken: token, id: editingId, payload: values, organizationId })
        toast.success("Supplier updated successfully.")
        savedId = editingId
      }

      // R32: the dialog stays open on the saved record, read only (Close | Add New | Edit), read back from the API
      if (isCurrent() && savedId) {
        setEditorSubmitting(false)
        void openRecord(savedId, "view")
      }
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to save the supplier right now.")
      if (!handleAuthFailure(message)) {
        if (isCurrent()) setEditorError(message)
        toast.error(message)
      }
    } finally {
      if (isCurrent()) setEditorSubmitting(false)
    }
  }, [apiUrl, openRecord, editingId, editorMode, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const confirmSoftDelete = useCallback(async () => {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)

    try {
      const token = readToken()
      if (!token) return

      await softDeleteSupplier({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
      setRecentlyDeleted(deleteTarget)
      setDeleteTarget(null)
      toast.success("Supplier moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the supplier right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const openPendingAction = useCallback((supplier: SupplierRecord, mode: DeletedSupplierActionMode) => {
    setPendingTarget(supplier)
    setPendingMode(mode)
  }, [])

  const confirmPendingAction = useCallback(async () => {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)

    try {
      const token = readToken()
      if (!token) return

      if (pendingMode === "restore") {
        await restoreSupplier({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Supplier restored successfully.")
      } else {
        await permanentlyDeleteSupplier({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Supplier deleted permanently.")
      }

      if (recentlyDeleted?.id === pendingTarget.id) setRecentlyDeleted(null)
      setPendingTarget(null)
      setPendingMode(null)
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to complete the delete action right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setPendingWorking(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, pendingMode, pendingTarget, pendingWorking, readToken, recentlyDeleted, triggerRefresh])

  const downloadTemplate = useCallback(async () => {
    const token = readToken()
    if (!token) return

    setDownloadingTemplate(true)
    try {
      const blob = await downloadSupplierUploadTemplate({ apiUrl, accessToken: token, organizationId })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = "supplier-upload-template.xlsx"
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (caught) {
      const message = errorMessage(caught, "Unable to download the supplier template right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDownloadingTemplate(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  /** Step 1: the API checks the file and saves nothing; the dialog shows its answer. */
  const verifyUpload = useCallback(async (file: File) => {
    const session = ++uploadSessionRef.current
    const isCurrent = () => uploadSessionRef.current === session

    setUpload({ phase: "verifying", file })
    try {
      const token = readToken()
      if (!token) return

      const verified = await verifySupplierUpload({ apiUrl, accessToken: token, file, organizationId })
      if (isCurrent()) setUpload({ phase: "verified", file, verified })
    } catch (caught) {
      if (!isCurrent()) return
      if (caught instanceof SupplierUploadReportError) {
        setUpload({ phase: "report", file, report: caught.report })
        return
      }
      const message = errorMessage(caught, "Unable to check the supplier file right now.")
      if (!handleAuthFailure(message)) setUpload({ phase: "failed", file, message })
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  /** A picked file. Its bytes are copied, so editing it on disk does not break Verify again or Save. */
  const pickUpload = useCallback(async (file: File) => {
    try {
      await verifyUpload(new File([await file.arrayBuffer()], file.name, { type: file.type }))
    } catch {
      toast.error("The file could not be read. Pick it again.")
    }
  }, [verifyUpload])

  /** Step 2: the API checks the file again, then saves every row or none. */
  const saveUpload = useCallback(async (file: File, verified: SupplierUploadVerified) => {
    const session = uploadSessionRef.current
    const isCurrent = () => uploadSessionRef.current === session

    setUpload({ phase: "saving", file, verified })
    try {
      const token = readToken()
      if (!token) return

      const saved = await saveSupplierUpload({ apiUrl, accessToken: token, file, organizationId })
      toast.success(`${saved.inserted} ${saved.inserted === 1 ? "supplier" : "suppliers"} saved.`)
      if (isCurrent()) closeUpload()
      triggerRefresh()
    } catch (caught) {
      if (caught instanceof SupplierUploadReportError) {
        if (isCurrent()) setUpload({ phase: "report", file, report: caught.report })
        return
      }
      if (caught instanceof SupplierUploadForbiddenError) {
        if (isCurrent()) setUpload({ phase: "verified", file, verified, forbidden: true })
        return
      }
      const message = errorMessage(caught, "Unable to save the suppliers right now.")
      if (handleAuthFailure(message)) return
      toast.error(message)
      if (isCurrent()) setUpload({ phase: "verified", file, verified })
    }
  }, [apiUrl, closeUpload, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const activeTotal = meta?.total ?? suppliers.length
  const deletedTotal = deletedMeta?.total ?? deletedSuppliers.length
  const activeOnPage = suppliers.filter((supplier) => supplier.isActive !== false).length

  // The state shown instead of the tables, if any.
  const problem =
    access && !access.canView
      ? {
          title: "Supplier access unavailable",
          description:
            loadedAccess?.error || "You do not have permission to view the Supplier Entry menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load suppliers", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="App configuration"
      title="Supplier Entry"
      description="Create, review, and maintain supplier records for the selected organization."
      badges={
        problem
          ? []
          : [
              { label: `Total ${activeTotal}`, variant: "secondary" },
              { label: `Active ${activeOnPage}` },
              ...(canSeeDeleted ? [{ label: `Deleted ${deletedTotal}` }] : []),
              ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
            ]
      }
      onRefresh={triggerRefresh}
      leadingActions={
        !problem && access?.canView ? (
          <AppBulkUploadMenu
            recordsLabel="suppliers"
            downloading={downloadingTemplate}
            uploading={upload?.phase === "verifying" || upload?.phase === "saving"}
            onDownload={() => void downloadTemplate()}
            onUpload={(file) => void pickUpload(file)}
          />
        ) : undefined
      }
      onCreate={!problem && access?.canCreate ? openCreateDialog : undefined}
      createLabel="New supplier"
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

              {recentlyDeleted ? (
                <Card className="border-amber-200 bg-amber-50/80 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted supplier</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                          {getSupplierLabel(recentlyDeleted)} was soft deleted and can still be restored.
                        </p>
                      </div>
                      {access?.canDelete ? (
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
                          <Button
                            type="button"
                            variant="destructive"
                            className="rounded-xl"
                            onClick={() => openPendingAction(recentlyDeleted, "permanent")}
                          >
                            <Trash2 className="size-3.5" />
                            Delete permanently
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              <ActiveSuppliersSection
                data={suppliers}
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

              {canSeeDeleted ? (
                <DeletedSuppliersSection
                  data={deletedSuppliers}
                  meta={deletedMeta}
                  loading={loading}
                  page={deletedPage}
                  limit={deletedLimit}
                  filters={deletedFilters}
                  access={access ?? NO_ACCESS}
                  onFilterChange={(next) => {
                    setDeletedFilters(next)
                    setDeletedPage(1)
                  }}
                  onPageChange={setDeletedPage}
                  onLimitChange={setDeletedLimit}
                  onOpenAction={openPendingAction}
                />
              ) : null}
            </>
          )}
        </div>
      </ScrollArea>

      <SupplierFormDialog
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

      <SupplierUploadDialog
        upload={upload}
        canSave={loadedAccess?.canSaveUpload ?? false}
        onPick={(file) => void pickUpload(file)}
        onVerify={() => {
          if (upload) void verifyUpload(upload.file)
        }}
        onSave={() => {
          if (upload?.phase === "verified") void saveUpload(upload.file, upload.verified)
        }}
        onClose={closeUpload}
      />

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        supplier={deleteTarget}
        working={deleteWorking}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={confirmSoftDelete}
      />

      <DeletedActionDialog
        open={Boolean(pendingTarget && pendingMode)}
        action={pendingMode ?? "restore"}
        supplier={pendingTarget}
        working={pendingWorking}
        onOpenChange={(open) => {
          if (!open) {
            setPendingTarget(null)
            setPendingMode(null)
          }
        }}
        onConfirm={confirmPendingAction}
      />
    </div>
  )
}
