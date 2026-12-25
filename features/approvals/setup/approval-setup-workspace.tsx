"use client"

// Approval Setup (menu "Approval Setup", /support/approval-setup): who approves each kind of document, user wise.
// The master is a document type + the user whose documents it approves (none = all users, the default chain); the
// details are its levels and approvers. A submission follows its submitter's own active chain of the type, else the
// default one. The list shows every chain; a row opens the master–detail form.

import { useCallback, useEffect, useState } from "react"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { ModulePageHeader } from "@/components/module-page-header"
import { Card, CardContent } from "@/components/ui/card"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { parseStoredAuthUser } from "@/lib/auth-session"

import { deleteApprovalSetup, fetchApprovalSetup, fetchApprovalSetups, fetchSetupDocumentTypes, saveApprovalSetup } from "../approvals.api"
import { EMPTY_APPROVAL_SETUP_FILTERS, type ApprovalSetup, type ApprovalSetupFilters } from "../approvals.types"
import { APPROVALS_QUERY_KEY, endSessionOnAuthFailure, errorMessage, isAuthFailure, useApprovalsContext } from "../use-approvals"
import { ApprovalSetupFormDialog, emptySetupDraft, setupDraftOf, setupPayloadOf, type SetupDraft } from "./approval-setup-form-dialog"
import { ApprovalSetupSection, setupUserLabel } from "./approval-setup-section"

const MENU_NAME = "Approval Setup"
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

type Access = { canView: boolean; canCreate: boolean; canUpdate: boolean; canDelete: boolean }
const FULL_ACCESS: Access = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

// "view": where a save lands (R32): the saved setup read only, with Add New and Edit beside Close.
type Editor = { mode: "create" | "edit" | "view"; id: string; draft: SetupDraft | null; error: string }

export function ApprovalSetupWorkspace({ apiUrl }: { apiUrl: string }) {
  const client = useQueryClient()
  const { ctx, organizationId } = useApprovalsContext(apiUrl)
  const enabled = Boolean(organizationId)

  const [filters, setFilters] = useState<ApprovalSetupFilters>(EMPTY_APPROVAL_SETUP_FILTERS)
  const [filterUserLabel, setFilterUserLabel] = useState("")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<ApprovalSetup | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)

  const access = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "setup-access", organizationId],
    enabled,
    queryFn: async (): Promise<Access> => {
      if (parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin") return FULL_ACCESS
      const token = window.localStorage.getItem("access_token")
      if (!token) throw new Error("Your session expired. Please sign in again.")
      return fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })
    },
  })
  const canView = Boolean(access.data?.canView)
  const canCreate = Boolean(access.data?.canCreate)
  const canUpdate = Boolean(access.data?.canUpdate)
  const canDelete = Boolean(access.data?.canDelete)

  const types = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "setup-types", organizationId],
    queryFn: () => fetchSetupDocumentTypes(ctx),
    enabled: enabled && canView,
  })
  const list = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "setups", organizationId, filters, page, limit],
    queryFn: () => fetchApprovalSetups(ctx, filters, page, limit),
    enabled: enabled && canView,
    placeholderData: keepPreviousData,
  })
  // The row opened for editing, read fresh (its levels as saved now).
  const editingId = editor && editor.mode !== "create" ? editor.id : ""
  const opened = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "setup", organizationId, editingId],
    queryFn: () => fetchApprovalSetup(ctx, editingId),
    enabled: enabled && Boolean(editingId),
    staleTime: 0,
  })

  const failure = access.error ?? types.error ?? list.error ?? opened.error
  useEffect(() => {
    if (failure) endSessionOnAuthFailure(failure)
  }, [failure])

  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: [APPROVALS_QUERY_KEY] })
  }, [client])

  const openCreate = () =>
    setEditor({ mode: "create", id: "", draft: emptySetupDraft(filters.documentType || types.data?.[0]?.documentType || ""), error: "" })
  const openRow = useCallback((setup: ApprovalSetup) => setEditor({ mode: "edit", id: setup.id, draft: null, error: "" }), [])
  const askDelete = useCallback((setup: ApprovalSetup) => setDeleting(setup), [])

  // Until the user changes something, the edit form shows the row as read (no draft copied in an effect).
  const draft = editor?.draft ?? (opened.data && editor && editor.mode !== "create" ? setupDraftOf(opened.data) : null)
  const readOnly = editor && editor.mode !== "create" ? !canUpdate : !canCreate

  async function save() {
    if (!editor || !draft) return
    setSaving(true)
    try {
      const saved = await saveApprovalSetup(ctx, editor.mode === "edit" ? editor.id : null, setupPayloadOf(draft))
      toast.success(editor.mode === "create" ? "Approval setup saved." : "Approval setup updated.")
      // R32: the dialog stays open on the saved setup, read only (Close | Add New | Edit), read back from the API
      // (no draft: the form shows the fresh read; the old read is dropped so it never shows for a moment)
      const savedId = editor.mode === "edit" ? editor.id : String(saved?.id ?? "")
      if (savedId) {
        client.removeQueries({ queryKey: [APPROVALS_QUERY_KEY, "setup", organizationId, savedId] })
        setEditor({ mode: "view", id: savedId, draft: null, error: "" })
      } else setEditor(null)
      refresh()
    } catch (error) {
      if (!endSessionOnAuthFailure(error)) {
        const message = errorMessage(error, "Unable to save the approval setup.")
        setEditor((current) => (current ? { ...current, draft, error: message } : current))
        toast.error(message)
      }
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeleteWorking(true)
    try {
      await deleteApprovalSetup(ctx, deleting.id)
      toast.success("Approval setup deleted.")
      setDeleting(null)
      refresh()
    } catch (error) {
      if (!endSessionOnAuthFailure(error)) toast.error(errorMessage(error, "Unable to delete the approval setup."))
    } finally {
      setDeleteWorking(false)
    }
  }

  const total = list.data?.meta?.total ?? 0
  const missingDefaults = (types.data ?? []).filter((type) => !type.hasDefault)
  const badges = canView
    ? [
        { label: `Total ${total}`, variant: "secondary" as const },
        ...(missingDefaults.length ? [{ label: `${missingDefaults.length} type(s) without a default`, variant: "outline" as const }] : []),
      ]
    : []

  return (
    <div className={PAGE_CLASS}>
      <ModulePageHeader
        eyebrow="Identity & access"
        title="Approval Setup"
        description="ডকুমেন্টের ধরন ও ইউজার অনুযায়ী লেভেলভিত্তিক অনুমোদনকারী ঠিক করুন; ইউজারের নিজের চেইন না থাকলে ডিফল্ট চেইন।"
        badges={badges}
        onRefresh={refresh}
        onCreate={canCreate ? openCreate : undefined}
        createLabel="New setup"
      />

      {failure && !isAuthFailure(failure) ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          {errorMessage(failure, "Unable to load the approval setup.")}
        </div>
      ) : null}

      {access.data && !canView ? (
        <Card className="border-dashed">
          <CardContent className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-300">
            এই পেজ দেখার অনুমতি আপনার নেই (মেনু &quot;Approval Setup&quot;)।
          </CardContent>
        </Card>
      ) : null}

      {canView && missingDefaults.length ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
          ডিফল্ট (All users) চেইন নেই: {missingDefaults.map((type) => type.title).join(", ")} — যাদের নিজের চেইন নেই তারা এগুলো অনুমোদনের জন্য
          পাঠাতে পারবে না।
        </div>
      ) : null}

      {canView ? (
        <ApprovalSetupSection
          ctx={ctx}
          data={list.data?.items ?? []}
          meta={list.data?.meta ?? null}
          page={page}
          limit={limit}
          loading={enabled && (list.isLoading || (list.isFetching && list.isPlaceholderData))}
          filters={filters}
          filterUserLabel={filterUserLabel}
          types={types.data ?? []}
          canUpdate={canUpdate}
          canDelete={canDelete}
          onFilterChange={(next, userLabel) => {
            setFilters(next)
            if (userLabel !== undefined) setFilterUserLabel(userLabel)
            setPage(1)
          }}
          onPageChange={setPage}
          onLimitChange={setLimit}
          onOpen={openRow}
          onDelete={askDelete}
        />
      ) : null}

      {editor ? (
        <ApprovalSetupFormDialog
          open
          mode={editor.mode}
          ctx={ctx}
          types={types.data ?? []}
          draft={draft ?? emptySetupDraft("")}
          loading={editor.mode !== "create" && !draft}
          submitting={saving}
          error={editor.error}
          readOnly={readOnly}
          view={
            editor.mode === "view"
              ? {
                  onAddNew: canCreate ? openCreate : undefined,
                  onEdit: () => setEditor((current) => (current ? { ...current, mode: "edit", error: "" } : current)),
                }
              : undefined
          }
          onDraftChange={(next) => setEditor((current) => (current ? { ...current, draft: next } : current))}
          onOpenChange={(open) => !open && !saving && setEditor(null)}
          onSubmit={() => void save()}
        />
      ) : null}

      <AppConfirmDialog
        open={Boolean(deleting)}
        title="Delete this approval setup?"
        description={
          deleting
            ? `${deleting.documentTypeTitle || deleting.documentType} · ${setupUserLabel(deleting)}: its levels go with it. ${
                deleting.userId ? "This user's documents then follow the default chain." : "Users without a chain of their own can no longer submit these documents."
              } Decisions already made are kept.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        working={deleteWorking}
        onOpenChange={(open) => !open && !deleteWorking && setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
