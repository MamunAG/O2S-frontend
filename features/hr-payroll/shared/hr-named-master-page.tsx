"use client"

import { useState } from "react"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { APP_RECORD_VIEW_DESCRIPTION } from "@/components/app-record-view-actions"
import { HrConfirmDialog } from "./hr-confirm-dialog"
import { HrFormDialog, type HrFormValue } from "./hr-form-dialog"
import { StatusBadge } from "./hr-master-data-page"
import { HrPageHeader } from "./hr-page-header"
import { HrRecentlyDeleted } from "./hr-recently-deleted"
import { HrRecordsSection, type HrDisplayColumn } from "./hr-records-section"
import { HrRowActions } from "./hr-row-actions"
import { HrWorkspaceLayout } from "./hr-workspace-layout"
import { useHrCrud } from "./use-hr-crud"

// A name + description + active master with its own O2S slice (Department `/hr/department`, Designation
// `/hr/designation`): `<Thing>Params` = `<nameKey>` + isActive, soft deleted (`SoftDeleteRoutes`), no upload routes.

export type HrNamedRecord = {
  id: string
  description?: string | null
  isActive?: boolean
  deletedDate?: string | null
} & Record<string, unknown>

type Values = { name: string; description: string; isActive: boolean }
const EMPTY_VALUES: Values = { name: "", description: "", isActive: true }

export function HrNamedMasterPage({
  apiUrl,
  eyebrow = "HR & Payroll · Core",
  resource,
  nameKey,
  label,
  plural,
  title,
  description,
  formDescription,
  deletedNote,
}: {
  apiUrl: string
  eyebrow?: string
  /** "/api/v1/hr/department". */
  resource: string
  /** The DTO's name property: "departmentName". */
  nameKey: string
  /** Lower case: "department". */
  label: string
  plural: string
  title: string
  /** One Bangla sentence (R13, R34). */
  description: string
  /** Bangla, the entry dialog's description. */
  formDescription: string
  /** Bangla: what deleting a record keeps or blocks. */
  deletedNote: string
}) {
  const [filters, setFilters] = useState<Record<string, string>>({ [nameKey]: "", isActive: "" })
  const crud = useHrCrud<HrNamedRecord, Values>({
    apiUrl,
    resource,
    label,
    filters,
    emptyValues: EMPTY_VALUES,
    valuesFrom: (record) => ({ name: String(record[nameKey] ?? ""), description: record.description ?? "", isActive: record.isActive !== false }),
    payload: (values) => {
      if (!values.name.trim()) return `${capital(label)} name is required.`
      return { [nameKey]: values.name.trim(), description: values.description.trim() || null, isActive: values.isActive }
    },
  })
  const { active, deleted, editor, removal, pending, recentlyDeleted } = crud
  const nameOf = (record: HrNamedRecord | null | undefined) => String(record?.[nameKey] ?? "")
  const changeFilters = (next: Record<string, string>) => {
    setFilters(next)
    crud.setPage(1)
  }

  const baseColumns: HrDisplayColumn<HrNamedRecord>[] = [
    { id: "name", header: capital(label), render: (row) => <span className="truncate text-xs font-medium">{nameOf(row)}</span> },
    { id: "description", header: "Description", render: (row) => <span className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">{row.description || "-"}</span> },
  ]
  const activeColumns: HrDisplayColumn<HrNamedRecord>[] = [
    ...baseColumns,
    { id: "status", header: "Status", render: (row) => <StatusBadge active={row.isActive !== false} /> },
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
  const deletedColumns: HrDisplayColumn<HrNamedRecord>[] = [
    ...baseColumns,
    { id: "deletedAt", header: "Deleted At", render: (row) => <span className="text-xs">{formatAuditDateTime(row.deletedDate)}</span> },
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
        onRefresh={crud.triggerRefresh}
        onCreate={editor.openCreate}
        createLabel={`New ${label}`}
      />
      {recentlyDeleted ? (
        <HrRecentlyDeleted
          title={`Recently deleted ${label}`}
          label={nameOf(recentlyDeleted)}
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
        searchLabel={`${capital(label)} name`}
        searchPlaceholder={`Search ${label} name`}
        search={filters[nameKey] ?? ""}
        onSearchChange={(value) => changeFilters({ ...filters, [nameKey]: value })}
        filterFields={[
          {
            id: `${label}-status`,
            label: "Status",
            kind: "select",
            value: filters.isActive ?? "",
            placeholder: "All",
            options: [
              { value: "", label: "All" },
              { value: "true", label: "Active" },
              { value: "false", label: "Inactive" },
            ],
            onValueChange: (isActive) => changeFilters({ ...filters, isActive }),
          },
        ]}
        onReset={() => changeFilters({ [nameKey]: "", isActive: "" })}
        page={crud.page}
        totalPages={active.meta?.totalPages ?? 1}
        pageSize={crud.limit}
        onPageChange={crud.setPage}
        onPageSizeChange={(next) => {
          crud.setLimit(next)
          crud.setPage(1)
        }}
        emptyMessage={`No ${plural} match the current filters.`}
      />
      <HrRecordsSection
        kind="secondary"
        title={`Deleted ${plural}`}
        count={deleted.meta?.total}
        data={deleted.items}
        loading={crud.loading}
        columns={deletedColumns}
        getRowId={(row) => row.id}
        page={crud.deletedPage}
        totalPages={deleted.meta?.totalPages ?? 1}
        onPageChange={crud.setDeletedPage}
        emptyMessage={`No deleted ${plural}.`}
      />
      <HrFormDialog
        open={editor.open}
        title={editor.mode === "create" ? `New ${label}` : editor.mode === "edit" ? `Edit ${label}` : String(editor.values.name || capital(label))}
        description={editor.mode === "view" ? APP_RECORD_VIEW_DESCRIPTION : formDescription}
        values={editor.values}
        submitting={editor.submitting || editor.loading}
        error={editor.error}
        submitLabel={editor.mode === "create" ? "Save" : "Save changes"}
        onOpenChange={editor.setOpen}
        onChange={(name: string, value: HrFormValue) => editor.update(name as keyof Values, value as never)}
        onSubmit={editor.submit}
        view={editor.mode === "view" ? { onAddNew: editor.openCreate, onEdit: editor.startEdit } : undefined}
        fields={[
          { name: "name", label: `${capital(label)} name`, required: true, placeholder: `Enter ${label} name` },
          { name: "isActive", label: "Active", kind: "switch", description: `বন্ধ থাকলে নতুন কর্মীকে এই ${label} দেওয়া যায় না।` },
          { name: "description", label: "Description", kind: "textarea", className: "sm:col-span-2", placeholder: "Optional notes" },
        ]}
      />
      <HrConfirmDialog
        open={Boolean(removal.target)}
        title={`Delete ${label}?`}
        description={`${nameOf(removal.target)} মুছে ফেলা হবে। পরে "Deleted ${plural}" থেকে ফিরিয়ে আনা যাবে। ${deletedNote}`}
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
            ? `${nameOf(pending.value?.record)} আবার সক্রিয় তালিকায় ফিরবে।`
            : `${nameOf(pending.value?.record)} চিরতরে মুছে যাবে, আর ফিরিয়ে আনা যাবে না।`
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

function capital(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}
