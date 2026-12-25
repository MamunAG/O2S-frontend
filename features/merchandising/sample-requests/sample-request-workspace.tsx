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

import {
  ActiveSampleRequestsSection,
  EmptyState,
  sampleRequestLabel,
  type SampleRequestRowAction,
} from "./component/active-sample-requests-section"
import { DeletedSampleRequestsSection, type DeletedSampleRequestActionMode } from "./component/deleted-sample-requests-section"
import {
  SampleRequestFormDialog,
  type SampleRequestLookups,
  type SampleRoundActions,
} from "./component/sample-request-form-dialog"
import { SampleRoundDialog, type SampleRoundStep } from "./component/sample-round-dialog"
import {
  addSampleSubmission,
  cancelSampleRequest,
  createSampleRequest,
  deleteSampleRequest,
  deleteSampleSubmission,
  downloadAttachment,
  fetchSampleRequest,
  fetchSampleRequests,
  loadBuyerOptions as loadBuyers,
  loadColorOptions as loadColors,
  loadJobOptions as loadJobs,
  loadJobPoOptions as loadJobPos,
  loadSampleTypeOptions as loadSampleTypes,
  loadSizeOptions as loadSizes,
  loadStyleOptions as loadStyles,
  loadSupplierOptions as loadSuppliers,
  permanentlyDeleteSampleRequest,
  reopenSampleRequest,
  restoreSampleRequest,
  saveBlob,
  saveSampleFeedback,
  updateSampleRequest,
  updateSampleSubmission,
  uploadFile,
  type ApiContext,
} from "./sample-request.api"
import {
  buildSampleRequestPayload,
  EMPTY_FILTERS,
  emptyFormValues,
  emptyRoundValues,
  formErrors,
  recordToFormInfo,
  recordToFormValues,
  roundToValues,
  type PaginationMeta,
  type SampleRequestAccessRules,
  type SampleRequestFilterValues,
  type SampleRequestFormInfo,
  type SampleRequestFormValues,
  type SampleRequestRecord,
  type SampleRequestSubmission,
  type SampleRoundValues,
} from "./sample-request.types"

// "view": where a save lands (R32): the stored record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

/** The request a round / status step is about, and the round for a dispatch correction or feedback. */
type RoundTarget = { id: string; sampleNo?: string | null; round: SampleRequestSubmission | null }

const MENU_NAME = "Sample Management"

const NO_ACCESS: SampleRequestAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: SampleRequestAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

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

function optional(value: string) {
  return value.trim() ? value.trim() : null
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

export function SampleRequestWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [records, setRecords] = useState<SampleRequestRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<SampleRequestFilterValues>(EMPTY_FILTERS)

  const [deletedRecords, setDeletedRecords] = useState<SampleRequestRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<SampleRequestFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorValues, setEditorValues] = useState<SampleRequestFormValues>(emptyFormValues)
  const [editorInfo, setEditorInfo] = useState<SampleRequestFormInfo | null>(null)
  const [editorErrors, setEditorErrors] = useState<string[]>([])
  // Goes up whenever the editor opens, closes or reloads, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [roundStep, setRoundStep] = useState<SampleRoundStep | null>(null)
  const [roundTarget, setRoundTarget] = useState<RoundTarget | null>(null)
  const [roundValues, setRoundValues] = useState<SampleRoundValues>(() => emptyRoundValues())
  const [roundWorking, setRoundWorking] = useState(false)
  const [roundError, setRoundError] = useState("")

  const [takeBackTarget, setTakeBackTarget] = useState<RoundTarget | null>(null)
  const [reopenTarget, setReopenTarget] = useState<SampleRequestRecord | null>(null)
  const [confirmWorking, setConfirmWorking] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<SampleRequestRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<SampleRequestRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<SampleRequestRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedSampleRequestActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: SampleRequestAccessRules; error: string } | null>(null)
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

  const closeRoundStep = useCallback(() => {
    setRoundStep(null)
    setRoundTarget(null)
    setRoundError("")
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
      closeRoundStep()
      setTakeBackTarget(null)
      setReopenTarget(null)
      setDeleteTarget(null)
      setRecentlyDeleted(null)
      setPendingTarget(null)
      setPendingMode(null)
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [closeEditor, closeRoundStep, selectedOrganizationId])

  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  // What the user may do here; a global admin skips the menu check.
  useEffect(() => {
    const token = readToken()
    if (!token) return

    let cancelled = false
    const isAdmin = parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin"
    const request: Promise<SampleRequestAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your Sample Management access right now.")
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
      fetchSampleRequests(ctx, { page, limit, filters: activeFilters }),
      fetchSampleRequests(ctx, { page: deletedPage, limit: deletedLimit, filters: deletedFilters, deletedOnly: true }),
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
        const message = errorMessage(caught, "Unable to load sample requests right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, canLoad, ctx, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // ---------- lookups ----------

  const loadSampleTypeOptions = useCallback((params: AppComboboxLoadParams) => loadSampleTypes(ctx, params), [ctx])
  const loadBuyerOptions = useCallback((params: AppComboboxLoadParams) => loadBuyers(ctx, params), [ctx])
  const loadStyleOptions = useCallback((params: AppComboboxLoadParams, buyerId?: string) => loadStyles(ctx, params, buyerId), [ctx])
  const loadSupplierOptions = useCallback((params: AppComboboxLoadParams) => loadSuppliers(ctx, params), [ctx])

  const lookups = useMemo<SampleRequestLookups>(
    () => ({
      sampleType: (params) => loadSampleTypes(ctx, params),
      buyer: (params) => loadBuyers(ctx, params),
      style: (params, buyerId) => loadStyles(ctx, params, buyerId),
      job: (params, buyerId, styleId) => loadJobs(ctx, params, buyerId, styleId),
      po: (params, jobId, styleId) => loadJobPos(ctx, params, jobId, styleId),
      supplier: (params) => loadSuppliers(ctx, params),
      color: (params) => loadColors(ctx, params),
      size: (params) => loadSizes(ctx, params),
    }),
    [ctx],
  )

  // ---------- editor ----------

  /** Fills the form from the API (R32: after opening and after a save). */
  const loadEditor = useCallback(
    async (id: string) => {
      const session = ++editorSessionRef.current
      setEditorLoading(true)
      setEditorErrors([])
      try {
        const record = await fetchSampleRequest(ctx, id)
        if (editorSessionRef.current !== session) return
        setEditorValues(recordToFormValues(record))
        setEditorInfo(recordToFormInfo(record))
      } catch (caught) {
        if (editorSessionRef.current !== session) return
        const message = reportError(caught, "Unable to load the sample request right now.")
        setEditorErrors([message])
      } finally {
        if (editorSessionRef.current === session) setEditorLoading(false)
      }
    },
    [ctx, reportError],
  )

  function openCreateDialog() {
    if (!access?.canCreate) {
      toast.error("You do not have permission to create sample requests.")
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

  async function submitEditor() {
    const validationErrors = formErrors(editorValues)
    if (validationErrors.length) {
      setEditorErrors(validationErrors)
      toast.error("Please complete the sample request before saving.")
      return
    }
    if (!readToken()) return

    const session = editorSessionRef.current
    setEditorSubmitting(true)
    setEditorErrors([])
    try {
      const payload = buildSampleRequestPayload(editorValues)
      let id = editingId
      if (editorMode === "create") {
        const created = await createSampleRequest(ctx, payload)
        id = String(created.id)
        toast.success(`Sample request ${created.sampleNo ?? ""} created successfully.`)
      } else if (editingId) {
        await updateSampleRequest(ctx, editingId, payload)
        toast.success("Sample request updated successfully.")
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
      const message = errorMessage(caught, "Unable to save the sample request right now.")
      if (handleAuthFailure(message)) return
      setEditorErrors([message])
      toast.error(message)
    } finally {
      if (editorSessionRef.current === session) setEditorSubmitting(false)
    }
  }

  // ---------- rounds and status ----------

  /**
   * After a round or status step: the lists, and the editor's status and rounds when it shows that request (its typed
   * values stay, so a step does not throw away unsaved edits).
   */
  const afterStep = useCallback(
    (updated: SampleRequestRecord | null | undefined, id: string) => {
      triggerRefresh()
      if (!editorOpen || editingId !== id) return
      if (updated?.id) setEditorInfo(recordToFormInfo(updated))
      else void loadEditor(id)
    },
    [editingId, editorOpen, loadEditor, triggerRefresh],
  )

  function openRoundStep(step: SampleRoundStep, target: RoundTarget, values: SampleRoundValues) {
    setRoundStep(step)
    setRoundTarget(target)
    setRoundValues(values)
    setRoundError("")
  }

  /** The latest round of a request (the list does not carry its rounds). */
  async function openFeedbackFor(record: Pick<SampleRequestRecord, "id" | "sampleNo">) {
    try {
      const full = await fetchSampleRequest(ctx, record.id)
      const latest = (full.submissions ?? []).reduce<SampleRequestSubmission | null>(
        (best, round) => (!best || round.roundNo > best.roundNo ? round : best),
        null,
      )
      if (!latest) {
        toast.error("No sample has been sent for this request yet.")
        return
      }
      openRoundStep("feedback", { id: record.id, sampleNo: record.sampleNo, round: latest }, roundToValues(latest))
    } catch (caught) {
      reportError(caught, "Unable to load the sample request right now.")
    }
  }

  async function confirmRoundStep() {
    if (!roundStep || !roundTarget || roundWorking) return
    setRoundWorking(true)
    setRoundError("")
    const { id, round } = roundTarget
    const label = sampleRequestLabel(roundTarget)
    try {
      let updated: SampleRequestRecord | null = null
      if (roundStep === "send" || roundStep === "dispatch") {
        const body = {
          dispatchDate: roundValues.dispatchDate,
          quantity: Number(roundValues.quantity) || 0,
          courierName: optional(roundValues.courierName),
          awbNo: optional(roundValues.awbNo),
          dispatchRemarks: optional(roundValues.dispatchRemarks),
        }
        if (roundStep === "send") {
          updated = await addSampleSubmission(ctx, id, body)
          toast.success(`Sample ${label} sent to the buyer.`)
        } else if (round) {
          updated = await updateSampleSubmission(ctx, id, round.id, body)
          toast.success(`Round ${round.roundNo} dispatch updated.`)
        }
      } else if (roundStep === "feedback" && round) {
        updated = await saveSampleFeedback(ctx, id, round.id, {
          feedbackStatus: roundValues.feedbackStatus,
          feedbackDate: roundValues.feedbackDate || null,
          commentedByName: optional(roundValues.commentedByName),
          buyerComments: optional(roundValues.buyerComments),
          fileAttachmentId: roundValues.file?.id ?? null,
        })
        toast.success(`Buyer feedback on round ${round.roundNo} recorded.`)
      } else if (roundStep === "cancel") {
        updated = await cancelSampleRequest(ctx, id, roundValues.reason.trim())
        toast.success(`Sample request ${label} cancelled.`)
      }
      closeRoundStep()
      afterStep(updated, id)
    } catch (caught) {
      setRoundError(reportError(caught, "Unable to complete this step right now."))
    } finally {
      setRoundWorking(false)
    }
  }

  async function confirmTakeBack() {
    if (!takeBackTarget?.round || confirmWorking) return
    setConfirmWorking(true)
    try {
      const updated = await deleteSampleSubmission(ctx, takeBackTarget.id, takeBackTarget.round.id)
      toast.success(`Round ${takeBackTarget.round.roundNo} taken back.`)
      const id = takeBackTarget.id
      setTakeBackTarget(null)
      afterStep(updated, id)
    } catch (caught) {
      reportError(caught, "Unable to take back the round right now.")
    } finally {
      setConfirmWorking(false)
    }
  }

  async function confirmReopen() {
    if (!reopenTarget || confirmWorking) return
    setConfirmWorking(true)
    try {
      const updated = await reopenSampleRequest(ctx, reopenTarget.id)
      toast.success(`Sample request ${sampleRequestLabel(reopenTarget)} reopened.`)
      const id = reopenTarget.id
      setReopenTarget(null)
      afterStep(updated, id)
    } catch (caught) {
      reportError(caught, "Unable to reopen the sample request right now.")
    } finally {
      setConfirmWorking(false)
    }
  }

  async function downloadRoundFile(file: { id: string; name: string }) {
    try {
      saveBlob(await downloadAttachment(ctx, file.id), file.name || "attachment")
    } catch (caught) {
      reportError(caught, "The file could not be downloaded.")
    }
  }

  async function uploadRoundFile(file: File) {
    const uploaded = await uploadFile(ctx, file)
    if (!uploaded?.id) throw new Error("The file was uploaded, but the API did not return it.")
    return { id: String(uploaded.id), name: uploaded.fileName || file.name }
  }

  // ---------- delete / restore ----------

  async function confirmSoftDelete() {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)
    try {
      await deleteSampleRequest(ctx, deleteTarget.id)
      setRecentlyDeleted(deleteTarget)
      if (editingId === deleteTarget.id) closeEditor()
      setDeleteTarget(null)
      toast.success("Sample request moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      reportError(caught, "Unable to delete the sample request right now.")
    } finally {
      setDeleteWorking(false)
    }
  }

  const openPendingAction = useCallback((record: SampleRequestRecord, mode: DeletedSampleRequestActionMode) => {
    setPendingTarget(record)
    setPendingMode(mode)
  }, [])

  async function confirmPendingAction() {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)
    try {
      if (pendingMode === "restore") {
        await restoreSampleRequest(ctx, pendingTarget.id)
        toast.success("Sample request restored successfully.")
      } else {
        await permanentlyDeleteSampleRequest(ctx, pendingTarget.id)
        toast.success("Sample request deleted permanently.")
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

  function handleRowAction(record: SampleRequestRecord, action: SampleRequestRowAction) {
    const target: RoundTarget = { id: record.id, sampleNo: record.sampleNo, round: null }
    switch (action) {
      case "open":
        openEditDialog(record.id)
        break
      case "send":
        openRoundStep("send", target, emptyRoundValues(record.totalQuantity))
        break
      case "feedback":
        void openFeedbackFor(record)
        break
      case "cancel":
        openRoundStep("cancel", target, emptyRoundValues())
        break
      case "reopen":
        setReopenTarget(record)
        break
      case "delete":
        setDeleteTarget(record)
        break
    }
  }

  // ---------- render ----------

  const activeTotal = meta?.total ?? records.length
  const deletedTotal = deletedMeta?.total ?? deletedRecords.length
  const editorReadOnly = editorMode !== "create" && (!access?.canUpdate || editorInfo?.status === "CANCELLED")
  const editorTarget = editingId && editorInfo ? { id: editingId, sampleNo: editorInfo.sampleNo } : null
  const editorPieces = editorValues.lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0)

  const roundActions: SampleRoundActions = {
    onSend:
      editorTarget && access?.canCreate
        ? () => openRoundStep("send", { ...editorTarget, round: null }, emptyRoundValues(editorPieces))
        : undefined,
    onEditDispatch:
      editorTarget && access?.canUpdate
        ? (round) => openRoundStep("dispatch", { ...editorTarget, round }, roundToValues(round))
        : undefined,
    onFeedback:
      editorTarget && access?.canUpdate
        ? (round) => openRoundStep("feedback", { ...editorTarget, round }, roundToValues(round))
        : undefined,
    onTakeBack: editorTarget && access?.canDelete ? (round) => setTakeBackTarget({ ...editorTarget, round }) : undefined,
    onDownloadFile: (round) =>
      round.fileAttachmentId ? void downloadRoundFile({ id: round.fileAttachmentId, name: round.fileName || "attachment" }) : undefined,
  }

  const problem =
    loadedAccess?.key === accessKey && !loadedAccess.rules.canView
      ? {
          title: loadedAccess.error ? "Unable to load access" : "Access denied",
          description:
            loadedAccess.error || "You do not have permission to view the Sample Management menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load sample requests", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising orders"
      title="Sample Management"
      description="বায়ারের চাওয়া প্রোটো, ফিট, সাইজ সেট, PP, TOP সহ সব স্যাম্পল এক জায়গায় রাখুন: কবে লাগবে, কে বানাবে, কবে কোন কুরিয়ারে পাঠানো হলো এবং প্রতিটি রাউন্ডে বায়ার কী বলল।"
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
      createLabel="New sample request"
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
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted sample request</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                          {sampleRequestLabel(recentlyDeleted)} মুছে ফেলা হয়েছে; এখনো ফিরিয়ে আনা যাবে।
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

              <ActiveSampleRequestsSection
                data={records}
                meta={meta}
                loading={loading}
                page={page}
                limit={limit}
                filters={activeFilters}
                access={access ?? NO_ACCESS}
                loadBuyerOptions={loadBuyerOptions}
                loadStyleOptions={loadStyleOptions}
                loadSupplierOptions={loadSupplierOptions}
                loadSampleTypeOptions={loadSampleTypeOptions}
                onFilterChange={(next) => {
                  setActiveFilters(next)
                  setPage(1)
                }}
                onPageChange={setPage}
                onLimitChange={setLimit}
                onAction={handleRowAction}
              />

              <DeletedSampleRequestsSection
                data={deletedRecords}
                meta={deletedMeta}
                loading={loading}
                page={deletedPage}
                limit={deletedLimit}
                filters={deletedFilters}
                access={access ?? NO_ACCESS}
                loadBuyerOptions={loadBuyerOptions}
                loadStyleOptions={loadStyleOptions}
                loadSupplierOptions={loadSupplierOptions}
                loadSampleTypeOptions={loadSampleTypeOptions}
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

      <SampleRequestFormDialog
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
        rounds={roundActions}
        configurationCtx={selectedOrganizationId && !editorReadOnly ? ctx : undefined}
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={() => void submitEditor()}
      />

      <SampleRoundDialog
        step={roundStep}
        sampleNo={sampleRequestLabel(roundTarget)}
        roundNo={roundTarget?.round?.roundNo ?? 0}
        values={roundValues}
        working={roundWorking}
        error={roundError}
        onValuesChange={setRoundValues}
        onUploadFile={uploadRoundFile}
        onDownloadFile={(file) => void downloadRoundFile(file)}
        onOpenChange={(open) => {
          if (!open) closeRoundStep()
        }}
        onConfirm={() => void confirmRoundStep()}
      />

      <AppConfirmDialog
        open={Boolean(takeBackTarget)}
        title={`Take back round ${takeBackTarget?.round?.roundNo ?? ""}`}
        description="এই রাউন্ডটি মুছে যাবে এবং অনুরোধটি আগের অবস্থায় ফিরে যাবে। ভুল করে পাঠানো হিসেবে লেখা হলে এটি ব্যবহার করুন।"
        confirmLabel="Take back"
        destructive
        working={confirmWorking}
        onOpenChange={(open) => {
          if (!open) setTakeBackTarget(null)
        }}
        onConfirm={() => void confirmTakeBack()}
      />

      <AppConfirmDialog
        open={Boolean(reopenTarget)}
        title={`Reopen ${sampleRequestLabel(reopenTarget)}`}
        description="অনুরোধটি আবার সক্রিয় হবে এবং এর রাউন্ডগুলোর শেষ অবস্থা (Open, Submitted বা বায়ারের সিদ্ধান্ত) ফিরে আসবে।"
        confirmLabel="Reopen"
        working={confirmWorking}
        onOpenChange={(open) => {
          if (!open) setReopenTarget(null)
        }}
        onConfirm={() => void confirmReopen()}
      />

      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete sample request"
        description={`${sampleRequestLabel(deleteTarget)} মুছে ফেলা হবে; ডিলিটেড তালিকা থেকে ফিরিয়ে আনা যাবে। এর নম্বর আর কাউকে দেওয়া হবে না।`}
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
        title={pendingMode === "permanent" ? "Delete sample request permanently" : "Restore sample request"}
        description={
          pendingMode === "permanent"
            ? `${sampleRequestLabel(pendingTarget)} চিরতরে মুছে ফেলা হবে; এটি আর ফিরিয়ে আনা যাবে না।`
            : `${sampleRequestLabel(pendingTarget)} আবার সক্রিয় তালিকায় ফিরে আসবে।`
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
