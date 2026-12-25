"use client"

// GMT Costing list page: the costings of the selected organization, and the entry dialog. Ported from ClickERP's
// gmt-costing-index.tsx. A costing has no soft delete in the API, so there is no deleted section and Delete is a
// confirmed permanent delete.

import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { ModulePageHeader } from "@/components/module-page-header"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActiveGmtCostingSection, EmptyState } from "./component/active-gmt-costing-section"
import { GmtCostingFormDialog, type GmtCostingDialogMode } from "./component/gmt-costing-form-dialog"
import { GmtCostingSheetDialog } from "./component/gmt-costing-sheet-dialog"
import { DocumentApprovalDialog } from "@/features/approvals/component/document-approval-dialog"
import { deleteGmtCosting, fetchGmtCostings, type ApiContext } from "./gmt-costing.api"
import { EMPTY_FILTERS, GMT_COSTING_DOCUMENT_TYPE, type AccessRules, type GmtCostingFilters, type GmtCostingListItem, type PageMeta } from "./gmt-costing.types"

/** The API's menu name (GmtCostingEndpoints.menuName). */
export const GMT_COSTING_MENU_NAME = "Gmt Costing"

const NO_ACCESS: AccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: AccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// Inline-size containment: the wide table scrolls inside its card instead of widening the page.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

type EditorState = { open: boolean; mode: GmtCostingDialogMode; id: string | null }

const CLOSED_EDITOR: EditorState = { open: false, mode: "create", id: null }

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

export function GmtCostingWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [organizationId, setOrganizationId] = useState(() => (typeof window === "undefined" ? "" : readSelectedOrganizationId()))

  const [rows, setRows] = useState<GmtCostingListItem[]>([])
  const [meta, setMeta] = useState<PageMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [filters, setFilters] = useState<GmtCostingFilters>(EMPTY_FILTERS)

  const [editor, setEditor] = useState<EditorState>(CLOSED_EDITOR)
  const [sheetFor, setSheetFor] = useState<GmtCostingListItem | null>(null)
  const [approvalFor, setApprovalFor] = useState<GmtCostingListItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<GmtCostingListItem | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)

  const ctx: ApiContext = useMemo(() => ({ apiUrl, organizationId }), [apiUrl, organizationId])

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: AccessRules; error: string } | null>(null)
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const access = loadedAccess?.rules ?? null
  const accessReady = loadedAccess?.key === accessKey

  const requestKey = JSON.stringify([organizationId, filters, page, limit, refreshVersion])
  const [loaded, setLoaded] = useState<{ key: string; organizationId: string; error: string } | null>(null)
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

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = (event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()) || ""
      if (next === organizationId) return
      setOrganizationId(next)
      setPage(1)
      // the buyer and style filters, and anything open, belong to the organization just left
      setFilters(EMPTY_FILTERS)
      setEditor(CLOSED_EDITOR)
      setSheetFor(null)
      setApprovalFor(null)
      setDeleteTarget(null)
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [organizationId])

  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  // What the user may do here; a global admin skips the menu check.
  useEffect(() => {
    const token = readToken()
    if (!token) return

    let cancelled = false
    const isAdmin = parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin"
    const request: Promise<AccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({
          apiUrl,
          accessToken: token,
          organizationId: organizationId || undefined,
          menuName: GMT_COSTING_MENU_NAME,
        })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your GMT costing access.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoadedAccess({ key: accessKey, rules: NO_ACCESS, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [accessKey, apiUrl, handleAuthFailure, organizationId, readToken])

  const canLoad = Boolean(accessReady && access?.canView && organizationId)

  // Loads the page; a newer request cancels the older one's result.
  useEffect(() => {
    if (!canLoad) return

    let cancelled = false

    fetchGmtCostings(ctx, {
      page,
      limit,
      costName: filters.costName.trim(),
      buyerId: filters.buyer?.value,
      styleId: filters.style?.value,
      isActive: filters.isActive,
      approvalStatus: filters.approvalStatus,
      fromCostDate: filters.fromCostDate,
      toCostDate: filters.toCostDate,
    })
      .then((result) => {
        if (cancelled) return
        setRows(result?.items ?? [])
        setMeta(result?.meta ?? null)
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load GMT costings right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [canLoad, ctx, filters, handleAuthFailure, limit, organizationId, page, requestKey])

  const openEditor = useCallback((mode: GmtCostingDialogMode, id: string | null) => setEditor({ open: true, mode, id }), [])
  const setEditorOpen = useCallback((open: boolean) => setEditor((current) => ({ ...current, open })), [])

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)

    try {
      await deleteGmtCosting(ctx, deleteTarget.id)
      toast.success(`${deleteTarget.costName} deleted.`)
      setDeleteTarget(null)
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the GMT costing.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [ctx, deleteTarget, deleteWorking, handleAuthFailure, triggerRefresh])

  // The state shown instead of the table, if any.
  const problem =
    loadedAccess?.error
      ? { title: "Unable to load your access", description: loadedAccess.error, retry: true }
      : access && !access.canView
        ? { title: "No access", description: "You do not have permission to view GMT costings.", retry: false }
        : access && !organizationId
          ? { title: "No organization selected", description: "Select an organization to see its GMT costings.", retry: false }
          : error
            ? { title: "Unable to load GMT costings", description: error, retry: true }
            : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || loaded?.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Costing & budget"
      title="GMT Costing"
      description="GMT কস্টিং তৈরি, পর্যালোচনা ও রক্ষণাবেক্ষণ করুন।"
      badges={
        problem
          ? []
          : [
              { label: `Total ${meta?.total ?? rows.length}`, variant: "secondary" },
              { label: `Active ${rows.filter((row) => row.isActive).length}` },
            ]
      }
      onRefresh={triggerRefresh}
      onCreate={!problem && access?.canCreate ? () => openEditor("create", null) : undefined}
      createLabel="New GMT costing"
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
                actionLabel="Try again"
                onAction={problem.retry ? triggerRefresh : undefined}
              />
            </>
          ) : (
            <>
              {header}
              <ActiveGmtCostingSection
                ctx={ctx}
                data={rows}
                meta={meta}
                loading={loading}
                page={page}
                limit={limit}
                filters={filters}
                access={access ?? NO_ACCESS}
                onFilterChange={(next) => {
                  setFilters(next)
                  setPage(1)
                }}
                onPageChange={setPage}
                onLimitChange={setLimit}
                onOpen={openEditor}
                onSheet={setSheetFor}
                onApproval={setApprovalFor}
                onDelete={setDeleteTarget}
              />
            </>
          )}
        </div>
      </ScrollArea>

      {editor.open ? (
        <GmtCostingFormDialog
          key={`${editor.mode}-${editor.id ?? "new"}`}
          open={editor.open}
          mode={editor.mode}
          costingId={editor.id}
          ctx={ctx}
          access={access ?? NO_ACCESS}
          onAuthFailure={handleAuthFailure}
          onOpenChange={setEditorOpen}
          onSaved={(id) => {
            triggerRefresh()
            // R32: the saved costing, read only (a new key: the dialog reads it back from the API)
            setEditor(id ? { open: true, mode: "view", id } : CLOSED_EDITOR)
          }}
          onAddNew={access?.canCreate ? () => openEditor("create", null) : undefined}
          onApprovalChanged={triggerRefresh}
        />
      ) : null}

      {sheetFor ? (
        <GmtCostingSheetDialog
          ctx={ctx}
          costing={sheetFor}
          onOpenChange={(open) => {
            if (!open) setSheetFor(null)
          }}
        />
      ) : null}

      {approvalFor ? (
        <DocumentApprovalDialog
          ctx={ctx}
          documentType={GMT_COSTING_DOCUMENT_TYPE}
          documentId={approvalFor.id}
          documentLabel={`GMT Costing · ${approvalFor.costName}`}
          approvalStatus={approvalFor.approvalStatus}
          canSubmit={Boolean(access?.canUpdate)}
          onOpenChange={(open) => {
            if (!open) setApprovalFor(null)
          }}
          onChanged={triggerRefresh}
        />
      ) : null}

      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete GMT costing?"
        description={`${deleteTarget?.costName ?? "এই কস্টিং"} এবং এর সব সারি স্থায়ীভাবে মুছে যাবে। যে কস্টিং থেকে বাজেট তৈরি হয়েছে সেটি মোছা যাবে না।`}
        confirmLabel="Delete"
        destructive
        working={deleteWorking}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
