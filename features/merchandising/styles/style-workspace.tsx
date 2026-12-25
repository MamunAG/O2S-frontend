"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Loader2, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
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
import { fetchCurrencies } from "@/features/app-config/currencies/currency.service"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { fetchBuyers } from "@/features/merchandising/buyers/buyer.service"
import { selectOptions } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { fetchColors } from "@/features/merchandising/colors/color.service"
import { fetchEmbellishments } from "@/features/merchandising/embellishments/embellishment.service"
import { fetchSizes } from "@/features/merchandising/sizes/size.service"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActiveStylesSection, EmptyState } from "./component/active-styles-section"
import { StyleFormDialog } from "./component/style-form-dialog"
import { DeletedStylesSection, type DeletedStyleActionMode } from "./component/deleted-styles-section"
import {
  createStyle,
  fetchStyle,
  fetchStyles,
  permanentlyDeleteStyle,
  restoreStyle,
  softDeleteStyle,
  updateStyle,
  uploadStyleImageFile,
} from "./style.service"
import {
  EMPTY_FILTERS,
  EMPTY_FORM_VALUES,
  type PaginationMeta,
  type StyleAccessRules,
  type StyleFilterValues,
  type StyleFormError,
  type StyleFormValues,
  type StyleRecord,
  styleFormValuesFromRecord,
} from "./style.types"

// "view": where a save lands (R32): the saved style read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"
type LookupResult = { items: AppComboboxOption[]; hasNextPage: boolean }

const STYLE_MENU_NAME = "Style Setup"

const NO_ACCESS: StyleAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: StyleAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

/** The currency a new style starts with (matched on the currency code). */
const DEFAULT_CURRENCY_CODE = "USD"

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

/** The name shown in dialogs and the recently-deleted banner. */
function getStyleLabel(record: StyleRecord) {
  return record.styleNo?.trim() || record.styleName?.trim() || "this style"
}

const NUMBER_FIELDS = [
  ["cmSewing", "CM Sewing"],
  ["smvSewing", "SMV Sewing"],
  ["smvSewingSideSeam", "SMV Sewing Side Seam"],
  ["smvCutting", "SMV Cutting"],
  ["smvCuttingSideSeam", "SMV Cutting Side Seam"],
  ["smvFinishing", "SMV Finishing"],
] as const

/** The backend StyleValidator's checks that need no lookup. */
function validateStyle(values: StyleFormValues) {
  const errors: StyleFormError[] = []

  if (!values.styleNo.trim()) {
    errors.push({ section: "basic-info", message: "Style No is required." })
  } else if (values.styleNo.trim().length > 100) {
    errors.push({ section: "basic-info", message: "Style No must be 100 characters or fewer." })
  }

  if (!values.buyerId) errors.push({ section: "basic-info", message: "Buyer is required." })
  if (!values.currencyId) errors.push({ section: "basic-info", message: "Currency is required." })

  for (const [field, label] of NUMBER_FIELDS) {
    const value = Number(values[field].trim())
    if (!Number.isFinite(value) || value < 0) {
      errors.push({ section: "production-smv", message: `${label} must be a number, 0 or more.` })
    }
  }

  return errors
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
  record,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  record: StyleRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete style</AlertDialogTitle>
          <AlertDialogDescription>
            This will soft delete{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {record ? getStyleLabel(record) : "this style"}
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
  record,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  action: DeletedStyleActionMode
  record: StyleRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const title = action === "restore" ? "Restore style" : "Delete style permanently"
  const description =
    action === "restore"
      ? "Bring this style back into the active merchandising list."
      : "This will permanently remove the style record and cannot be undone."

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {description}{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {record ? getStyleLabel(record) : "this style"}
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

export function StyleWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [styles, setStyles] = useState<StyleRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<StyleFilterValues>(EMPTY_FILTERS)

  const [deletedStyles, setDeletedStyles] = useState<StyleRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<StyleFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorErrors, setEditorErrors] = useState<StyleFormError[]>([])
  const [editorValues, setEditorValues] = useState<StyleFormValues>(EMPTY_FORM_VALUES)
  const [editorBuyer, setEditorBuyer] = useState<AppComboboxOption | null>(null)
  const [editorCurrency, setEditorCurrency] = useState<AppComboboxOption | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState("")
  const [imageUploading, setImageUploading] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  // Goes up whenever the dialog opens or closes, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [deleteTarget, setDeleteTarget] = useState<StyleRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<StyleRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<StyleRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedStyleActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: StyleAccessRules; error: string } | null>(null)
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

  /** Empties the form; the setters never change, so neither does this. */
  const resetEditor = useCallback(() => {
    setEditorValues(EMPTY_FORM_VALUES)
    setEditorBuyer(null)
    setEditorCurrency(null)
    setEditorErrors([])
    setImagePreviewUrl("")
    setImageUploading(false)
  }, [])

  const closeEditor = useCallback(() => {
    editorSessionRef.current += 1
    setEditorOpen(false)
    resetEditor()
    setEditorLoading(false)
    setEditorSubmitting(false)
    setEditingId(null)
  }, [resetEditor])

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = (event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()) || ""
      if (next === selectedOrganizationId) return
      setSelectedOrganizationId(next)
      // the buyer filters, the pages and anything open belong to the organization just left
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
    const request: Promise<StyleAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: STYLE_MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your style menu access right now.")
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

    const token = readToken()
    if (!token) return

    let cancelled = false

    Promise.all([
      fetchStyles({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId }),
      fetchStyles({
        apiUrl,
        accessToken: token,
        page: deletedPage,
        limit: deletedLimit,
        filters: deletedFilters,
        deletedOnly: true,
        organizationId,
      }),
    ])
      .then(([active, deleted]) => {
        if (cancelled) return
        setStyles(active.items)
        setMeta(active.meta)
        setDeletedStyles(deleted.items)
        setDeletedMeta(deleted.meta)
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load styles right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, apiUrl, canLoad, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  const loadBuyerOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams): Promise<LookupResult> => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      const response = await fetchBuyers({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { name: query, isActive: "true" },
        organizationId,
      })

      return {
        items: response.items.map((buyer) => ({ value: buyer.id, label: buyer.displayName?.trim() || buyer.name })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  // M-19: the picked buyer's active brands / departments (select-options, no menu needed); none without a buyer.
  const loadBrandOptions = useCallback(
    async (params: AppComboboxLoadParams, buyerId: string): Promise<LookupResult> => {
      if (!buyerId) return { items: [], hasNextPage: false }
      return selectOptions({ apiUrl, organizationId: organizationId ?? "" }, "/merchandising/brand", (r) => String(r.name ?? ""), {
        buyerId,
        name: params.query,
        isActive: true,
        pageNumber: params.page,
        pageSize: params.limit,
      })
    },
    [apiUrl, organizationId],
  )

  const loadBuyerDepartmentOptions = useCallback(
    async (params: AppComboboxLoadParams, buyerId: string): Promise<LookupResult> => {
      if (!buyerId) return { items: [], hasNextPage: false }
      return selectOptions({ apiUrl, organizationId: organizationId ?? "" }, "/merchandising/buyer-department", (r) => String(r.name ?? ""), {
        buyerId,
        name: params.query,
        isActive: true,
        pageNumber: params.page,
        pageSize: params.limit,
      })
    },
    [apiUrl, organizationId],
  )

  const loadCurrencyOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams): Promise<LookupResult> => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      const response = await fetchCurrencies({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { currencyName: query },
        organizationId,
      })

      return {
        items: response.items.map((currency) => ({
          value: currency.id,
          label: currency.currencyName?.trim() || currency.currencyCode?.trim() || "Unnamed currency",
        })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  const loadColorOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams): Promise<LookupResult> => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      // Only the name: O2S ANDs its filters, so the display name too would hide colors whose two names differ.
      const response = await fetchColors({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { colorName: query },
        organizationId,
      })

      return {
        items: response.items
          .filter((color) => color.deleted_at == null && color.isActive !== false)
          .map((color) => ({
            value: color.id,
            label: color.colorDisplayName?.trim() || color.colorName?.trim() || "Unnamed color",
          })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  const loadSizeOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams): Promise<LookupResult> => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      const response = await fetchSizes({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { sizeName: query },
        organizationId,
      })

      return {
        items: response.items
          .filter((size) => size.deleted_at == null && size.isActive !== false)
          .map((size) => ({ value: size.id, label: size.sizeName?.trim() || "Unnamed size" })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  const loadEmbellishmentOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams): Promise<LookupResult> => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      const response = await fetchEmbellishments({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { name: query },
        organizationId,
      })

      return {
        items: response.items
          .filter((item) => item.deleted_at == null && item.isActive !== false)
          .map((item) => ({ value: item.id, label: item.name?.trim() || "Unnamed embellishment" })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  function openCreateDialog() {
    editorSessionRef.current += 1
    resetEditor()
    setEditorMode("create")
    setEditingId(null)
    setEditorOpen(true)
    void selectDefaultCurrency(editorSessionRef.current)
  }

  /** A new style starts in USD, unless the user picked a currency before the lookup answered. */
  async function selectDefaultCurrency(session: number) {
    const token = readToken()
    if (!token) return

    try {
      const response = await fetchCurrencies({
        apiUrl,
        accessToken: token,
        page: 1,
        limit: 10,
        filters: { currencyCode: DEFAULT_CURRENCY_CODE },
        organizationId,
      })
      const usd = response.items.find(
        (currency) => currency.currencyCode?.trim().toUpperCase() === DEFAULT_CURRENCY_CODE,
      )
      if (!usd || editorSessionRef.current !== session) return

      const option = {
        value: usd.id,
        label: usd.currencyName?.trim() || usd.currencyCode?.trim() || DEFAULT_CURRENCY_CODE,
      }
      setEditorValues((current) => (current.currencyId ? current : { ...current, currencyId: option.value }))
      setEditorCurrency((current) => current ?? option)
    } catch {
      // No default then: the user picks the currency, as before.
    }
  }

  // R32: loads a style into the open dialog, as its edit form or (after a save) its read-only view
  const openRecord = useCallback(async (id: string, mode: EditorMode) => {
    const session = ++editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    resetEditor()
    setEditorMode(mode)
    setEditingId(id)
    setEditorOpen(true)
    setEditorLoading(true)

    try {
      const token = readToken()
      if (!token) return

      const rec = await fetchStyle({ apiUrl, accessToken: token, id, organizationId })
      if (!isCurrent()) return

      setEditorValues(styleFormValuesFromRecord(rec))
      setEditorBuyer(
        rec.buyerId
          ? { value: rec.buyerId, label: rec.buyer?.displayName?.trim() || rec.buyer?.name?.trim() || "Unnamed buyer" }
          : null,
      )
      setEditorCurrency(
        rec.currencyId
          ? {
              value: rec.currencyId,
              label: rec.currency?.currencyName?.trim() || rec.currency?.currencyCode?.trim() || "Unnamed currency",
            }
          : null,
      )
      setImagePreviewUrl(
        rec.image?.public_url?.trim() || rec.image?.file_url?.trim() || rec.image?.file_path?.trim() || "",
      )
    } catch (caught) {
      if (!isCurrent()) return
      const message = errorMessage(caught, "Unable to load the style record right now.")
      if (!handleAuthFailure(message)) {
        setEditorErrors([{ section: "basic-info", message }])
        toast.error(message)
      }
    } finally {
      if (isCurrent()) setEditorLoading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken, resetEditor])

  const openEditDialog = useCallback((id: string) => openRecord(id, "edit"), [openRecord])

  const uploadStyleImage = useCallback(async (file: File | null | undefined) => {
    if (!file) return

    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.")
      return
    }

    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setImageUploading(true)

    try {
      const token = readToken()
      if (!token) return

      const record = await uploadStyleImageFile({ apiUrl, accessToken: token, file, organizationId })
      // The form it was picked for is closed: the image belongs to no other style.
      if (!isCurrent()) return

      setEditorValues((current) => ({ ...current, imageId: record.file_id }))
      setImagePreviewUrl(record.public_url?.trim() || record.file_url?.trim() || record.thumbnail_url?.trim() || "")
      toast.success("Image uploaded. It is saved with the style.")
    } catch (caught) {
      const message = errorMessage(caught, "Unable to upload the style image right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      if (isCurrent()) setImageUploading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  const submitEditor = useCallback(async (values: StyleFormValues) => {
    const errors = validateStyle(values)
    if (errors.length > 0) {
      setEditorErrors(errors)
      toast.error("Please complete the required style fields.")
      return
    }

    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setEditorSubmitting(true)
    setEditorErrors([])

    try {
      const token = readToken()
      if (!token) return

      let savedId: string | null = null
      if (editorMode === "create") {
        const created = await createStyle({ apiUrl, accessToken: token, payload: values, organizationId })
        toast.success("Style created successfully.")
        savedId = String(created.id)
      } else if (editingId != null) {
        await updateStyle({ apiUrl, accessToken: token, id: editingId, payload: values, organizationId })
        toast.success("Style updated successfully.")
        savedId = editingId
      }

      // R32: the dialog stays open on the saved style, read only (Close | Add New | Edit), read back from the API
      if (isCurrent() && savedId) {
        setEditorSubmitting(false)
        void openRecord(savedId, "view")
      }
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to save the style right now.")
      if (!handleAuthFailure(message)) {
        if (isCurrent()) setEditorErrors([{ section: "basic-info", message }])
        toast.error(message)
      }
    } finally {
      if (isCurrent()) setEditorSubmitting(false)
    }
  }, [apiUrl, editingId, editorMode, handleAuthFailure, openRecord, organizationId, readToken, triggerRefresh])

  const confirmSoftDelete = useCallback(async () => {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)

    try {
      const token = readToken()
      if (!token) return

      await softDeleteStyle({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
      setRecentlyDeleted(deleteTarget)
      setDeleteTarget(null)
      toast.success("Style moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the style right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const openPendingAction = useCallback((record: StyleRecord, mode: DeletedStyleActionMode) => {
    setPendingTarget(record)
    setPendingMode(mode)
  }, [])

  const confirmPendingAction = useCallback(async () => {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)

    try {
      const token = readToken()
      if (!token) return

      if (pendingMode === "restore") {
        await restoreStyle({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Style restored successfully.")
      } else {
        await permanentlyDeleteStyle({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Style deleted permanently.")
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

  const activeTotal = meta?.total ?? styles.length
  const deletedTotal = deletedMeta?.total ?? deletedStyles.length
  const activeOnPage = styles.filter((record) => record.isActive !== false).length

  // The state shown instead of the tables, if any.
  const problem =
    access && !access.canView
      ? {
          title: "Style access unavailable",
          description:
            loadedAccess?.error || "You do not have permission to view the Styles menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load styles", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising master data"
      title="Styles"
      description="Create, review, and maintain style records for the selected organization."
      badges={
        problem
          ? []
          : [
              { label: `Total ${activeTotal}`, variant: "secondary" },
              { label: `Active ${activeOnPage}` },
              { label: `Deleted ${deletedTotal}` },
              ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
            ]
      }
      onRefresh={triggerRefresh}
      onCreate={!problem && access?.canCreate ? openCreateDialog : undefined}
      createLabel="New style"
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
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted style</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                          {getStyleLabel(recentlyDeleted)} was soft deleted and can still be restored.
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

              <ActiveStylesSection
                data={styles}
                meta={meta}
                loading={loading}
                page={page}
                limit={limit}
                filters={activeFilters}
                access={access ?? NO_ACCESS}
                loadBuyerOptions={loadBuyerOptions}
                onFilterChange={(next) => {
                  setActiveFilters(next)
                  setPage(1)
                }}
                onPageChange={setPage}
                onLimitChange={setLimit}
                onEdit={openEditDialog}
                onDelete={setDeleteTarget}
              />

              <DeletedStylesSection
                data={deletedStyles}
                meta={deletedMeta}
                loading={loading}
                page={deletedPage}
                limit={deletedLimit}
                filters={deletedFilters}
                access={access ?? NO_ACCESS}
                loadBuyerOptions={loadBuyerOptions}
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

      <StyleFormDialog
        open={editorOpen}
        mode={editorMode}
        loading={editorLoading}
        submitting={editorSubmitting}
        values={editorValues}
        errors={editorErrors}
        selectedBuyer={editorBuyer}
        selectedCurrency={editorCurrency}
        imagePreviewUrl={imagePreviewUrl}
        imageUploading={imageUploading}
        loadBuyerOptions={loadBuyerOptions}
        loadCurrencyOptions={loadCurrencyOptions}
        loadBrandOptions={loadBrandOptions}
        loadBuyerDepartmentOptions={loadBuyerDepartmentOptions}
        loadColorOptions={loadColorOptions}
        loadSizeOptions={loadSizeOptions}
        loadEmbellishmentOptions={loadEmbellishmentOptions}
        onBuyerOptionChange={setEditorBuyer}
        onCurrencyOptionChange={setEditorCurrency}
        onImageUpload={uploadStyleImage}
        onValuesChange={setEditorValues}
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={() => void submitEditor(editorValues)}
        onAddNew={access?.canCreate ? openCreateDialog : undefined}
        onEdit={() => {
          setEditorErrors([])
          setEditorMode("edit")
        }}
      />

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        record={deleteTarget}
        working={deleteWorking}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={confirmSoftDelete}
      />

      <DeletedActionDialog
        open={Boolean(pendingTarget && pendingMode)}
        action={pendingMode ?? "restore"}
        record={pendingTarget}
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
