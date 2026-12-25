"use client"

import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"

import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { readSelectedCompanyId } from "@/lib/company-selection"

import { ActiveSalaryStructureSection } from "./component/active-salary-structure-section"
import { DeletedSalaryStructureSection } from "./component/deleted-salary-structure-section"
import { SalaryStructureDialog } from "./component/salary-structure-dialog"
import {
  day,
  emptyStructureValues,
  newVersionValues,
  structurePayload,
  structureValuesOf,
  type StructureFormValues,
  type StructureRow,
} from "./salary-structure.types"
import { hrRequest } from "../shared/hr-api"
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import { loadSalaryComponentOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import { HrRecentlyDeleted } from "../shared/hr-recently-deleted"
import { setupCompanyOptions, useSetupCompany } from "../shared/hr-setup-company"
import { HrSetupFileMenu } from "../shared/hr-setup-file-menu"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

const BASE = "/api/v1/hr/salary-structure"
const NO_STRUCTURES: StructureRow[] = []

function pageOf<T>(rows: T[], page: number, size: number) {
  return rows.slice((page - 1) * size, page * size)
}

export function SalaryStructureWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  const company = useSetupCompany(organizationId)
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)

  // The list comes whole from the API (every version) and is paged here. Salary assignments are a page of their own.
  const structureKey = organizationId ? JSON.stringify([organizationId, refreshVersion]) : null
  const { data: structures, loading } = useHrLoad<StructureRow[]>(
    structureKey,
    () => hrRequest<StructureRow[]>(context(), BASE),
    NO_STRUCTURES,
    (caught) => handleError(caught, "Unable to load the salary structures."),
  )
  const { data: deletedStructures, loading: deletedLoading } = useHrLoad<StructureRow[]>(
    structureKey,
    () => hrRequest<StructureRow[]>(context(), BASE, { query: { deletedOnly: true } }),
    NO_STRUCTURES,
    (caught) => handleError(caught, "Unable to load the deleted salary structures."),
  )
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return term ? structures.filter((item) => `${item.code} ${item.name}`.toLowerCase().includes(term)) : structures
  }, [search, structures])
  const activeCount = useMemo(() => structures.filter((item) => item.isActive).length, [structures])

  // --- structure dialog: create (or a new version) or edit, then the saved one read only (View, with Add New and Edit) ---
  const [structureOpen, setStructureOpen] = useState(false)
  const [structureValues, setStructureValues] = useState<StructureFormValues>(() => emptyStructureValues())
  const [viewed, setViewed] = useState<StructureRow | null>(null)
  const [editing, setEditing] = useState<StructureRow | null>(null)
  const [structureLoading, setStructureLoading] = useState(false)
  const [structureSubmitting, setStructureSubmitting] = useState(false)
  const [structureError, setStructureError] = useState("")

  const loadComponents = useCallback((params: AppComboboxLoadParams) => loadSalaryComponentOptions({ apiUrl, organizationId }, params), [apiUrl, organizationId])

  async function loadStructure(id: string) {
    setStructureLoading(true)
    try {
      return await hrRequest<StructureRow>(context(), `${BASE}/${id}`)
    } catch (caught) {
      setStructureError(handleError(caught, "Unable to load the salary structure.", false))
      return null
    } finally {
      setStructureLoading(false)
    }
  }

  function openNewStructure() {
    // a new structure is this company's own unless "All companies" is chosen
    setStructureValues(emptyStructureValues(readSelectedCompanyId()))
    setEditing(null)
    setViewed(null)
    setStructureError("")
    setStructureOpen(true)
  }

  // The dialog opens read only while the structure loads (so a failure shows in it), then turns into the form.
  async function openView(row: StructureRow) {
    setEditing(null)
    setViewed(row)
    setStructureError("")
    setStructureOpen(true)
    const full = await loadStructure(row.id)
    if (full) setViewed(full)
    return full
  }

  async function openEdit(row: StructureRow) {
    const full = await openView(row)
    if (!full) return
    if (full.paidUntil) {
      setStructureError(`The payroll until ${day(full.paidUntil)} was made with this structure, so it cannot be edited. Use New version from the row menu.`)
      return
    }
    setStructureValues(structureValuesOf(full))
    setEditing(full)
    setViewed(null)
  }

  async function openNewVersion(row: StructureRow) {
    const full = await openView(row)
    if (!full) return
    setStructureValues(newVersionValues(full))
    setViewed(null)
  }

  async function submitStructure() {
    const body = structurePayload(structureValues)
    if (typeof body === "string") {
      setStructureError(body)
      return
    }
    setStructureSubmitting(true)
    setStructureError("")
    try {
      const saved = await hrRequest<StructureRow>(context(), editing ? `${BASE}/${editing.id}` : BASE, {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(body),
      })
      toast.success(`Salary structure ${saved.code} v${saved.version} saved.${saved.isActive ? "" : " Activate it to use it in payroll."}`)
      triggerRefresh()
      // The dialog stays open on the saved structure, read only (the user's choice, 2026-12-25), read back from the API
      // so it shows what was stored; its footer offers Add New and Edit.
      setEditing(null)
      setViewed(saved)
      setStructureSubmitting(false)
      const full = await loadStructure(saved.id)
      if (full) setViewed(full)
    } catch (caught) {
      setStructureError(handleError(caught, "Unable to save the salary structure.", false))
    } finally {
      setStructureSubmitting(false)
    }
  }

  // --- activation ---
  const [activationTarget, setActivationTarget] = useState<StructureRow | null>(null)
  const [activating, setActivating] = useState(false)
  async function activate() {
    if (!activationTarget) return
    setActivating(true)
    try {
      await hrRequest(context(), `${BASE}/${activationTarget.id}/activate`, { method: "POST" })
      toast.success(`Salary structure ${activationTarget.code} v${activationTarget.version} activated.`)
      setActivationTarget(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, "Unable to activate the salary structure.")
    } finally {
      setActivating(false)
    }
  }

  // --- soft delete: a version no submitted payroll was made with and no assignment refers to (the API answers 409 otherwise) ---
  const [deleteTarget, setDeleteTarget] = useState<StructureRow | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<StructureRow | null>(null)
  async function remove() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await hrRequest(context(), `${BASE}/${deleteTarget.id}`, { method: "DELETE", allowEmpty: true })
      toast.success(`Salary structure ${deleteTarget.code} v${deleteTarget.version} deleted.`)
      setRecentlyDeleted(deleteTarget)
      setDeleteTarget(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, "Unable to delete the salary structure.")
    } finally {
      setDeleting(false)
    }
  }

  // --- a deleted structure: restore it, or remove it for good ---
  const [pending, setPending] = useState<{ mode: "restore" | "permanent"; row: StructureRow } | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)
  async function confirmPending() {
    if (!pending) return
    const { mode, row } = pending
    setPendingWorking(true)
    try {
      if (mode === "restore") await hrRequest(context(), `${BASE}/${row.id}/restore`, { method: "POST", allowEmpty: true })
      else await hrRequest(context(), `${BASE}/${row.id}/permanent`, { method: "DELETE", allowEmpty: true })
      toast.success(`Salary structure ${row.code} v${row.version} ${mode === "restore" ? "restored" : "permanently deleted"}.`)
      if (recentlyDeleted?.id === row.id) setRecentlyDeleted(null)
      setPending(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, mode === "restore" ? "Unable to restore the salary structure." : "Unable to delete the salary structure permanently.")
    } finally {
      setPendingWorking(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / limit))
  const deletedTotalPages = Math.max(1, Math.ceil(deletedStructures.length / deletedLimit))
  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="Salary Structure"
        description="ভার্সনসহ বেতন কাঠামো আর ফর্মুলা তৈরি করুন; কর্মীদের বেতন দিন Salary Assignment পেজে।"
        badges={[
          { label: `${structures.length} structures`, variant: "secondary" },
          { label: `${activeCount} active` },
          { label: `${deletedStructures.length} deleted` },
          ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
        ]}
        leadingActions={
          <HrSetupFileMenu
            apiUrl={apiUrl}
            resource={BASE}
            plural="salary structures"
            filters={{ search }}
            companyOwned
            saveNote="সেভের পর কাঠামোগুলো Draft থাকে; পেরোলে ব্যবহার করতে তালিকার মেনু থেকে Activate করুন।"
            onSaved={triggerRefresh}
          />
        }
        onRefresh={triggerRefresh}
        onCreate={openNewStructure}
        createLabel="New structure"
      />
      {recentlyDeleted ? (
        <HrRecentlyDeleted
          title="Recently deleted salary structure"
          label={`${recentlyDeleted.name} (${recentlyDeleted.code} v${recentlyDeleted.version})`}
          onRestore={() => setPending({ mode: "restore", row: recentlyDeleted })}
          onDeletePermanently={() => setPending({ mode: "permanent", row: recentlyDeleted })}
        />
      ) : null}
      <ActiveSalaryStructureSection
        data={pageOf(filtered, Math.min(page, totalPages), limit)}
        loading={loading}
        page={Math.min(page, totalPages)}
        totalPages={totalPages}
        limit={limit}
        search={search}
        onSearchChange={(value) => {
          setSearch(value)
          setPage(1)
        }}
        onPageChange={setPage}
        onLimitChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        onView={(row) => void openView(row)}
        onEdit={(row) => void openEdit(row)}
        onNewVersion={(row) => void openNewVersion(row)}
        onActivate={setActivationTarget}
        onDelete={setDeleteTarget}
      />
      <DeletedSalaryStructureSection
        data={pageOf(deletedStructures, Math.min(deletedPage, deletedTotalPages), deletedLimit)}
        total={deletedStructures.length}
        loading={deletedLoading}
        page={Math.min(deletedPage, deletedTotalPages)}
        totalPages={deletedTotalPages}
        limit={deletedLimit}
        onPageChange={setDeletedPage}
        onLimitChange={(next) => {
          setDeletedLimit(next)
          setDeletedPage(1)
        }}
        onRestore={(row) => setPending({ mode: "restore", row })}
        onDeletePermanently={(row) => setPending({ mode: "permanent", row })}
      />
      <SalaryStructureDialog
        open={structureOpen}
        values={structureValues}
        companyOptions={setupCompanyOptions(company, structureValues.companyId, editing?.companyName)}
        structure={viewed}
        editing={editing}
        loading={structureLoading}
        submitting={structureSubmitting}
        error={structureError}
        onOpenChange={setStructureOpen}
        onValuesChange={setStructureValues}
        onSubmit={submitStructure}
        onAddNew={openNewStructure}
        onEdit={(row) => void openEdit(row)}
        loadComponents={loadComponents}
      />
      <HrConfirmDialog
        open={Boolean(activationTarget)}
        title="Activate salary structure?"
        description={`${activationTarget?.code ?? ""} v${activationTarget?.version ?? ""} সক্রিয় হবে আর পেরোলে ব্যবহার করা যাবে।`}
        confirmLabel="Activate"
        working={activating}
        onOpenChange={(next) => (next ? null : setActivationTarget(null))}
        onConfirm={activate}
      />
      <HrConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete salary structure?"
        description={`${deleteTarget?.code ?? ""} v${deleteTarget?.version ?? ""} মুছে ফেলা হবে; পরে "Deleted salary structures" থেকে ফিরিয়ে আনা যাবে। জমা, অনুমোদিত বা লক হওয়া পেরোলে ব্যবহার হলে বা কোনো অ্যাসাইনমেন্ট থাকলে মোছা যাবে না।`}
        confirmLabel="Delete"
        destructive
        working={deleting}
        onOpenChange={(next) => (next ? null : setDeleteTarget(null))}
        onConfirm={remove}
      />
      <HrConfirmDialog
        open={Boolean(pending)}
        title={pending?.mode === "restore" ? "Restore salary structure?" : "Delete salary structure permanently?"}
        description={
          pending?.mode === "restore"
            ? `${pending.row.code} v${pending.row.version} আবার তালিকায় ফিরবে।`
            : `${pending?.row.code ?? ""} v${pending?.row.version ?? ""} তার উপাদানসহ চিরতরে মুছে যাবে, আর ফিরিয়ে আনা যাবে না।`
        }
        confirmLabel={pending?.mode === "restore" ? "Restore" : "Delete permanently"}
        destructive={pending?.mode === "permanent"}
        working={pendingWorking}
        onOpenChange={(next) => (next ? null : setPending(null))}
        onConfirm={confirmPending}
      />
    </HrWorkspaceLayout>
  )
}
