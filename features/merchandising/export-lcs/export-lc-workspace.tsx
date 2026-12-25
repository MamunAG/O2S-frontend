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
import type { ReminderSuggestion } from "@/features/reminders/component/record-reminders-dialog"
import { useRowReminders } from "@/features/reminders/use-row-reminders"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { loadBankOptions } from "@/features/merchandising/banks/bank.options"
import { ActiveExportLcsSection, exportLcSteps, type ExportLcRowAction } from "./component/active-export-lcs-section"
import { DeletedExportLcsSection, type DeletedExportLcActionMode } from "./component/deleted-export-lcs-section"
import type { ExportLcFilterLoaders } from "./component/export-lc-filters"
import { ExportLcFormDialog, type ExportLcActions, type ExportLcLookups } from "./component/export-lc-form-dialog"
import { ExportLcLinesDialog } from "./component/export-lc-lines-dialog"
import {
  emptyStepValues,
  LcAmendmentEditDialog,
  LcEmptyState,
  LcStepDialog,
  type LcStepKind,
  type LcStepValues,
} from "./component/lc-common"
import {
  changeExportLcStatus,
  createExportLc,
  deleteExportLc,
  downloadAttachment,
  fetchExportLc,
  fetchExportLcPoLines,
  fetchExportLcs,
  loadBuyerOptions as loadBuyers,
  loadCurrencyOptions,
  loadDeliveryTermOptions,
  loadLcJobOptions,
  loadPaymentTermOptions,
  loadPortOfDischargeOptions,
  loadPortOfLoadingOptions,
  loadShipModeOptions,
  loadStyleOptions as loadStyles,
  permanentlyDeleteExportLc,
  restoreExportLc,
  saveBlob,
  updateExportLc,
  updateExportLcAmendment,
  uploadFile,
  type ApiContext,
} from "./export-lc.api"
import {
  amendmentEditBody,
  amendmentEditErrors,
  amendmentToEditValues,
  buildExportLcPayload,
  EMPTY_FILTERS,
  emptyFormValues,
  formErrors,
  lcLabel,
  lineKey,
  poLineToValues,
  recordToFormInfo,
  recordToFormValues,
  type ExportLcAccessRules,
  type ExportLcFilterValues,
  type ExportLcFormInfo,
  type ExportLcFormValues,
  type ExportLcPoLine,
  type ExportLcRecord,
  type ExportLcStatus,
  type LcAmendment,
  type LcAmendmentEditValues,
  type LcFile,
  type PaginationMeta,
} from "./export-lc.types"

// "view": where a save lands (R32): the stored record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

type Target = Pick<ExportLcRecord, "id" | "lcNo" | "elcNo"> & { status?: ExportLcStatus | null }

const MENU_NAME = "Export LC"

const NO_ACCESS: ExportLcAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: ExportLcAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

const STEP_TEXTS: Record<LcStepKind, { title: string; description: string; button: string; done: string }> = {
  open: {
    title: "Open export L/C",
    description: "সেভ করা L/C খোলা হবে: তখন থেকে ব্যাক-টু-ব্যাক L/C ও কমার্শিয়াল ইনভয়েস এটি ব্যবহার করতে পারবে, আর প্রতিটি সেভ একটি অ্যামেন্ডমেন্ট। অন্তত একটি PO লাইন লাগবে; ফর্মে সেভ না করা পরিবর্তন থাকলে আগে সেভ করুন।",
    button: "Open L/C",
    done: "opened",
  },
  close: {
    title: "Close export L/C",
    description: "L/C বন্ধ হবে (সব শিপমেন্ট ও পেমেন্ট শেষ): আর বদলানো যাবে না, নতুন ব্যাক-টু-ব্যাক L/C খোলা যাবে না। পরে Reopen করা যায়।",
    button: "Close L/C",
    done: "closed",
  },
  cancel: {
    title: "Cancel export L/C",
    description: "L/C বাতিল হবে এবং এর PO লাইনগুলো অন্য L/C-তে নেওয়া যাবে। কোনো চালু ব্যাক-টু-ব্যাক L/C বা কমার্শিয়াল ইনভয়েস এটি ব্যবহার করলে বাতিল করা যাবে না।",
    button: "Cancel L/C",
    done: "cancelled",
  },
  reopen: {
    title: "Reopen export L/C",
    description: "L/C আবার চালু হবে: খোলা হয়ে থাকলে Open, না হলে Draft। বাতিল L/C-র লাইন ইতিমধ্যে অন্য L/C নিয়ে থাকলে Reopen হবে না।",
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

// What a merchandiser follows up on an export L/C; a dated one fills the reminder's day from the L/C.
function exportLcReminderSuggestions(record: ExportLcRecord): ReminderSuggestion[] {
  return [
    { label: "Last shipment date", date: record.lastShipmentDate },
    { label: "L/C expiry", date: record.expiryDate },
    { label: "Amendment follow-up" },
    { label: "Documents to bank" },
    { label: "Document acceptance" },
    { label: "Payment realisation" },
  ]
}

export function ExportLcWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [records, setRecords] = useState<ExportLcRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<ExportLcFilterValues>(EMPTY_FILTERS)

  const [deletedRecords, setDeletedRecords] = useState<ExportLcRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<ExportLcFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorValues, setEditorValues] = useState<ExportLcFormValues>(emptyFormValues)
  const [editorInfo, setEditorInfo] = useState<ExportLcFormInfo | null>(null)
  const [editorErrors, setEditorErrors] = useState<string[]>([])
  // Goes up whenever the editor opens, closes or reloads, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)
  const [linesPickerOpen, setLinesPickerOpen] = useState(false)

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
  const [pendingMode, setPendingMode] = useState<DeletedExportLcActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])

  // The signed-in user's own reminders per row: the list's Reminders column and the row menu's "Set reminder".
  const recordIds = useMemo(() => records.map((record) => record.id), [records])
  const exportLcReminders = useRowReminders(ctx, "export-lc", recordIds)
  // The dialog's bank pickers: the organization's active banks.
  const bankLoader = useCallback((params: AppComboboxLoadParams) => loadBankOptions(ctx, params), [ctx])

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: ExportLcAccessRules; error: string } | null>(null)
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
    setLinesPickerOpen(false)
    setAmendmentEdit(null)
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
    const request: Promise<ExportLcAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your Export LC access right now.")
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
      fetchExportLcs(ctx, { page, limit, filters: activeFilters }),
      fetchExportLcs(ctx, { page: deletedPage, limit: deletedLimit, filters: deletedFilters, deletedOnly: true }),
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
        const message = errorMessage(caught, "Unable to load export L/Cs right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, canLoad, ctx, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // ---------- lookups ----------

  const filterLoaders = useMemo<ExportLcFilterLoaders>(
    () => ({
      buyer: (params) => loadBuyers(ctx, params),
      style: (params: AppComboboxLoadParams, buyerId?: string) => loadStyles(ctx, params, buyerId),
    }),
    [ctx],
  )

  const lookups = useMemo<ExportLcLookups>(
    () => ({
      buyer: (params) => loadBuyers(ctx, params),
      currency: (params) => loadCurrencyOptions(ctx, params),
      paymentTerm: (params) => loadPaymentTermOptions(ctx, params),
      deliveryTerm: (params) => loadDeliveryTermOptions(ctx, params),
      shipMode: (params) => loadShipModeOptions(ctx, params),
      portOfLoading: (params) => loadPortOfLoadingOptions(ctx, params),
      portOfDischarge: (params) => loadPortOfDischargeOptions(ctx, params),
    }),
    [ctx],
  )

  const editorBuyerId = editorValues.buyer?.value ?? ""
  const loadPickerJobs = useCallback((params: AppComboboxLoadParams) => loadLcJobOptions(ctx, params, editorBuyerId), [ctx, editorBuyerId])
  const fetchPickerLines = useCallback((jobId: string) => fetchExportLcPoLines(ctx, jobId, editingId), [ctx, editingId])
  const existingLineKeys = useMemo(() => new Set(editorValues.lines.map((line) => line.key)), [editorValues.lines])

  function addPickedLines(picked: ExportLcPoLine[]) {
    setEditorValues((current) => {
      const have = new Set(current.lines.map((line) => line.key))
      return { ...current, lines: [...current.lines, ...picked.filter((line) => !have.has(lineKey(line))).map(poLineToValues)] }
    })
  }

  // ---------- editor ----------

  /** Fills the form from the API (R32: after opening and after a save). */
  const loadEditor = useCallback(
    async (id: string) => {
      const session = ++editorSessionRef.current
      setEditorLoading(true)
      setEditorErrors([])
      try {
        const record = await fetchExportLc(ctx, id)
        if (editorSessionRef.current !== session) return
        setEditorValues(recordToFormValues(record))
        setEditorInfo(recordToFormInfo(record))
      } catch (caught) {
        if (editorSessionRef.current !== session) return
        const message = reportError(caught, "Unable to load the export L/C right now.")
        setEditorErrors([message])
      } finally {
        if (editorSessionRef.current === session) setEditorLoading(false)
      }
    },
    [ctx, reportError],
  )

  function openCreateDialog() {
    if (!access?.canCreate) {
      toast.error("You do not have permission to create export L/Cs.")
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

  const amending = editorMode !== "create" && editorInfo?.status === "OPEN"

  async function submitEditor() {
    const validationErrors = formErrors(editorValues, amending)
    if (validationErrors.length) {
      setEditorErrors(validationErrors)
      toast.error("Please complete the export L/C before saving.")
      return
    }
    if (!readToken()) return

    const session = editorSessionRef.current
    setEditorSubmitting(true)
    setEditorErrors([])
    try {
      const payload = buildExportLcPayload(editorValues, amending)
      let id = editingId
      if (editorMode === "create") {
        const created = await createExportLc(ctx, payload)
        id = String(created.id)
        toast.success(`Export L/C ${created.elcNo ?? created.lcNo ?? ""} created successfully.`)
      } else if (editingId) {
        await updateExportLc(ctx, editingId, payload)
        toast.success(
          !amending
            ? "Export L/C updated successfully."
            : editorValues.entryType === "CORRECTION"
              ? "Export L/C corrected successfully."
              : "Export L/C amended successfully.",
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
      const message = errorMessage(caught, "Unable to save the export L/C right now.")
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
      const updated = await updateExportLcAmendment(ctx, lcId, row.id, amendmentEditBody(row, amendmentEditValues))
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
      await changeExportLcStatus(ctx, id, statusStep, {
        reason: statusStep === "cancel" ? statusValues.reason.trim() : undefined,
        date: statusStep === "open" || statusStep === "close" ? statusValues.date : undefined,
      })
      toast.success(`Export L/C ${lcLabel(statusTarget)} ${STEP_TEXTS[statusStep].done}.`)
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
      await deleteExportLc(ctx, deleteTarget.id)
      setRecentlyDeleted(deleteTarget)
      if (editingId === deleteTarget.id) closeEditor()
      setDeleteTarget(null)
      toast.success("Export L/C moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      reportError(caught, "Unable to delete the export L/C right now.")
    } finally {
      setDeleteWorking(false)
    }
  }

  const openPendingAction = useCallback((record: Target, mode: DeletedExportLcActionMode) => {
    setPendingTarget(record)
    setPendingMode(mode)
  }, [])

  async function confirmPendingAction() {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)
    try {
      if (pendingMode === "restore") {
        await restoreExportLc(ctx, pendingTarget.id)
        toast.success("Export L/C restored successfully.")
      } else {
        await permanentlyDeleteExportLc(ctx, pendingTarget.id)
        toast.success("Export L/C deleted permanently.")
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

  function handleRowAction(record: ExportLcRecord, action: ExportLcRowAction) {
    if (action === "reminder") {
      exportLcReminders.open({
        entityType: "export-lc",
        entityId: record.id,
        label: record.lcNo || record.elcNo || "the L/C",
        pageName: "Export LC",
        otherPageId: record.id,
        link: "/commercial/lc/export-lcs",
        suggestions: exportLcReminderSuggestions(record),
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
    editingId && editorInfo ? { id: editingId, lcNo: editorValues.lcNo, elcNo: editorInfo.elcNo, status: editorInfo.status } : null
  const editorActions: ExportLcActions = (() => {
    if (!editorTarget || !editorInfo || !access || editorLoading) return {}
    const steps = exportLcSteps({ status: editorInfo.status }, access)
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
          description: loadedAccess.error || "You do not have permission to view the Export LC menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load export L/Cs", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Commercial L/C"
      title="Export LCs"
      description="বায়ারের এক্সপোর্ট L/C ও সেলস কন্ট্র্যাক্ট: মূল্য, টলারেন্স, মেয়াদ, ব্যাংক ও শর্ত, জবের PO + Style লাইন এবং প্রতিটি অ্যামেন্ডমেন্টের হিসাব। খোলা L/C-র বিপরীতে ব্যাক-টু-ব্যাক L/C খোলা যায় এবং কমার্শিয়াল ইনভয়েস এটি বেছে নেয়।"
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
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted export L/C</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">{lcLabel(recentlyDeleted)} মুছে ফেলা হয়েছে; এখনো ফিরিয়ে আনা যাবে।</p>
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

              <ActiveExportLcsSection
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
                reminderCounts={exportLcReminders.counts}
              />

              <DeletedExportLcsSection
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

      <ExportLcFormDialog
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
        errors={editorErrors}
        lookups={lookups}
        onValuesChange={setEditorValues}
        onAddLines={() => setLinesPickerOpen(true)}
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

      {linesPickerOpen ? (
        <ExportLcLinesDialog
          open={linesPickerOpen}
          buyerName={editorValues.buyer?.label ?? ""}
          loadJobs={loadPickerJobs}
          fetchLines={fetchPickerLines}
          existingKeys={existingLineKeys}
          onOpenChange={setLinesPickerOpen}
          onAdd={addPickedLines}
        />
      ) : null}

      <LcStepDialog
        step={statusStep}
        texts={
          statusStep
            ? { ...STEP_TEXTS[statusStep], title: `${STEP_TEXTS[statusStep].title} ${lcLabel(statusTarget)}` }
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
        title="Delete export L/C"
        description={`${lcLabel(deleteTarget)} মুছে ফেলা হবে; ডিলিটেড তালিকা থেকে ফিরিয়ে আনা যাবে। এর ELC নম্বর আর কাউকে দেওয়া হবে না।`}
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
        title={pendingMode === "permanent" ? "Delete export L/C permanently" : "Restore export L/C"}
        description={
          pendingMode === "permanent"
            ? `${lcLabel(pendingTarget)} চিরতরে মুছে ফেলা হবে; এটি আর ফিরিয়ে আনা যাবে না।`
            : `${lcLabel(pendingTarget)} আবার সক্রিয় তালিকায় ফিরে আসবে (L/C নম্বর অন্য কেউ না নিয়ে থাকলে)।`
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

      {exportLcReminders.dialog}
    </div>
  )
}
