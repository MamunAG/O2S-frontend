"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Download, Loader2, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { DocumentNumberFormatPopover } from "@/components/app-document-number-format"
import { ModulePageHeader } from "@/components/module-page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActiveWorkOrdersSection, EmptyState, workOrderLabel, type WorkOrderRowAction } from "./component/active-work-orders-section"
import { DeletedWorkOrdersSection, type DeletedWorkOrderActionMode } from "./component/deleted-work-orders-section"
import { WorkOrderFormDialog } from "./component/work-order-form-dialog"
import {
  emptyStatusValues,
  WorkOrderStatusDialog,
  type WorkOrderStatusStep,
  type WorkOrderStatusValues,
} from "./component/work-order-status-dialog"
import {
  acknowledgeWorkOrder,
  cancelWorkOrder,
  createWorkOrder,
  deleteWorkOrder,
  downloadWorkOrderExcel,
  downloadWorkOrderExport,
  downloadWorkOrderPdf,
  fetchWorkOrder,
  fetchWorkOrderDraft,
  fetchWorkOrderPlacements,
  fetchWorkOrders,
  issueWorkOrder,
  loadBuyerOptions as loadBuyers,
  loadJobOptions as loadJobs,
  loadSupplierOptions as loadSuppliers,
  permanentlyDeleteWorkOrder,
  restoreWorkOrder,
  saveBlob,
  updateWorkOrder,
  type ApiContext,
} from "./work-order.api"
import {
  buildWorkOrderPayload,
  EMPTY_FILTERS,
  formatDay,
  formatQty,
  recordToFormInfo,
  recordToFormValues,
  todayValue,
  type PaginationMeta,
  type WorkOrderAccessRules,
  type WorkOrderFilterValues,
  type WorkOrderFormInfo,
  type WorkOrderFormValues,
  type WorkOrderRecord,
} from "./work-order.types"

type EditorMode = "create" | "edit"

const MENU_NAME = "Work Order"
// The number format's page setting: "work-order-document-number-format" (DocumentNumberFormat.Known on the API).
const DOCUMENT_NUMBER_FORMAT_PAGE = "Work Order"
const DEFAULT_DOCUMENT_NUMBER_FORMAT = "WO-{{OrganizationWiseSerial}}"

const NO_ACCESS: WorkOrderAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: WorkOrderAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

function emptyFormValues(): WorkOrderFormValues {
  return {
    orderPlacementId: "",
    woDate: todayValue(),
    deliveryTerms: "FOB",
    paymentTerms: "",
    shipMode: "SEA",
    portOfLoading: "",
    finalDestination: "",
    termsAndConditions: "",
    remarks: "",
    revisionReason: "",
    lines: [],
  }
}

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

function fileSafe(value?: string | null) {
  return (value || "draft").replace(/[^A-Za-z0-9-]+/g, "-")
}

function formErrors(values: WorkOrderFormValues, revision: boolean) {
  const errors: string[] = []
  if (!values.orderPlacementId) errors.push("Order placement is required.")
  if (!values.woDate) errors.push("WO date is required.")
  if (revision && !values.revisionReason.trim()) errors.push("Revision reason is required to change an issued work order.")
  if (values.lines.length === 0) errors.push("At least one line is required.")
  values.lines.forEach((line, index) => {
    const label = `Row ${index + 1} (${[line.poNo, line.style, line.color, line.size].filter(Boolean).join(" / ")})`
    const quantity = Number(line.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) errors.push(`${label}: quantity must be more than 0.`)
    else if (quantity > line.availableQuantity) {
      errors.push(`${label}: quantity is more than the ${formatQty(line.availableQuantity)} available.`)
    }
    if (!Number.isFinite(Number(line.unitPrice)) || Number(line.unitPrice) < 0) errors.push(`${label}: unit price cannot be negative.`)
    if (!Number.isFinite(Number(line.cmPerDzn)) || Number(line.cmPerDzn) < 0) errors.push(`${label}: CM/Dzn cannot be negative.`)
  })
  return errors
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

export function WorkOrderWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [records, setRecords] = useState<WorkOrderRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<WorkOrderFilterValues>(EMPTY_FILTERS)

  const [deletedRecords, setDeletedRecords] = useState<WorkOrderRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<WorkOrderFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorLoadingLines, setEditorLoadingLines] = useState(false)
  const [editorValues, setEditorValues] = useState<WorkOrderFormValues>(emptyFormValues)
  const [editorInfo, setEditorInfo] = useState<WorkOrderFormInfo | null>(null)
  const [editorErrors, setEditorErrors] = useState<string[]>([])
  const [selectedPlacement, setSelectedPlacement] = useState<AppComboboxOption | null>(null)
  // Goes up whenever the editor opens, closes or reloads, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [issueTarget, setIssueTarget] = useState<Pick<WorkOrderRecord, "id" | "woNo"> | null>(null)
  const [issueWorking, setIssueWorking] = useState(false)
  const [statusTarget, setStatusTarget] = useState<WorkOrderRecord | null>(null)
  const [statusStep, setStatusStep] = useState<WorkOrderStatusStep | null>(null)
  const [statusValues, setStatusValues] = useState<WorkOrderStatusValues>(emptyStatusValues)
  const [statusWorking, setStatusWorking] = useState(false)
  const [statusError, setStatusError] = useState("")
  const [downloading, setDownloading] = useState<{ id: string; kind: "pdf" | "excel" } | null>(null)
  const [exporting, setExporting] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<WorkOrderRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<WorkOrderRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<WorkOrderRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedWorkOrderActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: WorkOrderAccessRules; error: string } | null>(null)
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
    setSelectedPlacement(null)
    setEditorLoading(false)
    setEditorSubmitting(false)
    setEditorLoadingLines(false)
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
      setIssueTarget(null)
      setStatusTarget(null)
      setStatusStep(null)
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
    const request: Promise<WorkOrderAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your Work Order access right now.")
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
      fetchWorkOrders(ctx, { page, limit, filters: activeFilters }),
      fetchWorkOrders(ctx, { page: deletedPage, limit: deletedLimit, filters: deletedFilters, deletedOnly: true }),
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
        const message = errorMessage(caught, "Unable to load work orders right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, canLoad, ctx, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // ---------- lookups ----------

  const loadBuyerOptions = useCallback((params: AppComboboxLoadParams) => loadBuyers(ctx, params), [ctx])
  const loadJobOptions = useCallback((params: AppComboboxLoadParams) => loadJobs(ctx, params), [ctx])
  // The "Factory" of a work order is the supplier its placement is placed with.
  const loadSupplierOptions = useCallback((params: AppComboboxLoadParams) => loadSuppliers(ctx, params), [ctx])

  const loadPlacementOptions = useCallback(
    async ({ query }: AppComboboxLoadParams) => {
      const placements = await fetchWorkOrderPlacements(ctx, query.trim())
      return {
        items: (placements ?? []).map((placement) => {
          const left = Math.max(0, placement.placedQuantity - placement.workOrderQuantity)
          return {
            value: placement.id,
            label: [
              placement.jobNo || "No job",
              placement.factoryName,
              placement.buyerName,
              formatDay(placement.placementDate),
              `${formatQty(left)} of ${formatQty(placement.placedQuantity)} left`,
            ]
              .filter(Boolean)
              .join(" · "),
          }
        }),
        hasNextPage: false,
      }
    },
    [ctx],
  )

  // ---------- editor ----------

  /** Fills the form from the API (R32: after opening, after a save and after a status step). */
  const loadEditor = useCallback(
    async (id: string) => {
      const session = ++editorSessionRef.current
      setEditorLoading(true)
      setEditorErrors([])
      try {
        const record = await fetchWorkOrder(ctx, id)
        if (editorSessionRef.current !== session) return
        setEditorValues(recordToFormValues(record))
        setEditorInfo(recordToFormInfo(record))
      } catch (caught) {
        if (editorSessionRef.current !== session) return
        const message = reportError(caught, "Unable to load the work order right now.")
        setEditorErrors([message])
      } finally {
        if (editorSessionRef.current === session) setEditorLoading(false)
      }
    },
    [ctx, reportError],
  )

  function openCreateDialog() {
    if (!access?.canCreate) {
      toast.error("You do not have permission to create work orders.")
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
      setSelectedPlacement(null)
      setEditorOpen(true)
      void loadEditor(id)
    },
    [loadEditor],
  )

  async function handlePlacementChange(option: AppComboboxOption | null) {
    setSelectedPlacement(option)
    setEditorErrors([])
    if (!option) {
      setEditorValues((current) => ({ ...current, orderPlacementId: "", lines: [] }))
      return
    }
    const session = editorSessionRef.current
    setEditorLoadingLines(true)
    setEditorValues((current) => ({ ...current, orderPlacementId: option.value, lines: [] }))
    try {
      const draft = await fetchWorkOrderDraft(ctx, option.value)
      if (editorSessionRef.current !== session) return
      const lines = recordToFormValues(draft).lines
      setEditorValues((current) => (current.orderPlacementId === option.value ? { ...current, lines } : current))
      setEditorInfo(null)
      if (lines.length === 0) toast.warning("Every line of this placement is already on a work order.")
    } catch (caught) {
      if (editorSessionRef.current !== session) return
      setEditorErrors([reportError(caught, "Unable to load the placement's lines.")])
    } finally {
      if (editorSessionRef.current === session) setEditorLoadingLines(false)
    }
  }

  async function addRemainingLines() {
    const placementId = editorValues.orderPlacementId
    if (!placementId) return
    const session = editorSessionRef.current
    setEditorLoadingLines(true)
    try {
      const draft = await fetchWorkOrderDraft(ctx, placementId)
      if (editorSessionRef.current !== session) return
      const present = new Set(editorValues.lines.map((line) => line.orderPlacementDetailId))
      const missing = recordToFormValues(draft).lines.filter((line) => !present.has(line.orderPlacementDetailId))
      const added = missing.length
      if (added) {
        setEditorValues((current) =>
          current.orderPlacementId === placementId ? { ...current, lines: [...current.lines, ...missing] } : current,
        )
      }
      if (added) toast.success(`${added} line${added === 1 ? "" : "s"} added.`)
      else toast.info("No other line of this placement has quantity left.")
    } catch (caught) {
      if (editorSessionRef.current !== session) return
      reportError(caught, "Unable to load the placement's lines.")
    } finally {
      if (editorSessionRef.current === session) setEditorLoadingLines(false)
    }
  }

  async function submitEditor() {
    const isRevision = editorMode === "edit" && (editorInfo?.status === "ISSUED" || editorInfo?.status === "ACKNOWLEDGED")
    const validationErrors = formErrors(editorValues, isRevision)
    if (validationErrors.length) {
      setEditorErrors(validationErrors)
      toast.error("Please complete the work order before saving.")
      return
    }
    if (!readToken()) return

    const session = editorSessionRef.current
    setEditorSubmitting(true)
    setEditorErrors([])
    try {
      const payload = buildWorkOrderPayload(editorValues)
      let id = editingId
      if (editorMode === "create") {
        const created = await createWorkOrder(ctx, payload)
        id = String(created.id)
        toast.success(`Work order ${created.woNo ?? ""} created successfully.`)
      } else if (editingId) {
        await updateWorkOrder(ctx, editingId, payload)
        toast.success(isRevision ? "Work order revised and issued again." : "Work order updated successfully.")
      }
      triggerRefresh()
      if (editorSessionRef.current !== session || !id) return
      // R32: the dialog stays open on the stored record.
      setEditorMode("edit")
      setEditingId(id)
      setEditorSubmitting(false)
      await loadEditor(id)
    } catch (caught) {
      if (editorSessionRef.current !== session) return
      const message = errorMessage(caught, "Unable to save the work order right now.")
      if (handleAuthFailure(message)) return
      setEditorErrors([message])
      toast.error(message)
    } finally {
      if (editorSessionRef.current === session) setEditorSubmitting(false)
    }
  }

  // ---------- status steps, files ----------

  /** After a status step: the lists, and the editor when it shows that work order. */
  const afterStatusChange = useCallback(
    (id: string) => {
      triggerRefresh()
      if (editorOpen && editingId === id) void loadEditor(id)
    },
    [editingId, editorOpen, loadEditor, triggerRefresh],
  )

  async function confirmIssue() {
    if (!issueTarget || issueWorking) return
    setIssueWorking(true)
    try {
      const issued = await issueWorkOrder(ctx, issueTarget.id)
      toast.success(`Work order ${issued?.woNo ?? workOrderLabel(issueTarget)} issued.`)
      setIssueTarget(null)
      afterStatusChange(issueTarget.id)
    } catch (caught) {
      reportError(caught, "Unable to issue the work order right now.")
    } finally {
      setIssueWorking(false)
    }
  }

  function openStatusStep(record: WorkOrderRecord, step: WorkOrderStatusStep) {
    setStatusTarget(record)
    setStatusStep(step)
    setStatusValues(emptyStatusValues())
    setStatusError("")
  }

  async function confirmStatusStep() {
    if (!statusTarget || !statusStep || statusWorking) return
    setStatusWorking(true)
    setStatusError("")
    try {
      if (statusStep === "acknowledge") {
        await acknowledgeWorkOrder(ctx, statusTarget.id, {
          acknowledgedByName: statusValues.acknowledgedByName.trim(),
          acknowledgedDate: statusValues.acknowledgedDate || null,
          remarks: statusValues.remarks.trim() || null,
        })
        toast.success(`Acknowledgement of ${workOrderLabel(statusTarget)} recorded.`)
      } else {
        await cancelWorkOrder(ctx, statusTarget.id, statusValues.reason.trim())
        toast.success(`Work order ${workOrderLabel(statusTarget)} cancelled.`)
      }
      const id = statusTarget.id
      setStatusTarget(null)
      setStatusStep(null)
      afterStatusChange(id)
    } catch (caught) {
      setStatusError(reportError(caught, "Unable to change the work order's status right now."))
    } finally {
      setStatusWorking(false)
    }
  }

  async function downloadDocument(record: Pick<WorkOrderRecord, "id" | "woNo">, kind: "pdf" | "excel") {
    if (downloading) return
    setDownloading({ id: record.id, kind })
    try {
      const blob = kind === "pdf" ? await downloadWorkOrderPdf(ctx, record.id) : await downloadWorkOrderExcel(ctx, record.id)
      saveBlob(blob, `work-order-${fileSafe(record.woNo)}.${kind === "pdf" ? "pdf" : "xlsx"}`)
      toast.success(kind === "pdf" ? "Work order PDF downloaded." : "Work order Excel downloaded.")
    } catch (caught) {
      reportError(caught, "The work order could not be downloaded.")
    } finally {
      setDownloading(null)
    }
  }

  async function exportList() {
    if (exporting) return
    setExporting(true)
    try {
      const blob = await downloadWorkOrderExport(ctx, activeFilters)
      saveBlob(blob, `work-orders-${todayValue()}.xlsx`)
      toast.success("Work orders exported.")
    } catch (caught) {
      reportError(caught, "The work orders could not be exported.")
    } finally {
      setExporting(false)
    }
  }

  // ---------- delete / restore ----------

  async function confirmSoftDelete() {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)
    try {
      await deleteWorkOrder(ctx, deleteTarget.id)
      setRecentlyDeleted(deleteTarget)
      if (editingId === deleteTarget.id) closeEditor()
      setDeleteTarget(null)
      toast.success("Work order moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      reportError(caught, "Unable to delete the work order right now.")
    } finally {
      setDeleteWorking(false)
    }
  }

  const openPendingAction = useCallback((record: WorkOrderRecord, mode: DeletedWorkOrderActionMode) => {
    setPendingTarget(record)
    setPendingMode(mode)
  }, [])

  async function confirmPendingAction() {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)
    try {
      if (pendingMode === "restore") {
        await restoreWorkOrder(ctx, pendingTarget.id)
        toast.success("Work order restored successfully.")
      } else {
        await permanentlyDeleteWorkOrder(ctx, pendingTarget.id)
        toast.success("Work order deleted permanently.")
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

  function handleRowAction(record: WorkOrderRecord, action: WorkOrderRowAction) {
    switch (action) {
      case "open":
        openEditDialog(record.id)
        break
      case "issue":
        setIssueTarget(record)
        break
      case "acknowledge":
      case "cancel":
        openStatusStep(record, action)
        break
      case "pdf":
      case "excel":
        void downloadDocument(record, action)
        break
      case "delete":
        setDeleteTarget(record)
        break
    }
  }

  // ---------- render ----------

  const activeTotal = meta?.total ?? records.length
  const deletedTotal = deletedMeta?.total ?? deletedRecords.length
  const editorReadOnly = editorMode === "edit" && (!access?.canUpdate || editorInfo?.status === "CANCELLED")
  const editorRecord = editingId && editorInfo ? { id: editingId, woNo: editorInfo.woNo } : null

  const problem =
    loadedAccess?.key === accessKey && !loadedAccess.rules.canView
      ? {
          title: loadedAccess.error ? "Unable to load access" : "Access denied",
          description: loadedAccess.error || "You do not have permission to view the Work Order menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load work orders", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising orders"
      title="Work Orders"
      description="অর্ডার প্লেসমেন্ট থেকে ফ্যাক্টরির জন্য ওয়ার্ক অর্ডার তৈরি, ইস্যু, রিভিশন ও প্রিন্ট করুন; ফ্যাক্টরির acknowledgement এখানেই লিখে রাখুন।"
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
      actions={
        problem ? null : (
          <Button type="button" variant="outline" size="sm" className="rounded-xl" disabled={exporting} onClick={() => void exportList()}>
            {exporting ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
            Export
          </Button>
        )
      }
      onCreate={!problem && access?.canCreate ? openCreateDialog : undefined}
      createLabel="New work order"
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
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted work order</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                          {workOrderLabel(recentlyDeleted)} মুছে ফেলা হয়েছে; এখনো ফিরিয়ে আনা যাবে।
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

              <ActiveWorkOrdersSection
                data={records}
                meta={meta}
                loading={loading}
                page={page}
                limit={limit}
                filters={activeFilters}
                access={access ?? NO_ACCESS}
                loadBuyerOptions={loadBuyerOptions}
                loadJobOptions={loadJobOptions}
                loadSupplierOptions={loadSupplierOptions}
                onFilterChange={(next) => {
                  setActiveFilters(next)
                  setPage(1)
                }}
                onPageChange={setPage}
                onLimitChange={setLimit}
                onAction={handleRowAction}
              />

              <DeletedWorkOrdersSection
                data={deletedRecords}
                meta={deletedMeta}
                loading={loading}
                page={deletedPage}
                limit={deletedLimit}
                filters={deletedFilters}
                access={access ?? NO_ACCESS}
                loadBuyerOptions={loadBuyerOptions}
                loadJobOptions={loadJobOptions}
                loadSupplierOptions={loadSupplierOptions}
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

      <WorkOrderFormDialog
        open={editorOpen}
        mode={editorMode}
        readOnly={editorReadOnly}
        loading={editorLoading}
        submitting={editorSubmitting}
        loadingLines={editorLoadingLines}
        values={editorValues}
        info={editorInfo}
        errors={editorErrors}
        selectedPlacement={selectedPlacement}
        loadPlacementOptions={loadPlacementOptions}
        onPlacementChange={(option) => void handlePlacementChange(option)}
        onValuesChange={setEditorValues}
        onAddLines={() => void addRemainingLines()}
        onIssue={
          editorRecord && editorInfo?.status === "DRAFT" && access?.canUpdate
            ? () => setIssueTarget(editorRecord)
            : undefined
        }
        issuing={issueWorking}
        onDownload={editorRecord ? (kind) => void downloadDocument(editorRecord, kind) : undefined}
        downloading={downloading && downloading.id === editingId ? downloading.kind : null}
        footerStart={
          selectedOrganizationId && !editorReadOnly ? (
            <DocumentNumberFormatPopover
              ctx={ctx}
              pageName={DOCUMENT_NUMBER_FORMAT_PAGE}
              title="Work order number format (for the whole organization)"
              defaultFormat={DEFAULT_DOCUMENT_NUMBER_FORMAT}
            />
          ) : null
        }
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={() => void submitEditor()}
      />

      <WorkOrderStatusDialog
        step={statusStep}
        woNo={workOrderLabel(statusTarget)}
        values={statusValues}
        working={statusWorking}
        error={statusError}
        onValuesChange={setStatusValues}
        onOpenChange={(open) => {
          if (!open) {
            setStatusTarget(null)
            setStatusStep(null)
          }
        }}
        onConfirm={() => void confirmStatusStep()}
      />

      <AppConfirmDialog
        open={Boolean(issueTarget)}
        title={`Issue ${workOrderLabel(issueTarget)}`}
        description="ইস্যু করার পর ড্রাফটটি আর মুছে ফেলা যাবে না; এরপর কোনো পরিবর্তন করলে নতুন রিভিশন হবে।"
        confirmLabel="Issue"
        working={issueWorking}
        onOpenChange={(open) => {
          if (!open) setIssueTarget(null)
        }}
        onConfirm={() => void confirmIssue()}
      />

      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete work order"
        description={`${workOrderLabel(deleteTarget)} ড্রাফটটি মুছে ফেলা হবে; ডিলিটেড তালিকা থেকে ফিরিয়ে আনা যাবে। এর নম্বর আর কাউকে দেওয়া হবে না।`}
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
        title={pendingMode === "permanent" ? "Delete work order permanently" : "Restore work order"}
        description={
          pendingMode === "permanent"
            ? `${workOrderLabel(pendingTarget)} চিরতরে মুছে ফেলা হবে; এটি আর ফিরিয়ে আনা যাবে না।`
            : `${workOrderLabel(pendingTarget)} আবার সক্রিয় তালিকায় ফিরে আসবে।`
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
