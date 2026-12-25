"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "@/lib/navigation"
import { FileText, Loader2, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import { AppActionButton } from "@/components/app-action-button"
import type { AppComboboxLoadParams, AppComboboxLoadResult, AppComboboxOption } from "@/components/app-combobox"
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
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { fetchBuyers } from "@/features/merchandising/buyers/buyer.service"
import { fetchJobNumbersByBuyer } from "@/features/merchandising/jobs/job.service"
import type { ApiContext } from "@/features/reminders/reminders.api"
import { useRowReminders } from "@/features/reminders/use-row-reminders"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActiveTnaSection, EmptyState } from "./component/active-tna-section"
import { DeletedTnaSection, type DeletedTnaActionMode } from "./component/deleted-tna-section"
import { TnaFormDialog } from "./component/tna-form-dialog"
import type { ImportTnaOption, LoadImportTnaOptionsParams } from "./component/tna-import-dialog"
import { TnaTaskFromDialog } from "./component/tna-task-from-dialog"
import {
  createTna,
  fetchTnaDetailRevisions,
  fetchTnaRecord,
  fetchTnaRecords,
  fetchTnaTasks,
  permanentlyDeleteTna,
  restoreTna,
  softDeleteTna,
  updateTna,
} from "./tna.service"
import {
  EMPTY_FILTERS,
  type PaginationMeta,
  type TnaAccessRules,
  type TnaFilterValues,
  type TnaFormValues,
  type TnaRecord,
  type TnaTaskRecord,
} from "./tna.types"

// "view": where a save lands (R32): the saved TNA read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

const MENU_NAME = "TNA"
const REPORT_HREF = "/merchandising/production/tna/report"

const NO_ACCESS: TnaAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: TnaAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

function emptyFormValues(): TnaFormValues {
  return {
    buyerId: "",
    jobId: "",
    leadTime: "0",
    tnaDetails: [
      {
        id: crypto.randomUUID(),
        taskId: "",
        executionDate: "",
        days: "1",
        relationFormula: "",
        isPersisted: false,
        revisions: [],
      },
    ],
  }
}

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

function getTnaLabel(record?: TnaRecord | null) {
  if (!record) return "this TNA record"
  const buyer = record.buyer?.displayName?.trim() || record.buyer?.name?.trim() || "this TNA record"
  const job = record.job?.jobNo?.trim() || "this TNA record"
  return `${buyer} / ${job}`
}

function DeleteConfirmDialog({
  open,
  record,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  record: TnaRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete TNA</AlertDialogTitle>
          <AlertDialogDescription>
            This will soft delete <span className="font-medium text-slate-900 dark:text-slate-100">{getTnaLabel(record)}</span>. You can
            restore it before removing it permanently.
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
  action: DeletedTnaActionMode
  record: TnaRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{action === "restore" ? "Restore TNA" : "Delete TNA permanently"}</AlertDialogTitle>
          <AlertDialogDescription>
            {action === "restore"
              ? "Bring this TNA record back into the active list."
              : "This will permanently remove the TNA record and cannot be undone."}{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">{getTnaLabel(record)}</span>.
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

export function TnaWorkspace({ apiUrl }: { apiUrl: string }) {
  const router = useRouter()
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [taskVersion, setTaskVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [records, setRecords] = useState<TnaRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<TnaFilterValues>(EMPTY_FILTERS)

  const [deletedRecords, setDeletedRecords] = useState<TnaRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<TnaFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorError, setEditorError] = useState("")
  const [editorValues, setEditorValues] = useState<TnaFormValues>(emptyFormValues)
  const [initialBuyer, setInitialBuyer] = useState<AppComboboxOption | null>(null)
  const [initialJob, setInitialJob] = useState<AppComboboxOption | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  // Goes up whenever the editor opens or closes, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)
  const [taskManagerOpen, setTaskManagerOpen] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<TnaRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<TnaRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<TnaRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedTnaActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined


  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: TnaAccessRules; error: string } | null>(null)
  const access = loadedAccess?.rules ?? null

  const requestKey = JSON.stringify([
    page, limit, activeFilters, deletedPage, deletedLimit, deletedFilters, organizationId, refreshVersion,
  ])
  const [loaded, setLoaded] = useState<{ key: string; organizationId: string | undefined; error: string } | null>(null)
  const loading = loaded?.key !== requestKey
  const error = !loading && loaded ? loaded.error : ""

  // The form's task picker: the organization's active TNA tasks, read again when the task dialog changes them.
  const taskKey = JSON.stringify([organizationId, refreshVersion, taskVersion])
  const [loadedTasks, setLoadedTasks] = useState<{ key: string; items: TnaTaskRecord[] } | null>(null)
  const taskOptions = useMemo(() => loadedTasks?.items ?? [], [loadedTasks])
  const taskOptionsLoading = loadedTasks?.key !== taskKey

  const handleAuthFailure = useCallback((message: string) => {
    if (!isAuthFailure(message)) return false
    endSession()
    return true
  }, [])

  /** The stored token, or null after sending the user to sign in. */
  const readToken = useCallback(() => {
    const token = window.localStorage.getItem("access_token")
    if (!token) handleAuthFailure("Your session expired. Please sign in again.")
    return token
  }, [handleAuthFailure])

  // The signed-in user's own reminders on a TNA's tasks: the list's Reminders column and the row menu's "Set reminder"
  // (each reminder names its task: page "TNA Task" + the task row's id, the TNA as the record).
  const reminderCtx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])
  const tnaIds = useMemo(() => records.map((record) => record.id), [records])
  const tnaReminders = useRowReminders(reminderCtx, "tna", tnaIds)
  const openTnaReminders = tnaReminders.open
  const openSetReminder = useCallback(
    async (record: Pick<TnaRecord, "id" | "job">, taskDetailId?: string) => {
      // the list carries no task rows: read the TNA for its tasks and their days
      const token = readToken()
      if (!token) return
      let full: TnaRecord
      try {
        full = await fetchTnaRecord({ apiUrl, accessToken: token, id: record.id, organizationId })
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : "Unable to load the TNA."
        if (!handleAuthFailure(message)) toast.error(message)
        return
      }
      const jobNo = full.job?.jobNo?.trim() || record.job?.jobNo?.trim() || "the job"
      const events = [...(full.tnaDetails ?? [])]
        .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0))
        .map((detail) => ({ id: detail.id, label: detail.task?.name?.trim() || "Task", date: detail.executionDate ?? null }))
      openTnaReminders({
        entityType: "tna",
        entityId: record.id,
        label: `the TNA of ${jobNo}`,
        pageName: "TNA",
        otherPageId: record.id,
        link: "/merchandising/production/tna",
        events,
        eventPageName: "TNA Task",
        initialEventId: taskDetailId,
      })
    },
    [apiUrl, handleAuthFailure, openTnaReminders, organizationId, readToken],
  )

  const closeEditor = useCallback(() => {
    editorSessionRef.current += 1
    setEditorOpen(false)
    setEditorValues(emptyFormValues())
    setInitialBuyer(null)
    setInitialJob(null)
    setEditorError("")
    setEditorLoading(false)
    setEditorSubmitting(false)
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
      setTaskManagerOpen(false)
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
    const request: Promise<TnaAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your TNA access right now.")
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
      fetchTnaRecords({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId }),
      fetchTnaRecords({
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
        setRecords(active.items)
        setMeta(active.meta)
        setDeletedRecords(deleted.items)
        setDeletedMeta(deleted.meta)
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load TNA records right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, apiUrl, canLoad, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // The task options of the form (100 active tasks, as before).
  useEffect(() => {
    if (!canLoad) return

    const token = readToken()
    if (!token) return

    let cancelled = false

    fetchTnaTasks({ apiUrl, accessToken: token, page: 1, limit: 100, organizationId })
      .then((response) => {
        if (!cancelled) setLoadedTasks({ key: taskKey, items: response.items })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load TNA tasks right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoadedTasks({ key: taskKey, items: [] })
      })

    return () => {
      cancelled = true
    }
  }, [apiUrl, canLoad, handleAuthFailure, organizationId, readToken, taskKey])

  // ---------- lookups ----------

  const loadBuyerOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams): Promise<AppComboboxLoadResult<AppComboboxOption>> => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }
      const response = await fetchBuyers({
        apiUrl, accessToken: token, page: lookupPage, limit: lookupLimit, filters: { name: query, isActive: "true" }, organizationId,
      })
      return {
        items: response.items.map((buyer) => ({ value: buyer.id, label: buyer.displayName?.trim() || buyer.name })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  // A buyer's jobs (the list, the form and the import dialog all pick a job of the chosen buyer).
  const loadJobOptions = useCallback(
    async ({ query }: AppComboboxLoadParams, buyerId?: string): Promise<AppComboboxLoadResult<AppComboboxOption>> => {
      if (!buyerId?.trim()) return { items: [], hasNextPage: false }
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      const jobs = await fetchJobNumbersByBuyer({ apiUrl, accessToken: token, buyerId: buyerId.trim(), organizationId })
      const normalizedQuery = query.trim().toLowerCase()
      return {
        items: jobs
          .filter((job) => !normalizedQuery || (job.jobNo?.trim() || "").toLowerCase().includes(normalizedQuery))
          .map((job) => ({ value: job.id, label: job.jobNo?.trim() || job.id })),
        hasNextPage: false,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  // The import dialog's source list: saved TNAs other than the one being edited.
  const loadImportTnaOptions = useCallback(
    async ({ buyerId, jobId, leadTime, query, page: lookupPage, limit: lookupLimit }: LoadImportTnaOptionsParams): Promise<AppComboboxLoadResult<ImportTnaOption>> => {
      const token = readToken()
      if (!token) throw new Error("Your session expired. Please sign in again.")

      try {
        const normalizedQuery = query.trim().toLowerCase()
        const response = await fetchTnaRecords({
          apiUrl,
          accessToken: token,
          page: normalizedQuery ? 1 : lookupPage,
          limit: normalizedQuery ? 100 : lookupLimit,
          filters: { buyerId: buyerId ?? "", jobId: jobId ?? "", leadTime: leadTime ?? "" },
          organizationId,
        })

        const items = response.items
          .filter((record) => record.id !== editingId)
          .filter((record) => {
            if (!normalizedQuery) return true
            const createdAt = record.created_at ? String(record.created_at).slice(0, 10) : ""
            return `${record.id} ${createdAt} ${getTnaLabel(record)}`.toLowerCase().includes(normalizedQuery)
          })
          .map((record) => {
            const createdAt = record.created_at ? String(record.created_at).slice(0, 10) : "saved TNA"
            const rowCount = record.tnaDetails?.length ?? 0
            return { value: record.id, label: `${createdAt} / ${rowCount} row${rowCount === 1 ? "" : "s"}`, record }
          })

        return { items, hasNextPage: normalizedQuery ? false : response.meta.hasNextPage }
      } catch (caught) {
        handleAuthFailure(errorMessage(caught, ""))
        throw caught
      }
    },
    [apiUrl, editingId, handleAuthFailure, organizationId, readToken],
  )

  const loadImportTnaRecord = useCallback(
    async (id: string) => {
      const token = readToken()
      if (!token) throw new Error("Your session expired. Please sign in again.")
      try {
        return await fetchTnaRecord({ apiUrl, accessToken: token, id, organizationId })
      } catch (caught) {
        handleAuthFailure(errorMessage(caught, ""))
        throw caught
      }
    },
    [apiUrl, handleAuthFailure, organizationId, readToken],
  )

  const loadDetailRevisions = useCallback(
    async (tnaId: string, detailId: string) => {
      const token = readToken()
      if (!token) throw new Error("Your session expired. Please sign in again.")
      try {
        return await fetchTnaDetailRevisions({ apiUrl, accessToken: token, tnaId, detailId, organizationId })
      } catch (caught) {
        handleAuthFailure(errorMessage(caught, ""))
        throw caught
      }
    },
    [apiUrl, handleAuthFailure, organizationId, readToken],
  )

  // ---------- editor ----------

  function openCreateDialog() {
    if (!access?.canCreate) {
      toast.error("You do not have permission to create TNA records.")
      return
    }
    closeEditor()
    editorSessionRef.current += 1
    setEditorMode("create")
    setEditorOpen(true)
  }

  // R32: loads a TNA into the open dialog, as its edit form or (after a save) its read-only view
  const openRecord = useCallback(async (id: string, mode: EditorMode) => {
    const session = ++editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session
    setEditorMode(mode)
    setEditingId(id)
    setEditorError("")
    setEditorOpen(true)
    setEditorLoading(true)

    const token = readToken()
    if (!token) return

    try {
      const record = await fetchTnaRecord({ apiUrl, accessToken: token, id, organizationId })
      if (!isCurrent()) return
      setEditorValues({
        buyerId: record.buyerId ?? "",
        jobId: record.jobId ?? "",
        leadTime: String(record.leadTime ?? 0),
        tnaDetails: (record.tnaDetails ?? []).map((detail) => ({
          id: detail.id || crypto.randomUUID(),
          taskId: detail.taskId ?? "",
          executionDate: detail.executionDate ? String(detail.executionDate).slice(0, 10) : "",
          days: String(detail.days ?? 0),
          sortOrder: detail.sortOrder ?? undefined,
          relationFormula: detail.relationFormula ?? "",
          isPersisted: Boolean(detail.id),
          revisions: [],
        })),
      })
      setInitialBuyer(record.buyerId ? { value: record.buyerId, label: record.buyer?.displayName?.trim() || record.buyer?.name?.trim() || record.buyerId } : null)
      setInitialJob(record.jobId ? { value: record.jobId, label: record.job?.jobNo?.trim() || record.jobId } : null)
    } catch (caught) {
      if (!isCurrent()) return
      const message = errorMessage(caught, "Unable to load the TNA record right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      if (isCurrent()) setEditorLoading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  const openEditDialog = useCallback(
    (id: string) => {
      if (!access?.canUpdate) {
        toast.error("You do not have permission to update TNA records.")
        return
      }
      void openRecord(id, "edit")
    },
    [access?.canUpdate, openRecord],
  )

  async function submitEditor(values: TnaFormValues) {
    if (editorSubmitting || editorLoading) return
    if (editorMode === "create" ? !access?.canCreate : !access?.canUpdate) {
      toast.error(`You do not have permission to ${editorMode === "create" ? "create" : "update"} TNA records.`)
      return
    }

    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session
    const token = readToken()
    if (!token) return

    setEditorSubmitting(true)
    setEditorError("")
    try {
      let savedId: string | null = null
      if (editorMode === "create") {
        const created = await createTna({ apiUrl, accessToken: token, payload: values, organizationId })
        toast.success("TNA created successfully.")
        savedId = String(created.id)
      } else if (editingId) {
        await updateTna({ apiUrl, accessToken: token, id: editingId, payload: values, organizationId })
        toast.success("TNA updated successfully.")
        savedId = editingId
      }
      triggerRefresh()
      if (!isCurrent()) return
      // R32: the dialog stays open on the saved TNA, read only (Close | Add New | Edit), read back from the API
      if (savedId) {
        setEditorSubmitting(false)
        void openRecord(savedId, "view")
      } else closeEditor()
    } catch (caught) {
      if (!isCurrent()) return
      const message = errorMessage(caught, "Unable to save the TNA right now.")
      if (handleAuthFailure(message)) return
      setEditorError(message)
      toast.error(message)
    } finally {
      if (isCurrent()) setEditorSubmitting(false)
    }
  }

  // ---------- delete / restore ----------

  const requestSoftDelete = useCallback((record: TnaRecord) => {
    if (!access?.canDelete) {
      toast.error("You do not have permission to delete TNA records.")
      return
    }
    setDeleteTarget(record)
  }, [access?.canDelete])

  const confirmSoftDelete = useCallback(async () => {
    if (!deleteTarget || deleteWorking) return
    const token = readToken()
    if (!token) return

    setDeleteWorking(true)
    try {
      await softDeleteTna({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
      setRecentlyDeleted(deleteTarget)
      setDeleteTarget(null)
      toast.success("TNA moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the TNA right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const openPendingAction = useCallback((record: TnaRecord, mode: DeletedTnaActionMode) => {
    setPendingTarget(record)
    setPendingMode(mode)
  }, [])

  // Restore and permanent delete both need Delete, as the API's restore / permanent routes do.
  const confirmPendingAction = useCallback(async () => {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    if (!access?.canDelete) {
      toast.error("You do not have permission to restore or delete TNA records.")
      return
    }
    const token = readToken()
    if (!token) return

    setPendingWorking(true)
    try {
      if (pendingMode === "restore") {
        await restoreTna({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("TNA restored successfully.")
      } else {
        await permanentlyDeleteTna({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("TNA deleted permanently.")
      }
      const doneId = pendingTarget.id
      setRecentlyDeleted((current) => (current?.id === doneId ? null : current))
      setPendingTarget(null)
      setPendingMode(null)
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to complete this action right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setPendingWorking(false)
    }
  }, [access?.canDelete, apiUrl, handleAuthFailure, organizationId, pendingMode, pendingTarget, pendingWorking, readToken, triggerRefresh])

  // ---------- render ----------

  const activeTotal = meta?.total ?? records.length
  const deletedTotal = deletedMeta?.total ?? deletedRecords.length
  const activeCount = useMemo(() => records.filter((record) => !record.deleted_at).length, [records])

  const problem =
    loadedAccess?.key === accessKey && !loadedAccess.rules.canView
      ? {
          title: loadedAccess.error ? "Unable to load access" : "TNA access unavailable",
          description: loadedAccess.error || "You do not have permission to view the TNA menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load TNA", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising production"
      title="TNA"
      description="Create, review, and maintain TNA records with task timelines."
      badges={
        problem
          ? []
          : [
              { label: `Total ${activeTotal}`, variant: "secondary" },
              { label: `Active ${activeCount}` },
              { label: `Deleted ${deletedTotal}` },
              ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
            ]
      }
      onRefresh={triggerRefresh}
      actions={
        !problem && access?.canView ? (
          <AppActionButton icon={<FileText />} onClick={() => router.push(REPORT_HREF)}>
            Report
          </AppActionButton>
        ) : null
      }
      onCreate={!problem && access?.canCreate ? openCreateDialog : undefined}
      createLabel="New TNA"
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

              {recentlyDeleted && access?.canDelete ? (
                <Card className="border-amber-200 bg-amber-50/80 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted TNA</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                          {getTnaLabel(recentlyDeleted)} was soft deleted and can still be restored.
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

              <ActiveTnaSection
                data={records}
                meta={meta}
                loading={loading}
                page={page}
                limit={limit}
                filters={activeFilters}
                access={access ?? NO_ACCESS}
                loadBuyerOptions={loadBuyerOptions}
                loadJobOptions={loadJobOptions}
                onFilterChange={(next) => {
                  setActiveFilters(next)
                  setPage(1)
                }}
                onPageChange={setPage}
                onLimitChange={setLimit}
                onEdit={openEditDialog}
                onDelete={requestSoftDelete}
                onSetReminder={(record) => void openSetReminder(record)}
                reminderCounts={tnaReminders.counts}
              />

              <DeletedTnaSection
                data={deletedRecords}
                meta={deletedMeta}
                loading={loading}
                page={deletedPage}
                limit={deletedLimit}
                filters={deletedFilters}
                access={access ?? NO_ACCESS}
                loadBuyerOptions={loadBuyerOptions}
                loadJobOptions={loadJobOptions}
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

      <TnaFormDialog
        open={editorOpen}
        mode={editorMode}
        loading={editorLoading}
        submitting={editorSubmitting}
        error={editorError}
        initialBuyer={initialBuyer}
        initialJob={initialJob}
        initialValues={editorValues}
        taskOptions={taskOptions}
        taskOptionsLoading={taskOptionsLoading}
        currentTnaId={editingId}
        loadBuyerOptions={loadBuyerOptions}
        loadJobOptions={loadJobOptions}
        loadImportTnaOptions={loadImportTnaOptions}
        loadImportTnaRecord={loadImportTnaRecord}
        loadDetailRevisions={loadDetailRevisions}
        onNewTask={() => setTaskManagerOpen(true)}
        onSetTaskReminder={editingId ? (detailId) => void openSetReminder({ id: editingId }, detailId) : undefined}
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={submitEditor}
        onAddNew={access?.canCreate ? openCreateDialog : undefined}
        onEdit={() => {
          setEditorError("")
          setEditorMode("edit")
        }}
        editBlockedReason={access?.canUpdate ? "" : "You do not have permission to update TNA records."}
      />

      {/* after the editor, so a task's reminder dialog opens over it */}
      {tnaReminders.dialog}

      <TnaTaskFromDialog
        open={taskManagerOpen}
        apiUrl={apiUrl}
        organizationId={organizationId}
        onOpenChange={setTaskManagerOpen}
        onTasksChanged={() => setTaskVersion((current) => current + 1)}
      />

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        record={deleteTarget}
        working={deleteWorking}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={() => void confirmSoftDelete()}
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
        onConfirm={() => void confirmPendingAction()}
      />
    </div>
  )
}
