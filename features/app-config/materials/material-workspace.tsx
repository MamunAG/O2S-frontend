"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Loader2, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxLoadResult, AppComboboxOption } from "@/components/app-combobox"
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
import {
  createMaterialGroup,
  fetchMaterialGroup,
  fetchMaterialGroups,
  updateMaterialGroup,
} from "@/features/app-config/material-groups/material-group.service"
import { createUnit, fetchUnit, fetchUnits, updateUnit } from "@/features/app-config/units/unit.service"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { isOrganizationAdmin } from "@/lib/iam-access"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActiveMaterialsSection, EmptyState } from "./component/active-materials-section"
import { MaterialFormDialog } from "./component/material-form-dialog"
import { MaterialUploadDialog } from "./component/material-upload-dialog"
import { DeletedMaterialsSection, type DeletedMaterialActionMode } from "./component/deleted-materials-section"
import {
  createMaterial,
  downloadMaterialUploadTemplate,
  fetchMaterial,
  fetchMaterials,
  MaterialUploadForbiddenError,
  MaterialUploadReportError,
  permanentlyDeleteMaterial,
  restoreMaterial,
  saveMaterialUpload,
  softDeleteMaterial,
  updateMaterial,
  uploadMaterialImageFile,
  verifyMaterialUpload,
} from "./material.service"
import { MATERIAL_IMAGE_MAX_SIZE_BYTES, MATERIAL_IMAGE_TOO_LARGE_MESSAGE } from "./material.constants"
import {
  EMPTY_FILTERS,
  EMPTY_FORM_VALUES,
  quickAddKey,
  type MaterialAccessRules,
  type MaterialFilterValues,
  type MaterialFormValues,
  type MaterialRecord,
  type MaterialUploadMissingGroup,
  type MaterialUploadMissingItem,
  type MaterialUploadQuickAdd,
  type MaterialUploadState,
  type MaterialUploadVerified,
  type PaginationMeta,
} from "./material.types"

// "view": where a save lands (R32): the saved record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

const MATERIAL_MENU_NAME = "Material Entry"

const NO_ACCESS: MaterialAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: MaterialAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

/** The name shown in dialogs and the recently-deleted banner. */
function getMaterialLabel(material: MaterialRecord) {
  return material.name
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
  material,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  material: MaterialRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete material</AlertDialogTitle>
          <AlertDialogDescription>
            This will soft delete{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {material ? getMaterialLabel(material) : "this material"}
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
  material,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  action: DeletedMaterialActionMode
  material: MaterialRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const title = action === "restore" ? "Restore material" : "Delete material permanently"
  const description =
    action === "restore"
      ? "Bring this material back into the active list."
      : "This will permanently remove the material record and cannot be undone."

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {description}{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {material ? getMaterialLabel(material) : "this material"}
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

export function MaterialWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [materials, setMaterials] = useState<MaterialRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<MaterialFilterValues>(EMPTY_FILTERS)

  const [deletedMaterials, setDeletedMaterials] = useState<MaterialRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<MaterialFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorError, setEditorError] = useState("")
  const [editorValues, setEditorValues] = useState<MaterialFormValues>(EMPTY_FORM_VALUES)
  const [editorUnit, setEditorUnit] = useState<AppComboboxOption | null>(null)
  const [editorMaterialGroup, setEditorMaterialGroup] = useState<AppComboboxOption | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState("")
  const [imageUploading, setImageUploading] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  // Goes up whenever the dialog opens or closes, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [deleteTarget, setDeleteTarget] = useState<MaterialRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<MaterialRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<MaterialRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedMaterialActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)
  const [downloadingTemplate, setDownloadingTemplate] = useState(false)
  const [upload, setUpload] = useState<MaterialUploadState | null>(null)
  // Goes up whenever the upload dialog starts on a file or closes, so a slow answer for an earlier one is dropped.
  const uploadSessionRef = useRef(0)

  const organizationId = selectedOrganizationId || undefined

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{
    key: string
    rules: MaterialAccessRules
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
    setEditorUnit(null)
    setEditorMaterialGroup(null)
    setImagePreviewUrl("")
    setImageUploading(false)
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
    const request: Promise<MaterialAccessRules> =
      user?.role === "admin"
        ? Promise.resolve(FULL_ACCESS)
        : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MATERIAL_MENU_NAME })

    // Saving an uploaded file is for the organization's admins, whatever the menu grants.
    Promise.all([request, isOrganizationAdmin({ apiUrl, accessToken: token, user, organizationId: organizationId ?? "" })])
      .then(([rules, canSaveUpload]) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, canSaveUpload, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your material menu access right now.")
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
      fetchMaterials({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId }),
      canSeeDeleted
        ? fetchMaterials({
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
        setMaterials(active.items)
        setMeta(active.meta)
        setDeletedMaterials(deleted?.items ?? [])
        setDeletedMeta(deleted?.meta ?? null)
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load materials right now.")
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
    setEditorUnit(null)
    setEditorMaterialGroup(null)
    setImagePreviewUrl("")
    setImageUploading(false)
    setEditorOpen(true)
  }

  // R32: loads a record into the open dialog, as its edit form or (after a save) its read-only view
  const openRecord = useCallback(async (id: string, mode: EditorMode) => {
    const session = ++editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setEditorMode(mode)
    setEditingId(id)
    setEditorValues(EMPTY_FORM_VALUES)
    setEditorUnit(null)
    setEditorMaterialGroup(null)
    setImagePreviewUrl("")
    setImageUploading(false)
    setEditorOpen(true)
    setEditorLoading(true)
    setEditorError("")

    try {
      const token = readToken()
      if (!token) return

      const rec = await fetchMaterial({ apiUrl, accessToken: token, id, organizationId })
      if (!isCurrent()) return

      setEditorValues({
        name: rec.name ?? "",
        code: rec.code ?? "",
        description: rec.description ?? "",
        unitId: rec.unitId ?? "",
        materialGroupId: rec.materialGroupId ?? "",
        imageId: rec.imageId ?? "",
        isActive: rec.isActive !== false,
      })
      setEditorUnit(rec.unit ? { value: rec.unit.id, label: rec.unit.name } : null)
      setEditorMaterialGroup(rec.materialGroup ? { value: rec.materialGroup.id, label: rec.materialGroup.name } : null)
      setImagePreviewUrl(
        rec.image?.public_url?.trim() || rec.image?.file_url?.trim() || rec.image?.thumbnail_url?.trim() || "",
      )
    } catch (caught) {
      if (!isCurrent()) return
      const message = errorMessage(caught, "Unable to load the material record right now.")
      if (!handleAuthFailure(message)) {
        setEditorError(message)
        toast.error(message)
      }
    } finally {
      if (isCurrent()) setEditorLoading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  const openEditDialog = useCallback((id: string) => openRecord(id, "edit"), [openRecord])

  const loadUnitOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams): Promise<AppComboboxLoadResult<AppComboboxOption>> => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      const response = await fetchUnits({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { name: query, isActive: "true" },
        organizationId,
      })

      return {
        items: response.items.map((unit) => ({ value: unit.id, label: unit.name })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  const loadMaterialGroupOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams): Promise<AppComboboxLoadResult<AppComboboxOption>> => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      const response = await fetchMaterialGroups({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { name: query, isActive: "true" },
        organizationId,
      })

      return {
        items: response.items.map((group) => ({ value: group.id, label: group.name })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  const uploadMaterialImage = useCallback(async (file: File | null | undefined) => {
    if (!file) return

    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.")
      return
    }

    if (file.size > MATERIAL_IMAGE_MAX_SIZE_BYTES) {
      toast.error(MATERIAL_IMAGE_TOO_LARGE_MESSAGE)
      return
    }

    const token = readToken()
    if (!token) return

    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setImageUploading(true)
    try {
      const record = await uploadMaterialImageFile({ apiUrl, accessToken: token, file, organizationId })
      if (!isCurrent()) return

      setEditorValues((current) => ({ ...current, imageId: String(record.file_id) }))
      setImagePreviewUrl(record.public_url?.trim() || record.file_url?.trim() || record.thumbnail_url?.trim() || "")
      toast.success("Image uploaded. It will be saved with the material.")
    } catch (caught) {
      const message = errorMessage(caught, "Unable to upload the material image right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      if (isCurrent()) setImageUploading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  // The dialog calls this only with values that pass its checks.
  const submitEditor = useCallback(async (values: MaterialFormValues) => {
    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setEditorSubmitting(true)
    setEditorError("")

    try {
      const token = readToken()
      if (!token) return

      let savedId: string | null = null
      if (editorMode === "create") {
        const created = await createMaterial({ apiUrl, accessToken: token, payload: values, organizationId })
        toast.success("Material created successfully.")
        savedId = String(created.id)
      } else if (editingId != null) {
        await updateMaterial({ apiUrl, accessToken: token, id: editingId, payload: values, organizationId })
        toast.success("Material updated successfully.")
        savedId = editingId
      }

      // R32: the dialog stays open on the saved record, read only (Close | Add New | Edit), read back from the API
      if (isCurrent() && savedId) {
        setEditorSubmitting(false)
        void openRecord(savedId, "view")
      }
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to save the material right now.")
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

      await softDeleteMaterial({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
      setRecentlyDeleted(deleteTarget)
      setDeleteTarget(null)
      toast.success("Material moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the material right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const openPendingAction = useCallback((material: MaterialRecord, mode: DeletedMaterialActionMode) => {
    setPendingTarget(material)
    setPendingMode(mode)
  }, [])

  const confirmPendingAction = useCallback(async () => {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)

    try {
      const token = readToken()
      if (!token) return

      if (pendingMode === "restore") {
        await restoreMaterial({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Material restored successfully.")
      } else {
        await permanentlyDeleteMaterial({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Material deleted permanently.")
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
      const blob = await downloadMaterialUploadTemplate({ apiUrl, accessToken: token, organizationId })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = "material-upload-template.xlsx"
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (caught) {
      const message = errorMessage(caught, "Unable to download the material template right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDownloadingTemplate(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  /** Adds (or activates) a record the file names, through that record's own service; Verify again then finds it. */
  const quickAdd = useCallback(async (group: MaterialUploadMissingGroup, item: MaterialUploadMissingItem) => {
    const session = uploadSessionRef.current
    const mark = (state: MaterialUploadQuickAdd) => {
      if (uploadSessionRef.current !== session) return
      setUpload((current) =>
        current?.phase === "report"
          ? { ...current, quickAdds: { ...current.quickAdds, [quickAddKey(group.kind, item.value)]: state } }
          : current,
      )
    }

    mark({ status: "saving" })
    try {
      const token = readToken()
      if (!token) return

      const call = { apiUrl, accessToken: token, organizationId }
      const id = item.existingId
      if (item.reason === "inactive" && id) {
        // The record keeps its own values; only its active flag changes.
        if (group.kind === "unit") {
          const unit = await fetchUnit({ ...call, id })
          await updateUnit({ ...call, id, payload: { name: unit.name, isActive: true } })
        } else {
          const materialGroup = await fetchMaterialGroup({ ...call, id })
          await updateMaterialGroup({
            ...call,
            id,
            payload: { name: materialGroup.name, description: materialGroup.description ?? "", isActive: true },
          })
        }
      } else if (group.kind === "unit") {
        await createUnit({ ...call, payload: { name: item.value, isActive: true } })
      } else {
        await createMaterialGroup({ ...call, payload: { name: item.value, description: "", isActive: true } })
      }
      mark({ status: "saved" })
    } catch (caught) {
      const message = errorMessage(caught, `Unable to save the ${group.label.toLowerCase()} right now.`)
      if (handleAuthFailure(message)) return
      mark({ status: "failed", message })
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

      const verified = await verifyMaterialUpload({ apiUrl, accessToken: token, file, organizationId })
      if (isCurrent()) setUpload({ phase: "verified", file, verified })
    } catch (caught) {
      if (!isCurrent()) return
      if (caught instanceof MaterialUploadReportError) {
        setUpload({ phase: "report", file, report: caught.report, quickAdds: {} })
        return
      }
      const message = errorMessage(caught, "Unable to check the material file right now.")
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
  const saveUpload = useCallback(async (file: File, verified: MaterialUploadVerified) => {
    const session = uploadSessionRef.current
    const isCurrent = () => uploadSessionRef.current === session

    setUpload({ phase: "saving", file, verified })
    try {
      const token = readToken()
      if (!token) return

      const saved = await saveMaterialUpload({ apiUrl, accessToken: token, file, organizationId })
      toast.success(`${saved.inserted} ${saved.inserted === 1 ? "material" : "materials"} saved.`)
      if (isCurrent()) closeUpload()
      triggerRefresh()
    } catch (caught) {
      if (caught instanceof MaterialUploadReportError) {
        if (isCurrent()) setUpload({ phase: "report", file, report: caught.report, quickAdds: {} })
        return
      }
      if (caught instanceof MaterialUploadForbiddenError) {
        if (isCurrent()) setUpload({ phase: "verified", file, verified, forbidden: true })
        return
      }
      const message = errorMessage(caught, "Unable to save the materials right now.")
      if (handleAuthFailure(message)) return
      toast.error(message)
      if (isCurrent()) setUpload({ phase: "verified", file, verified })
    }
  }, [apiUrl, closeUpload, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const activeTotal = meta?.total ?? materials.length
  const deletedTotal = deletedMeta?.total ?? deletedMaterials.length
  const activeOnPage = materials.filter((material) => material.isActive !== false).length

  // The state shown instead of the tables, if any.
  const problem =
    access && !access.canView
      ? {
          title: "Material access unavailable",
          description:
            loadedAccess?.error || "You do not have permission to view the Material Entry menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load materials", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="App configuration"
      title="Material Entry"
      description="Create, review, and maintain material records for the selected organization."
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
            recordsLabel="materials"
            downloading={downloadingTemplate}
            uploading={upload?.phase === "verifying" || upload?.phase === "saving"}
            onDownload={() => void downloadTemplate()}
            onUpload={(file) => void pickUpload(file)}
          />
        ) : undefined
      }
      onCreate={!problem && access?.canCreate ? openCreateDialog : undefined}
      createLabel="New material"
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
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted material</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                          {getMaterialLabel(recentlyDeleted)} was soft deleted and can still be restored.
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

              <ActiveMaterialsSection
                data={materials}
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
                <DeletedMaterialsSection
                  data={deletedMaterials}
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

      <MaterialFormDialog
        open={editorOpen}
        loading={editorLoading}
        submitting={editorSubmitting}
        error={editorError}
        mode={editorMode}
        values={editorValues}
        onValuesChange={setEditorValues}
        unit={editorUnit}
        onUnitChange={setEditorUnit}
        loadUnitOptions={loadUnitOptions}
        materialGroup={editorMaterialGroup}
        onMaterialGroupChange={setEditorMaterialGroup}
        loadMaterialGroupOptions={loadMaterialGroupOptions}
        imagePreviewUrl={imagePreviewUrl}
        imageUploading={imageUploading}
        onImageUpload={(file) => void uploadMaterialImage(file)}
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

      <MaterialUploadDialog
        upload={upload}
        canSave={loadedAccess?.canSaveUpload ?? false}
        onQuickAdd={(group, item) => void quickAdd(group, item)}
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
        material={deleteTarget}
        working={deleteWorking}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={confirmSoftDelete}
      />

      <DeletedActionDialog
        open={Boolean(pendingTarget && pendingMode)}
        action={pendingMode ?? "restore"}
        material={pendingTarget}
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
