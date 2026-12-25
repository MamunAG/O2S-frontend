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

import { ActivePortOfDischargeSection } from "./component/active-port-of-discharge-section"
import { DeletedPortOfDischargeSection, type DeletedPortOfDischargeActionMode } from "./component/deleted-port-of-discharge-section"
import { PortOfDischargeFormDialog } from "./component/port-of-discharge-form-dialog"
import {
  createPortOfDischarge,
  fetchPortOfDischarge,
  fetchPortsOfDischarge,
  permanentlyDeletePortOfDischarge,
  restorePortOfDischarge,
  softDeletePortOfDischarge,
  updatePortOfDischarge,
} from "./port-of-discharge.service"
import {
  EMPTY_FILTERS,
  EMPTY_FORM_VALUES,
  type PaginationMeta,
  type PortOfDischargeFilterValues,
  type PortOfDischargeFormValues,
  type PortOfDischargeRecord,
} from "./port-of-discharge.types"

// "view": where a save lands (R32): the saved record read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

/** The name shown in dialogs and the recently-deleted banner. */
function getPortOfDischargeLabel(portOfDischarge: PortOfDischargeRecord) {
  return portOfDischarge.name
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
  portOfDischarge,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  portOfDischarge: PortOfDischargeRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete port of discharge</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {portOfDischarge ? getPortOfDischargeLabel(portOfDischarge) : "this port of discharge"}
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
  portOfDischarge,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  action: DeletedPortOfDischargeActionMode
  portOfDischarge: PortOfDischargeRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const title = action === "restore" ? "Restore port of discharge" : "Delete port of discharge permanently"
  const description =
    action === "restore"
      ? "এই পোর্ট অব ডিসচার্জ আবার সক্রিয় তালিকায় ফিরে আসবে:"
      : "এই পোর্ট অব ডিসচার্জ স্থায়ীভাবে মুছে যাবে, আর ফেরানো যাবে না:"

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {description}{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {portOfDischarge ? getPortOfDischargeLabel(portOfDischarge) : "this port of discharge"}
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

export function PortOfDischargeWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [portsOfDischarge, setPortsOfDischarge] = useState<PortOfDischargeRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<PortOfDischargeFilterValues>(EMPTY_FILTERS)

  const [deletedPortsOfDischarge, setDeletedPortsOfDischarge] = useState<PortOfDischargeRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<PortOfDischargeFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorError, setEditorError] = useState("")
  const [editorValues, setEditorValues] = useState<PortOfDischargeFormValues>(EMPTY_FORM_VALUES)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<PortOfDischargeRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<PortOfDischargeRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<PortOfDischargeRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedPortOfDischargeActionMode | null>(null)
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
      fetchPortsOfDischarge({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId }),
      fetchPortsOfDischarge({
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
        setPortsOfDischarge(active.items)
        setMeta(active.meta)
        setDeletedPortsOfDischarge(deleted.items)
        setDeletedMeta(deleted.meta)
        setLoaded({ key: requestKey, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load port of discharge data right now.")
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

      const rec = await fetchPortOfDischarge({ apiUrl, accessToken: token, id, organizationId })
      setEditorValues({
        name: rec.name ?? "",
        country: rec.countryId ? { value: rec.countryId, label: rec.country?.name || rec.countryId } : null,
        description: rec.description ?? "",
        isActive: rec.isActive !== false,
      })
    } catch (caught) {
      const message = errorMessage(caught, "Unable to load the selected port of discharge.")
      if (!handleAuthFailure(message)) {
        setEditorError(message)
        toast.error(message)
      }
    } finally {
      setEditorLoading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  // The form's Country picker: the organization's active countries, page by page (select-options, no menu needed).
  const loadCountryOptions = useCallback(
    (params: AppComboboxLoadParams) =>
      selectOptions({ apiUrl, organizationId: organizationId ?? "" }, "/configuration/country", (r) => String(r.name ?? ""), {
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

  const submitEditor = useCallback(async (values: PortOfDischargeFormValues) => {
    if (!values.name.trim()) {
      setEditorError("Port of discharge name is required.")
      return
    }

    setEditorSubmitting(true)
    setEditorError("")

    try {
      const token = readToken()
      if (!token) return

      let savedId: string | null = null
      if (editorMode === "create") {
        const created = await createPortOfDischarge({ apiUrl, accessToken: token, values, organizationId })
        savedId = String(created.id)
        toast.success("Port of discharge created successfully.")
      } else if (editingId != null) {
        await updatePortOfDischarge({ apiUrl, accessToken: token, id: editingId, values, organizationId })
        savedId = editingId
        toast.success("Port of discharge updated successfully.")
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
      const message = errorMessage(caught, "Unable to save the port of discharge right now.")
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

      await softDeletePortOfDischarge({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
      setRecentlyDeleted(deleteTarget)
      setDeleteTarget(null)
      toast.success("Port of discharge moved to deleted.")
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the port of discharge right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

  function openPendingAction(portOfDischarge: PortOfDischargeRecord, mode: DeletedPortOfDischargeActionMode) {
    setPendingTarget(portOfDischarge)
    setPendingMode(mode)
  }

  const confirmPendingAction = useCallback(async () => {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)

    try {
      const token = readToken()
      if (!token) return

      if (pendingMode === "restore") {
        await restorePortOfDischarge({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Port of discharge restored successfully.")
      } else {
        await permanentlyDeletePortOfDischarge({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Port of discharge deleted permanently.")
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

  const activeTotal = meta?.total ?? portsOfDischarge.length
  const deletedTotal = deletedMeta?.total ?? deletedPortsOfDischarge.length
  const activeOnPage = portsOfDischarge.filter((row) => row.isActive !== false).length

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
      title="Port of Discharge Setup"
      description="শিপমেন্টের ড্রপডাউনে যে পোর্ট অব ডিসচার্জ দেখা যায়, তা এখানে তৈরি, দেখা ও হালনাগাদ করুন।"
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
      createLabel="New port of discharge"
    />
  )

  if (error) {
    return (
      <div className="space-y-4 p-2 sm:p-3 lg:p-4">
        {header}
        <EmptyState title="Unable to load ports of discharge" description={error} actionLabel="Try again" onAction={triggerRefresh} />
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
                    <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted port of discharge</p>
                    <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                      {getPortOfDischargeLabel(recentlyDeleted)} was soft deleted and can still be restored.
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

          <ActivePortOfDischargeSection
            data={portsOfDischarge}
            meta={meta}
            loading={loading}
            page={page}
            limit={limit}
            filters={activeFilters}
            onFilterChange={(next) => {
              setActiveFilters(next)
              setPage(1)
            }}
            onPageChange={setPage}
            onLimitChange={setLimit}
            onEdit={openEditDialog}
            onDelete={setDeleteTarget}
          />

          <DeletedPortOfDischargeSection
            data={deletedPortsOfDischarge}
            meta={deletedMeta}
            loading={loading}
            page={deletedPage}
            limit={deletedLimit}
            filters={deletedFilters}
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

      <PortOfDischargeFormDialog
        open={editorOpen}
        loading={editorLoading}
        submitting={editorSubmitting}
        error={editorError}
        mode={editorMode}
        values={editorValues}
        onValuesChange={setEditorValues}
        loadCountryOptions={loadCountryOptions}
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
        portOfDischarge={deleteTarget}
        working={deleteWorking}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={confirmSoftDelete}
      />

      <DeletedActionDialog
        open={Boolean(pendingTarget && pendingMode)}
        action={pendingMode ?? "restore"}
        portOfDischarge={pendingTarget}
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
