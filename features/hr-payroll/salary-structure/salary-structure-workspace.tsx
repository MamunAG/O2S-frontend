"use client"

import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"

import type { AppComboboxLoadParams } from "@/components/app-combobox"

import { ActiveSalaryStructureSection } from "./component/active-salary-structure-section"
import { SalaryStructureDialog } from "./component/salary-structure-dialog"
import {
  emptyStructureValues,
  newVersionValues,
  structurePayload,
  type StructureFormValues,
  type StructureRow,
} from "./salary-structure.types"
import { hrRequest } from "../shared/hr-api"
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import { loadSalaryComponentOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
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
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return term ? structures.filter((item) => `${item.code} ${item.name}`.toLowerCase().includes(term)) : structures
  }, [search, structures])
  const activeCount = useMemo(() => structures.filter((item) => item.isActive).length, [structures])

  // --- structure dialog: create (or a new version), then (R32) the saved structure; View opens one the same way ---
  const [structureOpen, setStructureOpen] = useState(false)
  const [structureValues, setStructureValues] = useState<StructureFormValues>(emptyStructureValues)
  const [viewed, setViewed] = useState<StructureRow | null>(null)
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
    setStructureValues(emptyStructureValues())
    setViewed(null)
    setStructureError("")
    setStructureOpen(true)
  }

  async function openView(row: StructureRow) {
    setViewed(row)
    setStructureError("")
    setStructureOpen(true)
    const full = await loadStructure(row.id)
    if (full) setViewed(full)
  }

  async function openNewVersion(row: StructureRow) {
    const full = await loadStructure(row.id)
    if (!full) return
    setStructureValues(newVersionValues(full))
    setViewed(null)
    setStructureError("")
    setStructureOpen(true)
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
      const saved = await hrRequest<StructureRow>(context(), BASE, { method: "POST", body: JSON.stringify(body) })
      toast.success(`Salary structure ${saved.code} v${saved.version} saved. Activate it to use it in payroll.`)
      triggerRefresh()
      setViewed(saved)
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

  // --- delete: a version no payroll used and no assignment refers to (the API answers 409 otherwise) ---
  const [deleteTarget, setDeleteTarget] = useState<StructureRow | null>(null)
  const [deleting, setDeleting] = useState(false)
  async function remove() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await hrRequest(context(), `${BASE}/${deleteTarget.id}`, { method: "DELETE" })
      toast.success(`Salary structure ${deleteTarget.code} v${deleteTarget.version} deleted.`)
      setDeleteTarget(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, "Unable to delete the salary structure.")
    } finally {
      setDeleting(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / limit))
  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="Salary Structure"
        description="ভার্সনসহ বেতন কাঠামো আর ফর্মুলা তৈরি করুন; কর্মীদের বেতন দিন Salary Assignment পেজে।"
        badges={[
          { label: `${structures.length} structures`, variant: "secondary" },
          { label: `${activeCount} active` },
        ]}
        onRefresh={triggerRefresh}
        onCreate={openNewStructure}
        createLabel="New structure"
      />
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
        onNewVersion={(row) => void openNewVersion(row)}
        onActivate={setActivationTarget}
        onDelete={setDeleteTarget}
      />
      <SalaryStructureDialog
        open={structureOpen}
        values={structureValues}
        structure={viewed}
        loading={structureLoading}
        submitting={structureSubmitting}
        error={structureError}
        onOpenChange={setStructureOpen}
        onValuesChange={setStructureValues}
        onSubmit={submitStructure}
        loadComponents={loadComponents}
      />
      <HrConfirmDialog
        open={Boolean(activationTarget)}
        title="Activate salary structure?"
        description={`${activationTarget?.code ?? ""} v${activationTarget?.version ?? ""} লক হবে আর পেরোলে ব্যবহার করা যাবে। এরপর এই ভার্সন বদলানো যাবে না।`}
        confirmLabel="Activate"
        working={activating}
        onOpenChange={(next) => (next ? null : setActivationTarget(null))}
        onConfirm={activate}
      />
      <HrConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete salary structure?"
        description={`${deleteTarget?.code ?? ""} v${deleteTarget?.version ?? ""} তার উপাদানসহ স্থায়ীভাবে মুছে যাবে। কোনো পে-রোলে ব্যবহার হলে বা কোনো অ্যাসাইনমেন্ট থাকলে মোছা যাবে না।`}
        confirmLabel="Delete"
        destructive
        working={deleting}
        onOpenChange={(next) => (next ? null : setDeleteTarget(null))}
        onConfirm={remove}
      />
    </HrWorkspaceLayout>
  )
}
