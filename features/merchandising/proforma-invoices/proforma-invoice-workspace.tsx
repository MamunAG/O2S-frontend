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
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { loadBankOptions } from "@/features/merchandising/banks/bank.options"
import {
  ActiveProformaInvoicesSection,
  type ProformaInvoiceRowAction,
} from "./component/active-proforma-invoices-section"
import { DeletedProformaInvoicesSection, type DeletedProformaInvoiceActionMode } from "./component/deleted-proforma-invoices-section"
import {
  ProformaInvoiceFormDialog,
  type ProformaInvoiceLookups,
} from "./component/proforma-invoice-form-dialog"
import type { ProformaInvoiceFilterLoaders } from "./component/proforma-invoice-filters"
import { ProformaInvoiceLinesDialog } from "./component/proforma-invoice-lines-dialog"
import {
  createProformaInvoice,
  deleteProformaInvoice,
  fetchPiWorkOrderLines,
  fetchProformaInvoice,
  fetchProformaInvoices,
  loadDeliveryTermOptions,
  loadPaymentTermOptions,
  loadPiWorkOrderOptions,
  loadPortOfLoadingOptions,
  loadShipModeOptions,
  loadSupplierOptions,
  permanentlyDeleteProformaInvoice,
  restoreProformaInvoice,
  updateProformaInvoice,
  type ApiContext,
} from "./proforma-invoice.api"
import {
  buildProformaInvoicePayload,
  EMPTY_FILTERS,
  emptyFormValues,
  formErrors,
  isLocked,
  piLabel,
  recordToFormInfo,
  recordToFormValues,
  woLineToValues,
  type PaginationMeta,
  type ProformaInvoiceAccessRules,
  type ProformaInvoiceFilterValues,
  type ProformaInvoiceFormInfo,
  type ProformaInvoiceFormValues,
  type ProformaInvoiceRecord,
  type ProformaInvoiceWoLine,
} from "./proforma-invoice.types"

// "view": where a save lands (R32): the stored record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

type Target = Pick<ProformaInvoiceRecord, "id" | "supplierPiNo" | "piNo">

const MENU_NAME = "Proforma Invoice"

const NO_ACCESS: ProformaInvoiceAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: ProformaInvoiceAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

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

// What a merchandiser follows up on a supplier's PI; a dated one fills the reminder's day from the PI.
function proformaInvoiceReminderSuggestions(record: ProformaInvoiceRecord): ReminderSuggestion[] {
  return [
    { label: "PI validity", date: record.validityDate },
    { label: "Open back-to-back L/C" },
    { label: "Goods receive" },
    { label: "Payment follow-up" },
  ]
}

export function ProformaInvoiceWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [records, setRecords] = useState<ProformaInvoiceRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<ProformaInvoiceFilterValues>(EMPTY_FILTERS)

  const [deletedRecords, setDeletedRecords] = useState<ProformaInvoiceRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<ProformaInvoiceFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorValues, setEditorValues] = useState<ProformaInvoiceFormValues>(emptyFormValues)
  const [editorInfo, setEditorInfo] = useState<ProformaInvoiceFormInfo | null>(null)
  const [editorErrors, setEditorErrors] = useState<string[]>([])
  // Goes up whenever the editor opens, closes or reloads, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)
  const [linesPickerOpen, setLinesPickerOpen] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<Target | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<Target | null>(null)
  const [pendingTarget, setPendingTarget] = useState<Target | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedProformaInvoiceActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])

  // The signed-in user's own reminders per row: the list's Reminders column and the row menu's "Set reminder".
  const recordIds = useMemo(() => records.map((record) => record.id), [records])
  const piReminders = useRowReminders(ctx, "proforma-invoice", recordIds)
  // The dialog's bank pickers: the organization's active banks.
  const bankLoader = useCallback((params: AppComboboxLoadParams) => loadBankOptions(ctx, params), [ctx])

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: ProformaInvoiceAccessRules; error: string } | null>(null)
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
    const request: Promise<ProformaInvoiceAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your Proforma Invoice access right now.")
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
      fetchProformaInvoices(ctx, { page, limit, filters: activeFilters }),
      fetchProformaInvoices(ctx, { page: deletedPage, limit: deletedLimit, filters: deletedFilters, deletedOnly: true }),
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
        const message = errorMessage(caught, "Unable to load proforma invoices right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, canLoad, ctx, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // ---------- lookups ----------

  const filterLoaders = useMemo<ProformaInvoiceFilterLoaders>(
    () => ({ supplier: (params) => loadSupplierOptions(ctx, params) }),
    [ctx],
  )

  const lookups = useMemo<ProformaInvoiceLookups>(
    () => ({
      supplier: (params) => loadSupplierOptions(ctx, params),
      paymentTerm: (params) => loadPaymentTermOptions(ctx, params),
      deliveryTerm: (params) => loadDeliveryTermOptions(ctx, params),
      shipMode: (params) => loadShipModeOptions(ctx, params),
      portOfLoading: (params) => loadPortOfLoadingOptions(ctx, params),
    }),
    [ctx],
  )

  const editorSupplierId = editorValues.supplier?.value ?? ""
  const loadPickerWorkOrders = useCallback(
    (params: AppComboboxLoadParams) => loadPiWorkOrderOptions(ctx, params, editorSupplierId),
    [ctx, editorSupplierId],
  )
  const fetchPickerLines = useCallback((workOrderId: string) => fetchPiWorkOrderLines(ctx, workOrderId, editingId), [ctx, editingId])
  const existingLineKeys = useMemo(() => new Set(editorValues.lines.map((line) => line.key)), [editorValues.lines])

  function addPickedLines(picked: ProformaInvoiceWoLine[]) {
    setEditorValues((current) => {
      const have = new Set(current.lines.map((line) => line.key))
      return { ...current, lines: [...current.lines, ...picked.filter((line) => !have.has(line.workOrderDetailId)).map(woLineToValues)] }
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
        const record = await fetchProformaInvoice(ctx, id)
        if (editorSessionRef.current !== session) return
        setEditorValues(recordToFormValues(record))
        setEditorInfo(recordToFormInfo(record))
      } catch (caught) {
        if (editorSessionRef.current !== session) return
        const message = reportError(caught, "Unable to load the proforma invoice right now.")
        setEditorErrors([message])
      } finally {
        if (editorSessionRef.current === session) setEditorLoading(false)
      }
    },
    [ctx, reportError],
  )

  function openCreateDialog() {
    if (!access?.canCreate) {
      toast.error("You do not have permission to create proforma invoices.")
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
      toast.error("Please complete the proforma invoice before saving.")
      return
    }
    if (!readToken()) return

    const session = editorSessionRef.current
    setEditorSubmitting(true)
    setEditorErrors([])
    try {
      const payload = buildProformaInvoicePayload(editorValues)
      let id = editingId
      if (editorMode === "create") {
        const created = await createProformaInvoice(ctx, payload)
        id = String(created.id)
        toast.success(`Proforma invoice ${created.piNo ?? ""} created successfully.`)
      } else if (editingId) {
        await updateProformaInvoice(ctx, editingId, payload)
        toast.success("Proforma invoice updated successfully.")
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
      const message = errorMessage(caught, "Unable to save the proforma invoice right now.")
      if (handleAuthFailure(message)) return
      setEditorErrors([message])
      toast.error(message)
    } finally {
      if (editorSessionRef.current === session) setEditorSubmitting(false)
    }
  }

  // ---------- delete / restore ----------

  async function confirmSoftDelete() {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)
    try {
      await deleteProformaInvoice(ctx, deleteTarget.id)
      setRecentlyDeleted(deleteTarget)
      if (editingId === deleteTarget.id) closeEditor()
      setDeleteTarget(null)
      toast.success("Proforma invoice moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      reportError(caught, "Unable to delete the proforma invoice right now.")
    } finally {
      setDeleteWorking(false)
    }
  }

  const openPendingAction = useCallback((record: Target, mode: DeletedProformaInvoiceActionMode) => {
    setPendingTarget(record)
    setPendingMode(mode)
  }, [])

  async function confirmPendingAction() {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)
    try {
      if (pendingMode === "restore") {
        await restoreProformaInvoice(ctx, pendingTarget.id)
        toast.success("Proforma invoice restored successfully.")
      } else {
        await permanentlyDeleteProformaInvoice(ctx, pendingTarget.id)
        toast.success("Proforma invoice deleted permanently.")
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

  function handleRowAction(record: ProformaInvoiceRecord, action: ProformaInvoiceRowAction) {
    if (action === "reminder") {
      piReminders.open({
        entityType: "proforma-invoice",
        entityId: record.id,
        label: record.supplierPiNo || record.piNo || "the PI",
        pageName: "Proforma Invoice",
        otherPageId: record.id,
        link: "/commercial/lc/proforma-invoices",
        suggestions: proformaInvoiceReminderSuggestions(record),
      })
      return
    }
    if (action === "open") openEditDialog(record.id)
    else setDeleteTarget(record)
  }

  // ---------- render ----------

  const activeTotal = meta?.total ?? records.length
  const deletedTotal = deletedMeta?.total ?? deletedRecords.length
  const editorLocked = editorMode !== "create" && Boolean(editorInfo && isLocked(editorInfo))
  const editorReadOnly = editorMode !== "create" && (!access?.canUpdate || editorLocked)
  const editorTarget: Target | null = editingId && editorInfo ? { id: editingId, supplierPiNo: editorValues.supplierPiNo, piNo: editorInfo.piNo } : null
  const editorDelete =
    editorTarget && access?.canDelete && !editorLocked && !editorLoading ? () => setDeleteTarget(editorTarget) : undefined

  const problem =
    loadedAccess?.key === accessKey && !loadedAccess.rules.canView
      ? {
          title: loadedAccess.error ? "Unable to load access" : "Access denied",
          description: loadedAccess.error || "You do not have permission to view the Proforma Invoice menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load proforma invoices", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Commercial L/C"
      title="Proforma Invoices"
      description="সাপ্লায়ারের প্রোফর্মা ইনভয়েস (PI): তাকে দেওয়া Issued ওয়ার্ক অর্ডারের লাইন, পরিমাণ ও দাম, মেয়াদ ও শর্ত। ব্যাক-টু-ব্যাক L/C এই PI-গুলোর বিপরীতে খোলা হয়; L/C-তে থাকা PI আর বদলানো যায় না।"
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
      createLabel="New PI"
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
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted proforma invoice</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">{piLabel(recentlyDeleted)} মুছে ফেলা হয়েছে; এখনো ফিরিয়ে আনা যাবে।</p>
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

              <ActiveProformaInvoicesSection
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
                reminderCounts={piReminders.counts}
              />

              <DeletedProformaInvoicesSection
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

      <ProformaInvoiceFormDialog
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
        onDelete={editorDelete}
        configurationCtx={selectedOrganizationId && !editorReadOnly ? ctx : undefined}
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={() => void submitEditor()}
      />

      {linesPickerOpen ? (
        <ProformaInvoiceLinesDialog
          open={linesPickerOpen}
          supplierName={editorValues.supplier?.label ?? ""}
          loadWorkOrders={loadPickerWorkOrders}
          fetchLines={fetchPickerLines}
          existingKeys={existingLineKeys}
          onOpenChange={setLinesPickerOpen}
          onAdd={addPickedLines}
        />
      ) : null}

      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete proforma invoice"
        description={`${piLabel(deleteTarget)} মুছে ফেলা হবে; ডিলিটেড তালিকা থেকে ফিরিয়ে আনা যাবে। এর PI নম্বর আর কাউকে দেওয়া হবে না।`}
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
        title={pendingMode === "permanent" ? "Delete proforma invoice permanently" : "Restore proforma invoice"}
        description={
          pendingMode === "permanent"
            ? `${piLabel(pendingTarget)} চিরতরে মুছে ফেলা হবে; এটি আর ফিরিয়ে আনা যাবে না।`
            : `${piLabel(pendingTarget)} আবার সক্রিয় তালিকায় ফিরে আসবে (সাপ্লায়ারের PI নম্বর অন্য PI না নিয়ে থাকলে এবং ওয়ার্ক অর্ডারে balance থাকলে)।`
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

      {piReminders.dialog}
    </div>
  )
}
