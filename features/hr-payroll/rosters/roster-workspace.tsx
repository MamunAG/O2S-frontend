"use client"

import { useCallback, useState } from "react"
import { Users } from "lucide-react"

import { AppActionButton } from "@/components/app-action-button"
import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { ActiveRostersSection } from "./component/active-rosters-section"
import { DeletedRostersSection } from "./component/deleted-rosters-section"
import { RosterBulkDialog } from "./component/roster-bulk-dialog"
import { RosterFormDialog } from "./component/roster-form-dialog"
import {
  EMPTY_ROSTER_FILTER_OPTIONS,
  EMPTY_ROSTER_FILTERS,
  EMPTY_ROSTER_VALUES,
  rosterEmployeeLabel,
  rosterPayload,
  rosterValuesFrom,
  type RosterFilterOptions,
  type RosterFilters,
  type RosterRow,
} from "./roster.types"
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import {
  loadCompanyOptions,
  loadDepartmentOptions,
  loadDesignationOptions,
  loadEmployeeOptions,
  loadShiftOptions,
} from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import { HrRecentlyDeleted } from "../shared/hr-recently-deleted"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrCrud } from "../shared/use-hr-crud"

export function RosterWorkspace({ apiUrl }: { apiUrl: string }) {
  const [filters, setFilters] = useState<RosterFilters>(EMPTY_ROSTER_FILTERS)
  const [filterOptions, setFilterOptions] = useState<RosterFilterOptions>(EMPTY_ROSTER_FILTER_OPTIONS)
  const crud = useHrCrud<RosterRow, typeof EMPTY_ROSTER_VALUES>({
    apiUrl,
    resource: "/api/v1/hr/rosters",
    label: "roster",
    filters,
    emptyValues: EMPTY_ROSTER_VALUES,
    valuesFrom: rosterValuesFrom,
    payload: rosterPayload,
  })
  const [bulkOpen, setBulkOpen] = useState(false)
  const { organizationId, active, deleted, editor, removal, pending, recentlyDeleted } = crud
  const loadEmployees = useCallback(
    (params: AppComboboxLoadParams) => loadEmployeeOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )
  const loadCompanies = useCallback(
    (params: AppComboboxLoadParams) => loadCompanyOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )
  const loadDepartments = useCallback(
    (params: AppComboboxLoadParams) => loadDepartmentOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )
  const loadDesignations = useCallback(
    (params: AppComboboxLoadParams) => loadDesignationOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )
  const loadShifts = useCallback(
    (params: AppComboboxLoadParams) => loadShiftOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="Roster Management"
        description="কর্মীদের নির্দিষ্ট তারিখ থেকে শিফট আর সাপ্তাহিক ছুটি দিন; একই কর্মীর রোস্টারের সময় মিলে যায় না।"
        badges={[
          { label: `${active.meta?.total ?? active.items.length} total`, variant: "secondary" },
          { label: `${deleted.meta?.total ?? deleted.items.length} deleted` },
          ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
        ]}
        onRefresh={crud.triggerRefresh}
        actions={
          <AppActionButton icon={<Users />} disabled={!organizationId} onClick={() => setBulkOpen(true)}>
            Bulk assign
          </AppActionButton>
        }
        onCreate={editor.openCreate}
        createLabel="Assign roster"
      />
      {recentlyDeleted ? (
        <HrRecentlyDeleted
          title="Recently deleted roster"
          label={`${rosterEmployeeLabel(recentlyDeleted)}-এর রোস্টার`}
          onRestore={() => pending.ask({ mode: "restore", record: recentlyDeleted })}
          onDeletePermanently={() => pending.ask({ mode: "permanent", record: recentlyDeleted })}
        />
      ) : null}
      <ActiveRostersSection
        data={active.items}
        meta={active.meta}
        loading={crud.loading}
        page={crud.page}
        limit={crud.limit}
        filters={filters}
        filterOptions={filterOptions}
        loadEmployees={loadEmployees}
        loadCompanies={loadCompanies}
        loadDepartments={loadDepartments}
        loadDesignations={loadDesignations}
        loadShifts={loadShifts}
        onFilterChange={(next, picked) => {
          setFilters(next)
          if (picked) setFilterOptions((current) => ({ ...current, ...picked }))
          crud.setPage(1)
        }}
        onPageChange={crud.setPage}
        onLimitChange={(next) => {
          crud.setLimit(next)
          crud.setPage(1)
        }}
        onEdit={(row) => editor.openEdit(row.id)}
        onDelete={removal.ask}
      />
      <DeletedRostersSection
        data={deleted.items}
        meta={deleted.meta}
        loading={crud.loading}
        page={crud.deletedPage}
        onPageChange={crud.setDeletedPage}
        onRestore={(record) => pending.ask({ mode: "restore", record })}
        onDeletePermanently={(record) => pending.ask({ mode: "permanent", record })}
      />
      <RosterFormDialog
        open={editor.open}
        mode={editor.mode}
        values={editor.values}
        loading={editor.loading}
        submitting={editor.submitting}
        error={editor.error}
        loadEmployees={loadEmployees}
        loadShifts={loadShifts}
        onOpenChange={editor.setOpen}
        onChange={editor.update}
        onSubmit={editor.submit}
        onAddNew={editor.openCreate}
        onEdit={editor.startEdit}
      />
      {bulkOpen ? (
        <RosterBulkDialog
          apiUrl={apiUrl}
          organizationId={organizationId}
          context={crud.context}
          handleError={crud.handleError}
          loadShifts={loadShifts}
          onClose={() => setBulkOpen(false)}
          onSaved={() => {
            setBulkOpen(false)
            crud.triggerRefresh()
          }}
        />
      ) : null}
      <HrConfirmDialog
        open={Boolean(removal.target)}
        title="Delete roster?"
        description={`${removal.target ? rosterEmployeeLabel(removal.target) : ""}-এর এই রোস্টার মুছে ফেলা হবে। পরে "Deleted roster assignments" থেকে ফিরিয়ে আনা যাবে।`}
        confirmLabel="Delete"
        destructive
        working={removal.working}
        onOpenChange={(open) => (open ? null : removal.ask(null))}
        onConfirm={removal.confirm}
      />
      <HrConfirmDialog
        open={Boolean(pending.value)}
        title={pending.value?.mode === "restore" ? "Restore roster?" : "Delete roster permanently?"}
        description={
          pending.value?.mode === "restore"
            ? "রোস্টারটি আবার সক্রিয় তালিকায় ফিরবে (অন্য রোস্টারের সঙ্গে সময় মিলে গেলে ফেরানো যাবে না)।"
            : "রোস্টারটি চিরতরে মুছে যাবে, আর ফিরিয়ে আনা যাবে না।"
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
