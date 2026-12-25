"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxOption } from "@/components/app-combobox"
import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { ModulePageHeader } from "@/components/module-page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import type { ReminderSuggestion } from "@/features/reminders/component/record-reminders-dialog"
import { useRowReminders } from "@/features/reminders/use-row-reminders"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import {
  emptyStepValues,
  LcAmendmentEditDialog,
  LcEmptyState,
  LcStepDialog,
  type LcStepKind,
  type LcStepValues,
} from "@/features/merchandising/export-lcs/component/lc-common"
import {
  amendmentEditBody,
  amendmentEditErrors,
  amendmentToEditValues,
  type LcAmendment,
  type LcAmendmentEditValues,
  type LcFile,
} from "@/features/merchandising/export-lcs/export-lc.types"

import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { loadBankOptions } from "@/features/merchandising/banks/bank.options"
import {
  changeBackToBackLcStatus,
  createBackToBackLc,
  deleteBackToBackLc,
  downloadAttachment,
  fetchBackToBackLc,
  fetchBackToBackLcs,
  fetchBtbExportLc,
  fetchBtbPiOptions,
  loadBtbExportLcOptions,
  loadBuyerOptions,
  loadSupplierOptions,
  permanentlyDeleteBackToBackLc,
  restoreBackToBackLc,
  saveBlob,
  updateBackToBackLc,
  updateBackToBackLcAmendment,
  uploadFile,
  type ApiContext,
} from "./back-to-back-lc.api"
import {
  btbLabel,
  buildBackToBackLcPayload,
  EMPTY_FILTERS,
  emptyFormValues,
  formErrors,
  piOptionToValues,
  recordToFormInfo,
  recordToFormValues,
  recordToLimit,
  type BackToBackLcAccessRules,
  type BackToBackLcFilterValues,
  type BackToBackLcFormInfo,
  type BackToBackLcFormValues,
  type BackToBackLcPiOption,
  type BackToBackLcRecord,
  type BackToBackLcStatus,
  type BtbLimit,
  type PaginationMeta,
} from "./back-to-back-lc.types"
import { ActiveBackToBackLcsSection, backToBackLcSteps, type BackToBackLcRowAction } from "./component/active-back-to-back-lcs-section"
import type { BackToBackLcFilterLoaders } from "./component/back-to-back-lc-filters"
import { BackToBackLcFormDialog, type BackToBackLcActions, type BackToBackLcLookups } from "./component/back-to-back-lc-form-dialog"
import { BackToBackLcPisDialog } from "./component/back-to-back-lc-pis-dialog"
import { DeletedBackToBackLcsSection, type DeletedBackToBackLcActionMode } from "./component/deleted-back-to-back-lcs-section"

// "view": where a save lands (R32): the stored record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

type Target = Pick<BackToBackLcRecord, "id" | "lcNo" | "btbNo"> & { status?: BackToBackLcStatus | null }

const MENU_NAME = "Back to Back LC"

const NO_ACCESS: BackToBackLcAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: BackToBackLcAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

const STEP_TEXTS: Record<LcStepKind, { title: string; description: string; button: string; done: string }> = {
  open: {
    title: "Open back to back L/C",
    description: "ব্যাংক L/C খুলেছে: সেভ করা L/C Opened হবে, তখন থেকে প্রতিটি সেভ একটি অ্যামেন্ডমেন্ট। ব্যাংকের L/C নম্বর ও তারিখ সেভ করা থাকতে হবে এবং এক্সপোর্ট L/C Open থাকতে হবে।",
    button: "Open L/C",
    done: "opened",
  },
  close: {
    title: "Close back to back L/C",
    description: "L/C বন্ধ হবে (পেমেন্ট শেষ): আর বদলানো যাবে না। পরে Reopen করা যায়।",
    button: "Close L/C",
    done: "closed",
  },
  cancel: {
    title: "Cancel back to back L/C",
    description: "L/C বাতিল হবে: এর PI-গুলো ছাড়া পাবে (বদলানো বা অন্য L/C-তে নেওয়া যাবে) এবং এক্সপোর্ট L/C-র লিমিট থেকে এর মূল্য বাদ যাবে।",
    button: "Cancel L/C",
    done: "cancelled",
  },
  reopen: {
    title: "Reopen back to back L/C",
    description: "L/C আবার চালু হবে: খোলা হয়ে থাকলে Opened, না হলে Draft। PI-গুলো অন্য L/C না নিয়ে থাকলে এবং এক্সপোর্ট L/C-র লিমিটে জায়গা থাকলে তবেই।",
    button: "Reopen",
    done: "reopened",
  },
}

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

// What a merchandiser follows up on a back-to-back L/C; a dated one fills the reminder's day from the L/C.
function backToBackLcReminderSuggestions(record: BackToBackLcRecord): ReminderSuggestion[] {
  return [
    { label: "Open L/C at the bank" },
    { label: "Last shipment date", date: record.lastShipmentDate },
    { label: "L/C expiry", date: record.expiryDate },
    { label: "Goods receive" },
    { label: "Document acceptance" },
    { label: "Maturity payment" },
  ]
}

export function BackToBackLcWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [records, setRecords] = useState<BackToBackLcRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<BackToBackLcFilterValues>(EMPTY_FILTERS)

  const [deletedRecords, setDeletedRecords] = useState<BackToBackLcRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<BackToBackLcFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorValues, setEditorValues] = useState<BackToBackLcFormValues>(emptyFormValues)
  const [editorInfo, setEditorInfo] = useState<BackToBackLcFormInfo | null>(null)
  const [editorErrors, setEditorErrors] = useState<string[]>([])
  // Goes up whenever the editor opens, closes or reloads, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)
  const [pisPickerOpen, setPisPickerOpen] = useState(false)
  // The export L/C's limit figures, and the stored L/C's own (kept to show again when its export L/C is picked back).
  const [editorLimit, setEditorLimit] = useState<BtbLimit | null>(null)
  const [storedLimit, setStoredLimit] = useState<{ exportLcId: string; limit: BtbLimit } | null>(null)
  const limitRequestRef = useRef(0)

  const [statusStep, setStatusStep] = useState<LcStepKind | null>(null)
  const [statusTarget, setStatusTarget] = useState<Target | null>(null)
  const [statusValues, setStatusValues] = useState<LcStepValues>(emptyStepValues)
  const [statusWorking, setStatusWorking] = useState(false)
  const [statusError, setStatusError] = useState("")

  const [amendmentEdit, setAmendmentEdit] = useState<{ lcId: string; row: LcAmendment } | null>(null)
  const [amendmentEditValues, setAmendmentEditValues] = useState<LcAmendmentEditValues>({ reason: "", date: "", file: null })
  const [amendmentEditWorking, setAmendmentEditWorking] = useState(false)
  const [amendmentEditError, setAmendmentEditError] = useState("")

  const [deleteTarget, setDeleteTarget] = useState<Target | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<Target | null>(null)
  const [pendingTarget, setPendingTarget] = useState<Target | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedBackToBackLcActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])

  // The signed-in user's own reminders per row: the list's Reminders column and the row menu's "Set reminder".
  const recordIds = useMemo(() => records.map((record) => record.id), [records])
  const btbLcReminders = useRowReminders(ctx, "back-to-back-lc", recordIds)
  // The dialog's bank pickers: the organization's active banks.
  const bankLoader = useCallback((params: AppComboboxLoadParams) => loadBankOptions(ctx, params), [ctx])

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: BackToBackLcAccessRules; error: string } | null>(null)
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
    setPisPickerOpen(false)
    setAmendmentEdit(null)
    limitRequestRef.current += 1
    setEditorLimit(null)
    setStoredLimit(null)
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
      setStatusStep(null)
      setStatusTarget(null)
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
    const request: Promise<BackToBackLcAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your Back to Back LC access right now.")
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
      fetchBackToBackLcs(ctx, { page, limit, filters: activeFilters }),
      fetchBackToBackLcs(ctx, { page: deletedPage, limit: deletedLimit, filters: deletedFilters, deletedOnly: true }),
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
        const message = errorMessage(caught, "Unable to load back to back L/Cs right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, canLoad, ctx, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // ---------- lookups ----------

  const filterLoaders = useMemo<BackToBackLcFilterLoaders>(
    () => ({
      supplier: (params) => loadSupplierOptions(ctx, params),
      buyer: (params) => loadBuyerOptions(ctx, params),
    }),
    [ctx],
  )

  const lookups = useMemo<BackToBackLcLookups>(
    () => ({
      exportLc: (params) => loadBtbExportLcOptions(ctx, params),
      supplier: (params) => loadSupplierOptions(ctx, params),
    }),
    [ctx],
  )

  const editorSupplierId = editorValues.supplier?.value ?? ""
  const editorExportLcId = editorValues.exportLc?.value ?? ""
  const piRequestKey = JSON.stringify([editorSupplierId, editorExportLcId, editingId])
  const fetchPickerPis = useCallback(
    () => fetchBtbPiOptions(ctx, editorSupplierId, editorExportLcId, editingId),
    [ctx, editingId, editorExportLcId, editorSupplierId],
  )
  const existingPiKeys = useMemo(() => new Set(editorValues.pis.map((pi) => pi.key)), [editorValues.pis])

  function addPickedPis(picked: BackToBackLcPiOption[]) {
    setEditorValues((current) => {
      const have = new Set(current.pis.map((pi) => pi.key))
      return { ...current, pis: [...current.pis, ...picked.filter((pi) => !have.has(pi.id)).map(piOptionToValues)] }
    })
  }

  /** Another export L/C: its PIs go (they must be in its currency), and its limit is read for the card. */
  async function changeExportLc(option: AppComboboxOption | null) {
    const request = ++limitRequestRef.current
    setEditorValues((current) => ({ ...current, exportLc: option, pis: option?.value === current.exportLc?.value ? current.pis : [] }))
    if (!option) {
      setEditorLimit(null)
      return
    }
    if (storedLimit && storedLimit.exportLcId === option.value) {
      setEditorLimit(storedLimit.limit)
      return
    }
    setEditorLimit(null)
    try {
      const exportLc = await fetchBtbExportLc(ctx, option.value)
      if (limitRequestRef.current !== request) return
      setEditorLimit({
        exportLcValue: exportLc.lcValue ?? 0,
        btbLimitAmount: exportLc.btbLimitAmount ?? 0,
        otherBtbAmount: exportLc.btbUsedAmount ?? 0,
        currencyCode: exportLc.currencyCode ?? "",
        buyerName: exportLc.buyerName ?? "",
        exportLcStatus: exportLc.status ?? "",
      })
    } catch {
      // No Read on "Export LC" (or the L/C is gone): the card says the limit is not known; the API checks it on save.
    }
  }

  // ---------- editor ----------

  /** Fills the form from the API (R32: after opening and after a save). */
  const loadEditor = useCallback(
    async (id: string) => {
      const session = ++editorSessionRef.current
      setEditorLoading(true)
      setEditorErrors([])
      try {
        const record = await fetchBackToBackLc(ctx, id)
        if (editorSessionRef.current !== session) return
        limitRequestRef.current += 1
        setEditorValues(recordToFormValues(record))
        setEditorInfo(recordToFormInfo(record))
        setEditorLimit(recordToLimit(record))
        setStoredLimit({ exportLcId: record.exportLcId, limit: recordToLimit(record) })
      } catch (caught) {
        if (editorSessionRef.current !== session) return
        const message = reportError(caught, "Unable to load the back to back L/C right now.")
        setEditorErrors([message])
      } finally {
        if (editorSessionRef.current === session) setEditorLoading(false)
      }
    },
    [ctx, reportError],
  )

  function openCreateDialog() {
    if (!access?.canCreate) {
      toast.error("You do not have permission to create back to back L/Cs.")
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

  const amending = editorMode !== "create" && editorInfo?.status === "OPENED"

  async function submitEditor() {
    const validationErrors = formErrors(editorValues, amending, editorLimit)
    if (validationErrors.length) {
      setEditorErrors(validationErrors)
      toast.error("Please complete the back to back L/C before saving.")
      return
    }
    if (!readToken()) return

    const session = editorSessionRef.current
    setEditorSubmitting(true)
    setEditorErrors([])
    try {
      const payload = buildBackToBackLcPayload(editorValues, amending)
      let id = editingId
      if (editorMode === "create") {
        const created = await createBackToBackLc(ctx, payload)
        id = String(created.id)
        toast.success(`Back to back L/C ${created.btbNo ?? ""} created successfully.`)
      } else if (editingId) {
        await updateBackToBackLc(ctx, editingId, payload)
        toast.success(
          !amending
            ? "Back to back L/C updated successfully."
            : editorValues.entryType === "CORRECTION"
              ? "Back to back L/C corrected successfully."
              : "Back to back L/C amended successfully.",
        )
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
      const message = errorMessage(caught, "Unable to save the back to back L/C right now.")
      if (handleAuthFailure(message)) return
      setEditorErrors([message])
      toast.error(message)
    } finally {
      if (editorSessionRef.current === session) setEditorSubmitting(false)
    }
  }

  // ---------- bank notices and history rows ----------

  async function uploadNotice(file: File): Promise<LcFile> {
    const uploaded = await uploadFile(ctx, file)
    if (!uploaded?.id) throw new Error("The file was uploaded, but the API did not return it.")
    return { id: String(uploaded.id), name: uploaded.fileName || file.name }
  }

  async function downloadNotice(file: LcFile) {
    try {
      saveBlob(await downloadAttachment(ctx, file.id), file.name || "bank-notice")
    } catch (caught) {
      reportError(caught, "The file could not be downloaded.")
    }
  }

  function openAmendmentEdit(row: LcAmendment) {
    if (!editingId) return
    setAmendmentEdit({ lcId: editingId, row })
    setAmendmentEditValues(amendmentToEditValues(row))
    setAmendmentEditError("")
  }

  /** Saves a history row; only the editor's history and status are refreshed, so unsaved form edits stay. */
  async function saveAmendmentEdit() {
    if (!amendmentEdit) return
    const problems = amendmentEditErrors(amendmentEdit.row, amendmentEditValues)
    if (problems.length) {
      setAmendmentEditError(problems.join("\n"))
      return
    }
    if (!readToken()) return
    setAmendmentEditWorking(true)
    setAmendmentEditError("")
    try {
      const { lcId, row } = amendmentEdit
      const updated = await updateBackToBackLcAmendment(ctx, lcId, row.id, amendmentEditBody(row, amendmentEditValues))
      toast.success(row.entryType === "CORRECTION" ? "Correction updated successfully." : "Amendment updated successfully.")
      setAmendmentEdit(null)
      if (updated && editingId === lcId) setEditorInfo(recordToFormInfo(updated))
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to save the amendment right now.")
      if (handleAuthFailure(message)) return
      setAmendmentEditError(message)
      toast.error(message)
    } finally {
      setAmendmentEditWorking(false)
    }
  }

  // ---------- open / close / cancel / reopen ----------

  function openStatusStep(step: LcStepKind, target: Target) {
    setStatusTarget(target)
    setStatusStep(step)
    setStatusValues(emptyStepValues())
    setStatusError("")
  }

  function closeStatusStep() {
    setStatusStep(null)
    setStatusTarget(null)
    setStatusError("")
  }

  async function runStatusStep() {
    if (!statusStep || !statusTarget || statusWorking) return
    setStatusWorking(true)
    setStatusError("")
    const { id } = statusTarget
    try {
      await changeBackToBackLcStatus(ctx, id, statusStep, {
        reason: statusStep === "cancel" ? statusValues.reason.trim() : undefined,
        date: statusStep === "open" || statusStep === "close" ? statusValues.date : undefined,
      })
      toast.success(`Back to back L/C ${btbLabel(statusTarget)} ${STEP_TEXTS[statusStep].done}.`)
      closeStatusStep()
      triggerRefresh()
      // The step changes the stored L/C only, so an editor showing it reloads (unsaved edits there are lost).
      if (editorOpen && editingId === id) void loadEditor(id)
    } catch (caught) {
      setStatusError(reportError(caught, "Unable to complete this step right now."))
    } finally {
      setStatusWorking(false)
    }
  }

  // ---------- delete / restore ----------

  async function confirmSoftDelete() {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)
    try {
      await deleteBackToBackLc(ctx, deleteTarget.id)
      setRecentlyDeleted(deleteTarget)
      if (editingId === deleteTarget.id) closeEditor()
      setDeleteTarget(null)
      toast.success("Back to back L/C moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      reportError(caught, "Unable to delete the back to back L/C right now.")
    } finally {
      setDeleteWorking(false)
    }
  }

  const openPendingAction = useCallback((record: Target, mode: DeletedBackToBackLcActionMode) => {
    setPendingTarget(record)
    setPendingMode(mode)
  }, [])

  async function confirmPendingAction() {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)
    try {
      if (pendingMode === "restore") {
        await restoreBackToBackLc(ctx, pendingTarget.id)
        toast.success("Back to back L/C restored successfully.")
      } else {
        await permanentlyDeleteBackToBackLc(ctx, pendingTarget.id)
        toast.success("Back to back L/C deleted permanently.")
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

  function handleRowAction(record: BackToBackLcRecord, action: BackToBackLcRowAction) {
    if (action === "reminder") {
      btbLcReminders.open({
        entityType: "back-to-back-lc",
        entityId: record.id,
        label: record.lcNo || record.btbNo || "the L/C",
        pageName: "Back to Back LC",
        otherPageId: record.id,
        link: "/commercial/lc/back-to-back-lcs",
        suggestions: backToBackLcReminderSuggestions(record),
      })
      return
    }
    if (action === "open") openEditDialog(record.id)
    else if (action === "delete") setDeleteTarget(record)
    else openStatusStep(action === "openLc" ? "open" : action, record)
  }

  // ---------- render ----------

  const activeTotal = meta?.total ?? records.length
  const deletedTotal = deletedMeta?.total ?? deletedRecords.length
  const editorReadOnly =
    editorMode !== "create" && (!access?.canUpdate || editorInfo?.status === "CLOSED" || editorInfo?.status === "CANCELLED")
  const editorTarget: Target | null =
    editingId && editorInfo ? { id: editingId, lcNo: editorValues.lcNo, btbNo: editorInfo.btbNo, status: editorInfo.status } : null
  const editorActions: BackToBackLcActions = (() => {
    if (!editorTarget || !editorInfo || !access || editorLoading) return {}
    const steps = backToBackLcSteps({ status: editorInfo.status, paidAmount: editorInfo.paidAmount }, access)
    return {
      onOpenLc: steps.open ? () => openStatusStep("open", editorTarget) : undefined,
      onClose: steps.close ? () => openStatusStep("close", editorTarget) : undefined,
      onCancelLc: steps.cancel ? () => openStatusStep("cancel", editorTarget) : undefined,
      onReopen: steps.reopen ? () => openStatusStep("reopen", editorTarget) : undefined,
      onDelete: steps.delete ? () => setDeleteTarget(editorTarget) : undefined,
    }
  })()

  const problem =
    loadedAccess?.key === accessKey && !loadedAccess.rules.canView
      ? {
          title: loadedAccess.error ? "Unable to load access" : "Access denied",
          description: loadedAccess.error || "You do not have permission to view the Back to Back LC menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load back to back L/Cs", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Commercial L/C"
      title="Back to Back LCs"
      description="এক্সপোর্ট L/C-র বিপরীতে সাপ্লায়ারকে খোলা ব্যাক-টু-ব্যাক L/C: সাপ্লায়ারের PI-গুলো, ব্যাংকের L/C নম্বর, মেয়াদ, টেনর ও প্রতিটি অ্যামেন্ডমেন্ট। একটি এক্সপোর্ট L/C-র সব চালু BTB L/C মিলে তার BTB লিমিটের মধ্যে থাকে।"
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
      createLabel="New L/C"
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
              <LcEmptyState title={problem.title} description={problem.description} actionLabel={problem.actionLabel} onAction={triggerRefresh} />
            </>
          ) : (
            <>
              {header}

              {recentlyDeleted && access?.canDelete ? (
                <Card className="border-amber-200 bg-amber-50/80 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted back to back L/C</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">{btbLabel(recentlyDeleted)} মুছে ফেলা হয়েছে; এখনো ফিরিয়ে আনা যাবে।</p>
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

              <ActiveBackToBackLcsSection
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
                reminderCounts={btbLcReminders.counts}
              />

              <DeletedBackToBackLcsSection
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

      <BackToBackLcFormDialog
        bankLoader={bankLoader}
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
        limit={editorLimit}
        errors={editorErrors}
        lookups={lookups}
        onValuesChange={setEditorValues}
        onExportLcChange={(option) => void changeExportLc(option)}
        onAddPis={() => setPisPickerOpen(true)}
        actions={editorActions}
        configurationCtx={selectedOrganizationId && !editorReadOnly ? ctx : undefined}
        onEditAmendment={access?.canUpdate && editorMode !== "create" ? openAmendmentEdit : undefined}
        onUploadFile={uploadNotice}
        onDownloadFile={(file) => void downloadNotice(file)}
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={() => void submitEditor()}
      />

      <LcAmendmentEditDialog
        row={amendmentEdit?.row ?? null}
        values={amendmentEditValues}
        working={amendmentEditWorking}
        error={amendmentEditError}
        onValuesChange={setAmendmentEditValues}
        onOpenChange={(open) => {
          if (!open) setAmendmentEdit(null)
        }}
        onConfirm={() => void saveAmendmentEdit()}
        onUploadFile={uploadNotice}
        onDownloadFile={(file) => void downloadNotice(file)}
      />

      {pisPickerOpen ? (
        <BackToBackLcPisDialog
          open={pisPickerOpen}
          supplierName={editorValues.supplier?.label ?? ""}
          currencyCode={editorLimit?.currencyCode ?? ""}
          requestKey={piRequestKey}
          fetchOptions={fetchPickerPis}
          existingKeys={existingPiKeys}
          onOpenChange={setPisPickerOpen}
          onAdd={addPickedPis}
        />
      ) : null}

      <LcStepDialog
        step={statusStep}
        texts={
          statusStep
            ? { ...STEP_TEXTS[statusStep], title: `${STEP_TEXTS[statusStep].title} ${btbLabel(statusTarget)}` }
            : { title: "", description: "", button: "" }
        }
        values={statusValues}
        working={statusWorking}
        error={statusError}
        onValuesChange={setStatusValues}
        onOpenChange={(open) => {
          if (!open) closeStatusStep()
        }}
        onConfirm={() => void runStatusStep()}
      />

      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete back to back L/C"
        description={`${btbLabel(deleteTarget)} মুছে ফেলা হবে; ডিলিটেড তালিকা থেকে ফিরিয়ে আনা যাবে। এর BTB নম্বর আর কাউকে দেওয়া হবে না। শুধু Draft L/C মুছে ফেলা যায়।`}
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
        title={pendingMode === "permanent" ? "Delete back to back L/C permanently" : "Restore back to back L/C"}
        description={
          pendingMode === "permanent"
            ? `${btbLabel(pendingTarget)} চিরতরে মুছে ফেলা হবে; এটি আর ফিরিয়ে আনা যাবে না।`
            : `${btbLabel(pendingTarget)} আবার সক্রিয় তালিকায় ফিরে আসবে (PI-গুলো অন্য L/C না নিয়ে থাকলে এবং লিমিটে জায়গা থাকলে)।`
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

      {btbLcReminders.dialog}
    </div>
  )
}
