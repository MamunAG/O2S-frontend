"use client"

import { useState, type ReactNode } from "react"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { Badge } from "@/components/ui/badge"
import { readSelectedCompanyId } from "@/lib/company-selection"
import type { MasterDataFormValues, MasterDataRecord } from "../master-data/master-data.types"
import { HrConfirmDialog } from "./hr-confirm-dialog"
import { HrPageHeader } from "./hr-page-header"
import { HrRecentlyDeleted } from "./hr-recently-deleted"
import { HrRecordsSection, type HrDisplayColumn } from "./hr-records-section"
import { HrRowActions } from "./hr-row-actions"
import { setupCompanyColumn } from "./hr-setup-company"
import { HrSetupFileMenu } from "./hr-setup-file-menu"
import { HrWorkspaceLayout } from "./hr-workspace-layout"
import { useHrCrud } from "./use-hr-crud"

// HR master data: the core masters (employment types, grades, pay groups, work locations, holiday calendars,
// separation reasons) and the leave setup (leave types, policies, policy assignments, approval workflows, workflow
// assignments) are one API (`/hr/<kind>`, `HrMasterDataParams` = name / code / isActive) and one shape (code, name,
// nameBn, isActive, settings). This page holds what they share (R1–R34); each screen brings its columns and its form.

export type HrMasterDataFormProps = {
  open: boolean
  /** "view": the saved record read only, with Add New and Edit (R32). */
  mode: "create" | "edit" | "view"
  values: MasterDataFormValues
  loading: boolean
  submitting: boolean
  error: string
  onOpenChange: (open: boolean) => void
  onValuesChange: (values: MasterDataFormValues) => void
  onSubmit: () => void
  /** The view's Add New and Edit (R32). */
  onAddNew: () => void
  onEdit: () => void
}

type Filters = { name: string; code: string; isActive: string }
const EMPTY_FILTERS: Filters = { name: "", code: "", isActive: "" }

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function settingText(value: unknown) {
  return value == null ? "" : String(value)
}

/** The record's own isActive and, where the kind has it, settings.active. */
export function isRecordActive(record: MasterDataRecord) {
  return record.isActive && record.settings.active !== false
}

export function StatusBadge({ active, label }: { active: boolean; label?: string }) {
  return (
    <Badge variant={active ? "secondary" : "outline"} className="rounded-full text-[11px]">
      {label ?? (active ? "Active" : "Inactive")}
    </Badge>
  )
}

export function identityColumn(header: string): HrDisplayColumn<MasterDataRecord> {
  return {
    id: "identity",
    header,
    render: (row) => (
      <div className="min-w-0">
        <p className="truncate text-xs font-medium">{row.name}</p>
        <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">{row.code}</p>
      </div>
    ),
  }
}

export function HrMasterDataPage({
  apiUrl,
  eyebrow = "HR & Payroll · Leave",
  apiPath,
  label,
  plural,
  title,
  description,
  createLabel,
  emptyValues,
  columns,
  nameLabel = "Name",
  deletedNote,
  validate,
  companyOwned = false,
  hasFile = false,
  renderForm,
}: {
  apiUrl: string
  eyebrow?: string
  /** The code-crafter master-data path: "leave-types". */
  apiPath: string
  /** Lower case: "leave type". */
  label: string
  /** Lower case: "leave types". */
  plural: string
  title: string
  /** One Bangla sentence (R13, R34). */
  description: string
  createLabel: string
  emptyValues: MasterDataFormValues
  /** The record's own columns (no audit, no actions). */
  columns: HrDisplayColumn<MasterDataRecord>[]
  nameLabel?: string
  /** Bangla: what deleting it keeps or blocks. */
  deletedNote: string
  /** Extra checks on top of code + name; a sentence when something is missing. */
  validate?: (values: MasterDataFormValues) => string | null
  /** A company may have its own records beside the shared ones: the form's Company field and the list column. */
  companyOwned?: boolean
  /** The Excel template / upload / export dropdown (the core masters; the API has no file for the leave setup). */
  hasFile?: boolean
  renderForm: (props: HrMasterDataFormProps) => ReactNode
}) {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const crud = useHrCrud<MasterDataRecord, MasterDataFormValues>({
    apiUrl,
    resource: `/api/v1/hr/master-data/${apiPath}`,
    label,
    filters,
    // a new record is this company's own unless "All companies" is chosen
    emptyValues: companyOwned ? { ...emptyValues, companyId: readSelectedCompanyId() } : emptyValues,
    valuesFrom: (record) => ({
      companyId: record.companyId ?? "",
      code: record.code,
      name: record.name,
      nameBn: record.nameBn ?? "",
      isActive: record.isActive,
      sortOrder: record.sortOrder ?? 0,
      rowVersion: record.rowVersion,
      settings: { ...clone(emptyValues.settings), ...clone(record.settings ?? {}) },
    }),
    payload: (values) => {
      if (!values.code.trim() || !values.name.trim()) return "Code and name are required."
      const problem = validate?.(values)
      if (problem) return problem
      return {
        ...(companyOwned ? { companyId: values.companyId || null } : {}),
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        nameBn: values.nameBn.trim() || null,
        isActive: values.isActive,
        sortOrder: values.sortOrder ?? 0,
        settings: values.settings,
        rowVersion: values.rowVersion,
      }
    },
  })
  const { active, deleted, editor, removal, pending, recentlyDeleted } = crud
  const changeFilters = (next: Filters) => {
    setFilters(next)
    crud.setPage(1)
  }

  const activeColumns: HrDisplayColumn<MasterDataRecord>[] = [
    ...columns,
    {
      id: "actions",
      header: "Actions",
      render: (row) => (
        <HrRowActions
          actions={[
            { label: `Edit ${label}`, onSelect: () => editor.openEdit(row.id) },
            { label: "Delete", onSelect: () => removal.ask(row), destructive: true, separated: true },
          ]}
        />
      ),
    },
  ]
  const deletedColumns: HrDisplayColumn<MasterDataRecord & { deletedDate?: string | null }>[] = [
    identityColumn(nameLabel),
    ...(companyOwned ? [setupCompanyColumn<MasterDataRecord>()] : []),
    { id: "deletedAt", header: "Deleted At", render: (row) => <span className="text-xs">{formatAuditDateTime(row.deletedDate ?? row.deletedAt)}</span> },
    {
      id: "actions",
      header: "Actions",
      render: (row) => (
        <HrRowActions
          actions={[
            { label: `Restore ${label}`, onSelect: () => pending.ask({ mode: "restore", record: row }) },
            { label: "Delete permanently", onSelect: () => pending.ask({ mode: "permanent", record: row }), destructive: true, separated: true },
          ]}
        />
      ),
    },
  ]

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        badges={[
          { label: `${active.meta?.total ?? active.items.length} total`, variant: "secondary" },
          { label: `${deleted.meta?.total ?? deleted.items.length} deleted` },
          ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
        ]}
        leadingActions={
          hasFile ? (
            <HrSetupFileMenu
              apiUrl={apiUrl}
              resource={`/api/v1/hr/master-data/${apiPath}`}
              plural={plural}
              filters={filters}
              companyOwned={companyOwned}
              onSaved={crud.triggerRefresh}
            />
          ) : undefined
        }
        onRefresh={crud.triggerRefresh}
        onCreate={editor.openCreate}
        createLabel={createLabel}
      />
      {recentlyDeleted ? (
        <HrRecentlyDeleted
          title={`Recently deleted ${label}`}
          label={`${recentlyDeleted.name} (${recentlyDeleted.code})`}
          onRestore={() => pending.ask({ mode: "restore", record: recentlyDeleted })}
          onDeletePermanently={() => pending.ask({ mode: "permanent", record: recentlyDeleted })}
        />
      ) : null}
      <HrRecordsSection
        kind="active"
        data={active.items}
        loading={crud.loading}
        columns={activeColumns}
        getRowId={(row) => row.id}
        search={filters.name}
        searchLabel={nameLabel}
        searchPlaceholder={`Search ${nameLabel.toLowerCase()}`}
        onSearchChange={(name) => changeFilters({ ...filters, name })}
        filterFields={[
          {
            id: `${apiPath}-code`,
            label: "Code",
            kind: "text",
            value: filters.code,
            placeholder: "Search code",
            onValueChange: (code: string) => changeFilters({ ...filters, code }),
          },
          {
            id: `${apiPath}-status`,
            label: "Status",
            kind: "select",
            value: filters.isActive,
            placeholder: "All",
            options: [
              { value: "", label: "All" },
              { value: "true", label: "Active" },
              { value: "false", label: "Inactive" },
            ],
            onValueChange: (isActive: string) => changeFilters({ ...filters, isActive }),
          },
        ]}
        onReset={() => changeFilters(EMPTY_FILTERS)}
        page={crud.page}
        totalPages={active.meta?.totalPages ?? 1}
        pageSize={crud.limit}
        onPageChange={crud.setPage}
        onPageSizeChange={(next) => {
          crud.setLimit(next)
          crud.setPage(1)
        }}
        emptyMessage={`No ${plural} match the filters.`}
      />
      <HrRecordsSection
        kind="secondary"
        title={`Deleted ${plural}`}
        description={deletedNote}
        count={deleted.meta?.total ?? deleted.items.length}
        data={deleted.items}
        loading={crud.loading}
        columns={deletedColumns}
        getRowId={(row) => row.id}
        page={crud.deletedPage}
        totalPages={deleted.meta?.totalPages ?? 1}
        onPageChange={crud.setDeletedPage}
        emptyMessage={`No deleted ${plural}.`}
      />
      {renderForm({
        open: editor.open,
        mode: editor.mode,
        values: editor.values,
        loading: editor.loading,
        submitting: editor.submitting,
        error: editor.error,
        onOpenChange: editor.setOpen,
        onValuesChange: editor.replace,
        onSubmit: editor.submit,
        onAddNew: editor.openCreate,
        onEdit: editor.startEdit,
      })}
      <HrConfirmDialog
        open={Boolean(removal.target)}
        title={`Delete ${label}?`}
        description={`${removal.target?.name ?? ""} মুছে ফেলা হবে; পরে "Deleted ${plural}" থেকে ফিরিয়ে আনা যাবে। ${deletedNote}`}
        confirmLabel="Delete"
        destructive
        working={removal.working}
        onOpenChange={(open) => (open ? null : removal.ask(null))}
        onConfirm={removal.confirm}
      />
      <HrConfirmDialog
        open={Boolean(pending.value)}
        title={pending.value?.mode === "restore" ? `Restore ${label}?` : `Delete ${label} permanently?`}
        description={
          pending.value?.mode === "restore"
            ? `${pending.value?.record.name ?? ""} আবার সক্রিয় তালিকায় ফিরবে।`
            : `${pending.value?.record.name ?? ""} চিরতরে মুছে যাবে, আর ফিরিয়ে আনা যাবে না। অন্য কোথাও ব্যবহার হলে মোছা যাবে না।`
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
