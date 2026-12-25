"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2, Plus, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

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
import { endSession } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"
import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { selectOptions } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import { ActiveBuyerDepartmentSection } from "./component/active-buyer-department-section"
import { DeletedBuyerDepartmentSection, type DeletedBuyerDepartmentActionMode } from "./component/deleted-buyer-department-section"
import { BuyerDepartmentFormDialog } from "./component/buyer-department-form-dialog"
import {
  createBuyerDepartment,
  fetchBuyerDepartment,
  fetchBuyerDepartments,
  permanentlyDeleteBuyerDepartment,
  restoreBuyerDepartment,
  softDeleteBuyerDepartment,
  updateBuyerDepartment,
} from "./buyer-department.service"
import {
  EMPTY_FILTERS,
  EMPTY_FORM_VALUES,
  type PaginationMeta,
  type BuyerDepartmentFilterValues,
  type BuyerDepartmentFormValues,
  type BuyerDepartmentRecord,
} from "./buyer-department.types"

// "view": where a save lands (R32): the saved record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

/** The name shown in dialogs and the recently-deleted banner. */
function getBuyerDepartmentLabel(buyerDepartment: BuyerDepartmentRecord) {
  return buyerDepartment.name
}

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string
  description: string
  actionLabel: string
  onAction: () => void
}) {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <Plus className="size-5" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
      <Button type="button" onClick={onAction} className="mt-6 rounded-xl">
        {actionLabel}
      </Button>
    </div>
  )
}

function DeleteConfirmDialog({
  open,
  buyerDepartment,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  buyerDepartment: BuyerDepartmentRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete buyer department</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {buyerDepartment ? getBuyerDepartmentLabel(buyerDepartment) : "this buyer department"}
            </span>{" "}
            মুছে ফেলা হবে। স্থায়ীভাবে মোছার আগে মুছে ফেলা তালিকা থেকে এটি আবার ফিরিয়ে আনা যাবে।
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
  buyerDepartment,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  action: DeletedBuyerDepartmentActionMode
  buyerDepartment: BuyerDepartmentRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const title = action === "restore" ? "Restore buyer department" : "Delete buyer department permanently"
  const description =
    action === "restore"
      ? "এই বায়ার ডিপার্টমেন্ট আবার সক্রিয় তালিকায় ফিরে আসবে:"
      : "এই বায়ার ডিপার্টমেন্ট স্থায়ীভাবে মুছে যাবে, আর ফেরানো যাবে না:"

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {description}{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {buyerDepartment ? getBuyerDepartmentLabel(buyerDepartment) : "this buyer department"}
            </span>
            ।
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

function WorkspaceSkeleton() {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full">
        <div className="space-y-4 p-2 sm:p-3 lg:p-4">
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
                <div className="h-5 w-40 rounded-full bg-slate-200 dark:bg-slate-800" />
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
                  <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
                  <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
                </div>
                <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-900" />
              </div>
            </CardContent>
          </Card>
          <Card className={CARD_CLASS}>
            <CardContent className="p-6">
              <div className="space-y-3">
                <div className="h-5 w-44 rounded-full bg-slate-200 dark:bg-slate-800" />
                <div className="h-40 rounded-2xl bg-slate-100 dark:bg-slate-900" />
              </div>
            </CardContent>
          </Card>
        </div>
      </ScrollArea>
    </div>
  )
}

export function BuyerDepartmentWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [buyerDepartments, setBuyerDepartments] = useState<BuyerDepartmentRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<BuyerDepartmentFilterValues>(EMPTY_FILTERS)

  const [deletedBuyerDepartments, setDeletedBuyerDepartments] = useState<BuyerDepartmentRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<BuyerDepartmentFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorError, setEditorError] = useState("")
  const [editorValues, setEditorValues] = useState<BuyerDepartmentFormValues>(EMPTY_FORM_VALUES)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<BuyerDepartmentRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<BuyerDepartmentRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<BuyerDepartmentRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedBuyerDepartmentActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined

  // Everything the two lists depend on. `loaded` records which request last finished, so "loading" and
  // "error" are derived instead of set inside the effect (react-hooks/set-state-in-effect).
  const requestKey = JSON.stringify([
    page, limit, activeFilters, deletedPage, deletedLimit, deletedFilters, organizationId, refreshVersion,
  ])
  const [loaded, setLoaded] = useState<{ key: string; error: string } | null>(null)
  const loading = loaded?.key !== requestKey
  const error = !loading && loaded ? loaded.error : ""

  const handleAuthFailure = useCallback(
    (message: string) => {
      if (!isAuthFailure(message)) return false

      // clears the session, remembers this page and goes to /sign-in; the next sign-in opens this page again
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

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()
      setSelectedOrganizationId(next || "")
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [])

  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  // Loads the active and the deleted page together; a newer request cancels the older one's result.
  useEffect(() => {
    const token = readToken()
    if (!token) return

    let cancelled = false

    Promise.all([
      fetchBuyerDepartments({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId }),
      fetchBuyerDepartments({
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
        setBuyerDepartments(active.items)
        setMeta(active.meta)
        setDeletedBuyerDepartments(deleted.items)
        setDeletedMeta(deleted.meta)
        setLoaded({ key: requestKey, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load buyer department data right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [apiUrl, activeFilters, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  function openCreateDialog() {
    setEditorMode("create")
    setEditorError("")
    setEditingId(null)
    setEditorValues(EMPTY_FORM_VALUES)
    setEditorOpen(true)
  }

  // R32: reads the record from the API into the open dialog: on Edit, and again after every save
  const loadEditor = useCallback(async (id: string) => {
    setEditorLoading(true)

    try {
      const token = readToken()
      if (!token) return

      const rec = await fetchBuyerDepartment({ apiUrl, accessToken: token, id, organizationId })
      setEditorValues({
        name: rec.name ?? "",
        buyer: rec.buyerId ? { value: rec.buyerId, label: rec.buyerName || rec.buyerId } : null,
        description: rec.description ?? "",
        isActive: rec.isActive !== false,
      })
    } catch (caught) {
      const message = errorMessage(caught, "Unable to load the selected buyer department.")
      if (!handleAuthFailure(message)) {
        setEditorError(message)
        toast.error(message)
      }
    } finally {
      setEditorLoading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  // The Buyer picker (form and filters): the organization's active buyers, page by page (select-options, no menu needed).
  const loadBuyerOptions = useCallback(
    (params: AppComboboxLoadParams) =>
      selectOptions({ apiUrl, organizationId: organizationId ?? "" }, "/merchandising/buyer", (r) => String(r.displayName ?? r.name ?? ""), {
        name: params.query,
        isActive: true,
        pageNumber: params.page,
        pageSize: params.limit,
      }),
    [apiUrl, organizationId],
  )

  const openEditDialog = useCallback((id: string) => {
    setEditorMode("edit")
    setEditingId(id)
    setEditorValues(EMPTY_FORM_VALUES)
    setEditorError("")
    setEditorOpen(true)
    void loadEditor(id)
  }, [loadEditor])

  const submitEditor = useCallback(async (values: BuyerDepartmentFormValues) => {
    if (!values.name.trim()) {
      setEditorError("Buyer department name is required.")
      return
    }
    if (!values.buyer) {
      setEditorError("Buyer is required.")
      return
    }

    setEditorSubmitting(true)
    setEditorError("")

    try {
      const token = readToken()
      if (!token) return

      let savedId: string | null = null
      if (editorMode === "create") {
        const created = await createBuyerDepartment({ apiUrl, accessToken: token, values, organizationId })
        savedId = String(created.id)
        toast.success("Buyer department created successfully.")
      } else if (editingId != null) {
        await updateBuyerDepartment({ apiUrl, accessToken: token, id: editingId, values, organizationId })
        savedId = editingId
        toast.success("Buyer department updated successfully.")
      }

      // R32: the dialog stays open on the saved record in view mode (Close | Add New | Edit), read back from the API
      // (what the server stored: codes, defaults, audit fields)
      triggerRefresh()
      if (savedId) {
        setEditorMode("view")
        setEditingId(savedId)
        await loadEditor(savedId)
      }
    } catch (caught) {
      const message = errorMessage(caught, "Unable to save the buyer department right now.")
      if (!handleAuthFailure(message)) {
        setEditorError(message)
        toast.error(message)
      }
    } finally {
      setEditorSubmitting(false)
    }
  }, [apiUrl, editingId, editorMode, handleAuthFailure, loadEditor, organizationId, readToken, triggerRefresh])

  const confirmSoftDelete = useCallback(async () => {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)

    try {
      const token = readToken()
      if (!token) return

      await softDeleteBuyerDepartment({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
      setRecentlyDeleted(deleteTarget)
      setDeleteTarget(null)
      toast.success("Buyer department moved to deleted.")
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the buyer department right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

  function openPendingAction(buyerDepartment: BuyerDepartmentRecord, mode: DeletedBuyerDepartmentActionMode) {
    setPendingTarget(buyerDepartment)
    setPendingMode(mode)
  }

  const confirmPendingAction = useCallback(async () => {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)

    try {
      const token = readToken()
      if (!token) return

      if (pendingMode === "restore") {
        await restoreBuyerDepartment({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Buyer department restored successfully.")
      } else {
        await permanentlyDeleteBuyerDepartment({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Buyer department deleted permanently.")
      }

      if (recentlyDeleted?.id === pendingTarget.id) setRecentlyDeleted(null)
      setPendingTarget(null)
      setPendingMode(null)
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to complete the action right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setPendingWorking(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, pendingMode, pendingTarget, pendingWorking, readToken, recentlyDeleted, triggerRefresh])

  const activeTotal = meta?.total ?? buyerDepartments.length
  const deletedTotal = deletedMeta?.total ?? deletedBuyerDepartments.length
  const activeOnPage = buyerDepartments.filter((row) => row.isActive !== false).length

  // Nothing has finished loading yet (also while redirecting to sign-in).
  if (!loaded) {
    return <WorkspaceSkeleton />
  }

  // Shared header: eyebrow, title, description, badges, and the Refresh / New buttons
  // (AppRefreshButton / AppAddNewButton inside ModulePageHeader). A dropdown or bulk action for the table goes in
  // `actions` (R15), a template download / upload dropdown in `leadingActions` (before Refresh, R4): never in the
  // active section.
  const header = (
    <ModulePageHeader
      eyebrow="Merchandising"
      title="Buyer Department Setup"
      description="বায়ারের ডিপার্টমেন্ট (Men's, Ladies, Kids ...) তৈরি, দেখা ও হালনাগাদ করুন; স্টাইল এন্ট্রিতে বেছে নেওয়া যায়।"
      badges={
        error
          ? []
          : [
              { label: `Total ${activeTotal}`, variant: "secondary" },
              { label: `Active ${activeOnPage}` },
              { label: `Deleted ${deletedTotal}` },
              ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
            ]
      }
      onRefresh={triggerRefresh}
      onCreate={error ? undefined : openCreateDialog}
      createLabel="New buyer department"
    />
  )

  if (error) {
    return (
      <div className="space-y-4 p-2 sm:p-3 lg:p-4">
        {header}
        <EmptyState title="Unable to load buyer departments" description={error} actionLabel="Try again" onAction={triggerRefresh} />
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full">
        <div className="space-y-4 p-2 sm:p-3 lg:p-4">
          {header}

          {recentlyDeleted ? (
            <Card className="border-amber-200 bg-amber-50/80 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
              <CardContent className="p-4 sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted buyer department</p>
                    <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                      {getBuyerDepartmentLabel(recentlyDeleted)} was soft deleted and can still be restored.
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
                </div>
              </CardContent>
            </Card>
          ) : null}

          <ActiveBuyerDepartmentSection
            data={buyerDepartments}
            meta={meta}
            loading={loading}
            page={page}
            limit={limit}
            filters={activeFilters}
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

          <DeletedBuyerDepartmentSection
            data={deletedBuyerDepartments}
            meta={deletedMeta}
            loading={loading}
            page={deletedPage}
            limit={deletedLimit}
            filters={deletedFilters}
            loadBuyerOptions={loadBuyerOptions}
            onFilterChange={(next) => {
              setDeletedFilters(next)
              setDeletedPage(1)
            }}
            onPageChange={setDeletedPage}
            onLimitChange={setDeletedLimit}
            onOpenAction={openPendingAction}
          />
        </div>
      </ScrollArea>

      <BuyerDepartmentFormDialog
        open={editorOpen}
        loading={editorLoading}
        submitting={editorSubmitting}
        error={editorError}
        mode={editorMode}
        values={editorValues}
        onValuesChange={setEditorValues}
        loadBuyerOptions={loadBuyerOptions}
        onOpenChange={(open) => {
          setEditorOpen(open)
          if (!open) {
            setEditorValues(EMPTY_FORM_VALUES)
            setEditorError("")
            setEditorLoading(false)
            setEditorSubmitting(false)
            setEditingId(null)
          }
        }}
        onSubmit={submitEditor}
        onAddNew={openCreateDialog}
        onEdit={() => {
          setEditorError("")
          setEditorMode("edit")
        }}
      />

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        buyerDepartment={deleteTarget}
        working={deleteWorking}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={confirmSoftDelete}
      />

      <DeletedActionDialog
        open={Boolean(pendingTarget && pendingMode)}
        action={pendingMode ?? "restore"}
        buyerDepartment={pendingTarget}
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
