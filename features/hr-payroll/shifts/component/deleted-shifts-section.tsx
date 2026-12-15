"use client"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import type { HrPaginationMeta } from "../../shared/hr.types"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import type { ShiftRecord } from "../../operations/operations.types"
import { shiftColumns } from "./active-shifts-section"

export function DeletedShiftsSection({
  data,
  meta,
  loading,
  page,
  onPageChange,
  onRestore,
  onDeletePermanently,
}: {
  data: ShiftRecord[]
  meta: HrPaginationMeta | null
  loading: boolean
  page: number
  onPageChange: (page: number) => void
  onRestore: (record: ShiftRecord) => void
  onDeletePermanently: (record: ShiftRecord) => void
}) {
  const columns: HrDisplayColumn<ShiftRecord & { deletedDate?: string | null }>[] = [
    ...shiftColumns(),
    {
      id: "deletedAt",
      header: "Deleted At",
      render: (item) => <span className="text-xs">{formatAuditDateTime(item.deletedDate)}</span>,
    },
    {
      id: "actions",
      header: "Actions",
      render: (item) => (
        <HrRowActions
          actions={[
            { label: "Restore shift", onSelect: () => onRestore(item) },
            { label: "Delete permanently", onSelect: () => onDeletePermanently(item), destructive: true, separated: true },
          ]}
        />
      ),
    },
  ]
  return (
    <HrRecordsSection
      kind="secondary"
      title="Deleted shifts"
      count={meta?.total}
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(item) => item.id}
      page={page}
      totalPages={meta?.totalPages ?? 1}
      onPageChange={onPageChange}
      emptyMessage="No deleted shifts."
    />
  )
}
