"use client"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import type { HrPaginationMeta } from "../../shared/hr.types"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import type { RosterRow } from "../roster.types"
import { rosterColumns } from "./active-rosters-section"

export function DeletedRostersSection({
  data,
  meta,
  loading,
  page,
  onPageChange,
  onRestore,
  onDeletePermanently,
}: {
  data: RosterRow[]
  meta: HrPaginationMeta | null
  loading: boolean
  page: number
  onPageChange: (page: number) => void
  onRestore: (row: RosterRow) => void
  onDeletePermanently: (row: RosterRow) => void
}) {
  const columns: HrDisplayColumn<RosterRow>[] = [
    ...rosterColumns(),
    { id: "deletedAt", header: "Deleted At", render: (row) => <span className="text-xs">{formatAuditDateTime(row.deletedDate)}</span> },
    {
      id: "actions",
      header: "Actions",
      render: (row) => (
        <HrRowActions
          actions={[
            { label: "Restore roster", onSelect: () => onRestore(row) },
            { label: "Delete permanently", onSelect: () => onDeletePermanently(row), destructive: true, separated: true },
          ]}
        />
      ),
    },
  ]
  return (
    <HrRecordsSection
      kind="secondary"
      title="Deleted roster assignments"
      count={meta?.total}
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(row) => row.id}
      page={page}
      totalPages={meta?.totalPages ?? 1}
      onPageChange={onPageChange}
      emptyMessage="No deleted roster assignments."
    />
  )
}
