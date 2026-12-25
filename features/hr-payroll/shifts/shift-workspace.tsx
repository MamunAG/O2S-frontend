"use client"

import { useState } from "react"

import { ActiveShiftsSection } from "./component/active-shifts-section"
import { DeletedShiftsSection } from "./component/deleted-shifts-section"
import { ShiftFormDialog } from "./component/shift-form-dialog"
import {
  EMPTY_SHIFT_FILTERS,
  EMPTY_SHIFT_VALUES,
  shiftPayload,
  shiftValuesFrom,
  type ShiftFilters,
} from "./shift.types"
import type { ShiftRecord } from "../operations/operations.types"
import { readSelectedCompanyId } from "@/lib/company-selection"
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import { HrPageHeader } from "../shared/hr-page-header"
import { HrRecentlyDeleted } from "../shared/hr-recently-deleted"
import { setupCompanyOptions, useSetupCompany } from "../shared/hr-setup-company"
import { HrSetupFileMenu } from "../shared/hr-setup-file-menu"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrCrud } from "../shared/use-hr-crud"
import { useHrWorkspace } from "../shared/use-hr-workspace"

export function ShiftWorkspace({ apiUrl }: { apiUrl: string }) {
  const [filters, setFilters] = useState<ShiftFilters>(EMPTY_SHIFT_FILTERS)
  const company = useSetupCompany(useHrWorkspace(apiUrl).organizationId)
  const crud = useHrCrud<ShiftRecord, typeof EMPTY_SHIFT_VALUES>({
    apiUrl,
    resource: "/api/v1/hr/shifts",
    label: "shift",
    filters,
    // a new shift is this company's own unless "All companies" is chosen
    emptyValues: { ...EMPTY_SHIFT_VALUES, companyId: readSelectedCompanyId() },
    valuesFrom: shiftValuesFrom,
    payload: shiftPayload,
  })
  const { active, deleted, editor, removal, pending, recentlyDeleted } = crud

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="Shift Setup"
        description="কর্মীদের কাজের সময়সূচি, ছাড়ের সময়, বিরতি আর ওভারটাইমের সীমা ঠিক করুন।"
        badges={[
          { label: `${active.meta?.total ?? active.items.length} total`, variant: "secondary" },
          { label: `${deleted.meta?.total ?? deleted.items.length} deleted` },
          ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
        ]}
        leadingActions={
          <HrSetupFileMenu apiUrl={apiUrl} resource="/api/v1/hr/shifts" plural="shifts" filters={filters} companyOwned onSaved={crud.triggerRefresh} />
        }
        onRefresh={crud.triggerRefresh}
        onCreate={editor.openCreate}
        createLabel="New shift"
      />
      {recentlyDeleted ? (
        <HrRecentlyDeleted
          title="Recently deleted shift"
          label={`${recentlyDeleted.name} (${recentlyDeleted.code})`}
          onRestore={() => pending.ask({ mode: "restore", record: recentlyDeleted })}
          onDeletePermanently={() => pending.ask({ mode: "permanent", record: recentlyDeleted })}
        />
      ) : null}
      <ActiveShiftsSection
        data={active.items}
        meta={active.meta}
        loading={crud.loading}
        page={crud.page}
        limit={crud.limit}
        filters={filters}
        onFilterChange={(next) => {
          setFilters(next)
          crud.setPage(1)
        }}
        onPageChange={crud.setPage}
        onLimitChange={(next) => {
          crud.setLimit(next)
          crud.setPage(1)
        }}
        onEdit={(record) => editor.openEdit(record.id)}
        onDelete={removal.ask}
      />
      <DeletedShiftsSection
        data={deleted.items}
        meta={deleted.meta}
        loading={crud.loading}
        page={crud.deletedPage}
        onPageChange={crud.setDeletedPage}
        onRestore={(record) => pending.ask({ mode: "restore", record })}
        onDeletePermanently={(record) => pending.ask({ mode: "permanent", record })}
      />
      <ShiftFormDialog
        open={editor.open}
        mode={editor.mode}
        values={editor.values}
        companyOptions={setupCompanyOptions(company, editor.values.companyId)}
        loading={editor.loading}
        submitting={editor.submitting}
        error={editor.error}
        onOpenChange={editor.setOpen}
        onChange={editor.update}
        onSubmit={editor.submit}
        onAddNew={editor.openCreate}
        onEdit={editor.startEdit}
      />
      <HrConfirmDialog
        open={Boolean(removal.target)}
        title="Delete shift?"
        description={`${removal.target?.name ?? ""} মুছে ফেলা হবে। পরে "Deleted shifts" থেকে ফিরিয়ে আনা যাবে। কোনো রোস্টারে ব্যবহার হলে মোছা যাবে না।`}
        confirmLabel="Delete"
        destructive
        working={removal.working}
        onOpenChange={(open) => (open ? null : removal.ask(null))}
        onConfirm={removal.confirm}
      />
      <HrConfirmDialog
        open={Boolean(pending.value)}
        title={pending.value?.mode === "restore" ? "Restore shift?" : "Delete shift permanently?"}
        description={
          pending.value?.mode === "restore"
            ? `${pending.value?.record.name ?? ""} আবার সক্রিয় তালিকায় ফিরবে।`
            : `${pending.value?.record.name ?? ""} চিরতরে মুছে যাবে, আর ফিরিয়ে আনা যাবে না।`
        }
        confirmLabel={pending.value?.mode === "restore" ? "Restore" : "Delete permanently"}
        destructive={pending.value?.mode === "permanent"}
        working={pending.working}
        onOpenChange={(open) => (open ? null : pending.ask(null))}
        onConfirm={pending.confirm}
      />
    </HrWorkspaceLayout>
  )
}
