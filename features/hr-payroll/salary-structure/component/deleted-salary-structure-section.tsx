"use client"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import type { StructureRow } from "../salary-structure.types"
import { salaryStructureColumns } from "./active-salary-structure-section"

/** The deleted salary structures (R14): Restore or Delete permanently. */
export function DeletedSalaryStructureSection({
  data,
  total,
  loading,
  page,
  totalPages,
  limit,
  onPageChange,
  onLimitChange,
  onRestore,
  onDeletePermanently,
}: {
  data: StructureRow[]
  total: number
  loading: boolean
  page: number
  totalPages: number
  limit: number
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onRestore: (row: StructureRow) => void
  onDeletePermanently: (row: StructureRow) => void
}) {
  const columns: HrDisplayColumn<StructureRow>[] = [
    ...salaryStructureColumns(),
    { id: "deletedAt", header: "Deleted At", render: (item) => <span className="text-xs">{formatAuditDateTime(item.deletedDate)}</span> },
    {
      id: "actions",
      header: "Actions",
      render: (item) => (
        <HrRowActions
          actions={[
            { label: "Restore structure", onSelect: () => onRestore(item) },
            { label: "Delete permanently", onSelect: () => onDeletePermanently(item), destructive: true, separated: true },
          ]}
        />
      ),
    },
  ]
  return (
    <HrRecordsSection
      kind="secondary"
      title="Deleted salary structures"
      count={total}
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(item) => item.id}
      page={page}
      totalPages={totalPages}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage="No deleted salary structures."
    />
  )
}
