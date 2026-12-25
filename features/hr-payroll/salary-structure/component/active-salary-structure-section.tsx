"use client"

import { Badge } from "@/components/ui/badge"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import { setupCompanyColumn } from "../../shared/hr-setup-company"
import { period, type StructureRow } from "../salary-structure.types"

/** The columns the active and the deleted list share. */
export function salaryStructureColumns(): HrDisplayColumn<StructureRow>[] {
  return [
    {
      id: "structure",
      header: "Structure",
      render: (item) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-medium">{item.name}</p>
          <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">{item.code} · v{item.version}</p>
        </div>
      ),
    },
    setupCompanyColumn<StructureRow>(),
    { id: "period", header: "Effective period", render: (item) => <span className="text-xs">{period(item.effectiveFrom, item.effectiveTo)}</span> },
    {
      id: "status",
      header: "Status",
      render: (item) => (
        <Badge variant={item.isActive ? "secondary" : "outline"} className="rounded-full text-[11px]">
          {item.isActive ? "Active" : "Draft"}
        </Badge>
      ),
    },
  ]
}

/** The organization's salary structures, every version, by code then newest version first. */
export function ActiveSalaryStructureSection({
  data,
  loading,
  page,
  totalPages,
  limit,
  search,
  onSearchChange,
  onPageChange,
  onLimitChange,
  onView,
  onEdit,
  onNewVersion,
  onActivate,
  onDelete,
}: {
  data: StructureRow[]
  loading: boolean
  page: number
  totalPages: number
  limit: number
  search: string
  onSearchChange: (value: string) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onView: (row: StructureRow) => void
  onEdit: (row: StructureRow) => void
  onNewVersion: (row: StructureRow) => void
  onActivate: (row: StructureRow) => void
  onDelete: (row: StructureRow) => void
}) {
  const columns: HrDisplayColumn<StructureRow>[] = [
    ...salaryStructureColumns(),
    {
      id: "actions",
      header: "Actions",
      render: (item) => (
        <HrRowActions
          actions={[
            { label: "View structure", onSelect: () => onView(item) },
            { label: "Edit", onSelect: () => onEdit(item) },
            { label: "New version", onSelect: () => onNewVersion(item) },
            !item.isActive && { label: "Activate", onSelect: () => onActivate(item), separated: true },
            { label: "Delete", onSelect: () => onDelete(item), destructive: true, separated: true },
          ]}
        />
      ),
    },
  ]
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(item) => item.id}
      search={search}
      searchLabel="Structure"
      searchPlaceholder="Search code or name"
      onSearchChange={onSearchChange}
      page={page}
      totalPages={totalPages}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage="No salary structures match the search."
    />
  )
}
