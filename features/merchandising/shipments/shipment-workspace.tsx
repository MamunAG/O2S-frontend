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
  ActiveShipmentsSection,
  EmptyState,
  REVERT_LABELS,
  shipmentLabel,
  shipmentSteps,
  type ShipmentRowAction,
} from "./component/active-shipments-section"
import { DeletedShipmentsSection, type DeletedShipmentActionMode } from "./component/deleted-shipments-section"
import type { ShipmentFilterLoaders } from "./component/shipment-filters"
import { ShipmentFormDialog, type ShipmentLookups, type ShipmentStepActions } from "./component/shipment-form-dialog"
import { ShipmentStepDialog, type ShipmentInputStep } from "./component/shipment-step-dialog"
import {
  changeShipmentStatus,
  createShipment,
  deleteShipment,
  fetchPoLines,
  fetchShipment,
  fetchShipments,
  loadBuyerOptions as loadBuyers,
  loadDeliveryTermOptions,
  loadForwarderOptions,
  loadJobOptions,
  loadJobPoOptions,
  loadPortOfDischargeOptions,
  loadPortOfLoadingOptions,
  loadShipModeOptions,
  loadStyleOptions as loadStyles,
  permanentlyDeleteShipment,
  restoreShipment,
  updateShipment,
  type ApiContext,
} from "./shipment.api"
import {
  buildShipmentPayload,
  EMPTY_FILTERS,
  emptyFormValues,
  emptyStepValues,
  formErrors,
  recordToFormInfo,
  recordToFormValues,
  type PaginationMeta,
  type ShipmentAccessRules,
  type ShipmentFilterValues,
  type ShipmentFormInfo,
  type ShipmentFormValues,
  type ShipmentRecord,
  type ShipmentStatus,
  type ShipmentStepValues,
} from "./shipment.types"

// "view": where a save lands (R32): the stored record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

/** The shipment a status step is about. */
type StepTarget = {
  id: string
  shipmentNo?: string | null
  status: ShipmentStatus
  bookedDate?: string | null
  actualExFactoryDate?: string | null
}

/** A step with nothing to type: confirmed in a confirm dialog. */
type ConfirmStep = "book" | "reopen" | "revert"

const MENU_NAME = "Shipment"

const NO_ACCESS: ShipmentAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: ShipmentAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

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

function confirmText(step: ConfirmStep | null, target: StepTarget | null) {
  const label = shipmentLabel(target)
  switch (step) {
    case "book":
      return {
        title: `Book ${label}`,
        description: "ফরওয়ার্ডারের সাথে বুকিং নিশ্চিত হলে বুক করুন। Ship Mode, Forwarder ও ETD সেভ থাকতে হবে; বুকিংয়ের তারিখ হবে আজ।",
        confirm: "Book",
      }
    case "reopen":
      return {
        title: `Reopen ${label}`,
        description: target?.bookedDate
          ? "শিপমেন্টটি আবার Booked অবস্থায় ফিরে আসবে এবং এর পরিমাণ আবার অন্য শিপমেন্টের balance-এ গোনা হবে।"
          : "শিপমেন্টটি আবার Planned অবস্থায় ফিরে আসবে এবং এর পরিমাণ আবার অন্য শিপমেন্টের balance-এ গোনা হবে।",
        confirm: "Reopen",
      }
    case "revert":
      return {
        title: `${REVERT_LABELS[target?.status ?? "PLANNED"] ?? "One step back"}: ${label}`,
        description:
          target?.status === "ARRIVED"
            ? "পৌঁছানোর তারিখ মুছে যাবে এবং শিপমেন্টটি Shipped অবস্থায় ফিরবে।"
            : target?.status === "SHIPPED"
              ? "actual ex-factory তারিখ মুছে যাবে, শিপমেন্টটি Booked অবস্থায় ফিরবে এবং Order Status-এ আর Shipped হিসেবে গোনা হবে না; তখন লাইন ও Buyer বদলানো যাবে।"
              : "বুকিং বাতিল হবে (বুকিংয়ের তারিখ মুছে যাবে) এবং শিপমেন্টটি Planned অবস্থায় ফিরবে। বুকিং নম্বর, ভেসেল ইত্যাদি থেকে যাবে।",
        confirm: "Go back",
      }
    default:
      return { title: "", description: "", confirm: "" }
  }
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

export function ShipmentWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [records, setRecords] = useState<ShipmentRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<ShipmentFilterValues>(EMPTY_FILTERS)

  const [deletedRecords, setDeletedRecords] = useState<ShipmentRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<ShipmentFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorValues, setEditorValues] = useState<ShipmentFormValues>(emptyFormValues)
  const [editorInfo, setEditorInfo] = useState<ShipmentFormInfo | null>(null)
  const [editorErrors, setEditorErrors] = useState<string[]>([])
  // Goes up whenever the editor opens, closes or reloads, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [inputStep, setInputStep] = useState<ShipmentInputStep | null>(null)
  const [confirmStep, setConfirmStep] = useState<ConfirmStep | null>(null)
  const [stepTarget, setStepTarget] = useState<StepTarget | null>(null)
  const [stepValues, setStepValues] = useState<ShipmentStepValues>(emptyStepValues)
  const [stepWorking, setStepWorking] = useState(false)
  const [stepError, setStepError] = useState("")

  const [deleteTarget, setDeleteTarget] = useState<StepTarget | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<StepTarget | null>(null)
  const [pendingTarget, setPendingTarget] = useState<StepTarget | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedShipmentActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: ShipmentAccessRules; error: string } | null>(null)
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

  const closeStep = useCallback(() => {
    setInputStep(null)
    setConfirmStep(null)
    setStepTarget(null)
    setStepError("")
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
      closeStep()
      setDeleteTarget(null)
      setRecentlyDeleted(null)
      setPendingTarget(null)
      setPendingMode(null)
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [closeEditor, closeStep, selectedOrganizationId])

  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  // What the user may do here; a global admin skips the menu check.
  useEffect(() => {
    const token = readToken()
    if (!token) return

    let cancelled = false
    const isAdmin = parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin"
    const request: Promise<ShipmentAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your Shipment access right now.")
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
      fetchShipments(ctx, { page, limit, filters: activeFilters }),
      fetchShipments(ctx, { page: deletedPage, limit: deletedLimit, filters: deletedFilters, deletedOnly: true }),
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
        const message = errorMessage(caught, "Unable to load shipments right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, canLoad, ctx, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // ---------- lookups ----------

  const filterLoaders = useMemo<ShipmentFilterLoaders>(
    () => ({
      buyer: (params) => loadBuyers(ctx, params),
      style: (params: AppComboboxLoadParams, buyerId?: string) => loadStyles(ctx, params, buyerId),
      forwarder: (params) => loadForwarderOptions(ctx, params),
      shipMode: (params) => loadShipModeOptions(ctx, params),
      portOfDischarge: (params) => loadPortOfDischargeOptions(ctx, params),
    }),
    [ctx],
  )

  const lookups = useMemo<ShipmentLookups>(
    () => ({
      buyer: (params) => loadBuyers(ctx, params),
      shipMode: (params) => loadShipModeOptions(ctx, params),
      deliveryTerm: (params) => loadDeliveryTermOptions(ctx, params),
      portOfLoading: (params) => loadPortOfLoadingOptions(ctx, params),
      portOfDischarge: (params) => loadPortOfDischargeOptions(ctx, params),
      forwarder: (params) => loadForwarderOptions(ctx, params),
      job: (params, buyerId) => loadJobOptions(ctx, params, buyerId),
      po: (params, jobId) => loadJobPoOptions(ctx, params, jobId),
      poLines: (jobId, poId, shipmentId) => fetchPoLines(ctx, { jobId, poId, shipmentId }),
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
        const record = await fetchShipment(ctx, id)
        if (editorSessionRef.current !== session) return
        setEditorValues(recordToFormValues(record))
        setEditorInfo(recordToFormInfo(record))
      } catch (caught) {
        if (editorSessionRef.current !== session) return
        const message = reportError(caught, "Unable to load the shipment right now.")
        setEditorErrors([message])
      } finally {
        if (editorSessionRef.current === session) setEditorLoading(false)
      }
    },
    [ctx, reportError],
  )

  function openCreateDialog() {
    if (!access?.canCreate) {
      toast.error("You do not have permission to create shipments.")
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
      toast.error("Please complete the shipment before saving.")
      return
    }
    if (!readToken()) return

    const session = editorSessionRef.current
    setEditorSubmitting(true)
    setEditorErrors([])
    try {
      const payload = buildShipmentPayload(editorValues)
      let id = editingId
      if (editorMode === "create") {
        const created = await createShipment(ctx, payload)
        id = String(created.id)
        toast.success(`Shipment ${created.shipmentNo ?? ""} created successfully.`)
      } else if (editingId) {
        await updateShipment(ctx, editingId, payload)
        toast.success("Shipment updated successfully.")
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
      const message = errorMessage(caught, "Unable to save the shipment right now.")
      if (handleAuthFailure(message)) return
      setEditorErrors([message])
      toast.error(message)
    } finally {
      if (editorSessionRef.current === session) setEditorSubmitting(false)
    }
  }

  // ---------- status steps ----------

  /**
   * After a step: the lists, and the editor's status when it shows that shipment. A step changes the stored record only,
   * so the editor reloads it (unsaved edits there are lost; the step dialogs say nothing is saved from the form).
   */
  const afterStep = useCallback(
    (id: string) => {
      triggerRefresh()
      if (editorOpen && editingId === id) void loadEditor(id)
    },
    [editingId, editorOpen, loadEditor, triggerRefresh],
  )

  function openStep(step: ShipmentRowAction, target: StepTarget) {
    setStepTarget(target)
    setStepError("")
    if (step === "ship" || step === "arrive" || step === "cancel") {
      setStepValues(emptyStepValues())
      setInputStep(step)
    } else if (step === "book" || step === "reopen" || step === "revert") {
      setConfirmStep(step)
    }
  }

  async function runStep() {
    const step = inputStep ?? confirmStep
    if (!step || !stepTarget || stepWorking) return
    setStepWorking(true)
    setStepError("")
    const { id } = stepTarget
    const label = shipmentLabel(stepTarget)
    try {
      const body =
        step === "ship" || step === "arrive"
          ? { date: stepValues.date }
          : step === "cancel"
            ? { reason: stepValues.reason.trim() }
            : {}
      const updated = await changeShipmentStatus(ctx, id, step, body)
      const done: Record<typeof step, string> = {
        book: `Shipment ${label} booked.`,
        ship: `Shipment ${label} marked shipped.`,
        arrive: `Shipment ${label} marked arrived.`,
        cancel: `Shipment ${label} cancelled.`,
        reopen: `Shipment ${label} reopened.`,
        revert: `Shipment ${label} is ${updated?.status ? updated.status.toLowerCase() : "one step back"} again.`,
      }
      toast.success(done[step])
      closeStep()
      afterStep(id)
    } catch (caught) {
      setStepError(reportError(caught, "Unable to complete this step right now."))
    } finally {
      setStepWorking(false)
    }
  }

  // ---------- delete / restore ----------

  async function confirmSoftDelete() {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)
    try {
      await deleteShipment(ctx, deleteTarget.id)
      setRecentlyDeleted(deleteTarget)
      if (editingId === deleteTarget.id) closeEditor()
      setDeleteTarget(null)
      toast.success("Shipment moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      reportError(caught, "Unable to delete the shipment right now.")
    } finally {
      setDeleteWorking(false)
    }
  }

  const openPendingAction = useCallback((record: StepTarget, mode: DeletedShipmentActionMode) => {
    setPendingTarget(record)
    setPendingMode(mode)
  }, [])

  async function confirmPendingAction() {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)
    try {
      if (pendingMode === "restore") {
        await restoreShipment(ctx, pendingTarget.id)
        toast.success("Shipment restored successfully.")
      } else {
        await permanentlyDeleteShipment(ctx, pendingTarget.id)
        toast.success("Shipment deleted permanently.")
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

  function handleRowAction(record: ShipmentRecord, action: ShipmentRowAction) {
    if (action === "open") openEditDialog(record.id)
    else if (action === "delete") setDeleteTarget(record)
    else openStep(action, record)
  }

  // ---------- render ----------

  const activeTotal = meta?.total ?? records.length
  const deletedTotal = deletedMeta?.total ?? deletedRecords.length
  const editorReadOnly = editorMode !== "create" && (!access?.canUpdate || editorInfo?.status === "CANCELLED")

  const editorTarget: StepTarget | null =
    editingId && editorInfo
      ? {
          id: editingId,
          shipmentNo: editorInfo.shipmentNo,
          status: editorInfo.status,
          bookedDate: editorInfo.bookedDate || null,
          actualExFactoryDate: editorValues.actualExFactoryDate || null,
        }
      : null
  const editorSteps: ShipmentStepActions = (() => {
    if (!editorTarget || !access || editorLoading) return {}
    const allowed = shipmentSteps(editorTarget, access)
    const action = (step: ShipmentRowAction, ok: boolean) => (ok ? () => openStep(step, editorTarget) : undefined)
    return {
      onBook: action("book", allowed.book),
      onShip: action("ship", allowed.ship),
      onArrive: action("arrive", allowed.arrive),
      onCancel: action("cancel", allowed.cancel),
      onReopen: action("reopen", allowed.reopen),
      onRevert: action("revert", allowed.revert),
      onDelete: allowed.delete ? () => setDeleteTarget(editorTarget) : undefined,
    }
  })()

  const problem =
    loadedAccess?.key === accessKey && !loadedAccess.rules.canView
      ? {
          title: loadedAccess.error ? "Unable to load access" : "Access denied",
          description:
            loadedAccess.error || "You do not have permission to view the Shipment menu for the selected organization and company.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load shipments", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const confirm = confirmText(confirmStep, stepTarget)

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising orders"
      title="Shipments"
      description="টপ বারের কোম্পানি থেকে বায়ারের মাল পাঠানোর পরিকল্পনা ও বুকিং: কোন PO-র কোন কালার / সাইজ কত পিস, কোন ফরওয়ার্ডার, কোন ভেসেল, ETD / ETA, আর কবে কোম্পানি ছেড়েছে ও পৌঁছেছে। Shipped / Arrived শিপমেন্ট Order Status-এ Shipped হিসেবে গোনা হয়।"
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
      createLabel="New shipment"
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
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted shipment</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                          {shipmentLabel(recentlyDeleted)} মুছে ফেলা হয়েছে; এখনো ফিরিয়ে আনা যাবে।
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

              <ActiveShipmentsSection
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

              <DeletedShipmentsSection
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

      <ShipmentFormDialog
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
        steps={editorSteps}
        configurationCtx={selectedOrganizationId && !editorReadOnly ? ctx : undefined}
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={() => void submitEditor()}
      />

      <ShipmentStepDialog
        step={inputStep}
        shipmentNo={shipmentLabel(stepTarget)}
        minDate={inputStep === "arrive" ? stepTarget?.actualExFactoryDate?.slice(0, 10) : undefined}
        values={stepValues}
        working={stepWorking}
        error={stepError}
        onValuesChange={setStepValues}
        onOpenChange={(open) => {
          if (!open) closeStep()
        }}
        onConfirm={() => void runStep()}
      />

      <AppConfirmDialog
        open={Boolean(confirmStep)}
        title={confirm.title}
        description={stepError ? `${confirm.description} (${stepError})` : confirm.description}
        confirmLabel={confirm.confirm}
        working={stepWorking}
        onOpenChange={(open) => {
          if (!open) closeStep()
        }}
        onConfirm={() => void runStep()}
      />

      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete shipment"
        description={`${shipmentLabel(deleteTarget)} মুছে ফেলা হবে; ডিলিটেড তালিকা থেকে ফিরিয়ে আনা যাবে। এর নম্বর আর কাউকে দেওয়া হবে না।`}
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
        title={pendingMode === "permanent" ? "Delete shipment permanently" : "Restore shipment"}
        description={
          pendingMode === "permanent"
            ? `${shipmentLabel(pendingTarget)} চিরতরে মুছে ফেলা হবে; এটি আর ফিরিয়ে আনা যাবে না।`
            : `${shipmentLabel(pendingTarget)} আবার সক্রিয় তালিকায় ফিরে আসবে।`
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
