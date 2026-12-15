"use client"

import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import type { ImportJobRow } from "../import.types"
import { importColumns } from "./active-imports-section"

/** Failed jobs: kept for troubleshooting, the API never deletes an import job. */
export function FailedImportsSection({
  data,
  count,
  loading,
  page,
  totalPages,
  onPageChange,
  onView,
}: {
  data: ImportJobRow[]
  count: number
  loading: boolean
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  onView: (row: ImportJobRow) => void
}) {
  const columns: HrDisplayColumn<ImportJobRow>[] = [
    ...importColumns().filter((column) => column.id !== "completed"),
    { id: "error", header: "Error", render: (item) => <span className="text-xs break-words text-destructive">{item.error || "Unknown import error"}</span> },
    { id: "actions", header: "Actions", render: (item) => <HrRowActions actions={[{ label: "View job", onSelect: () => onView(item) }]} /> },
  ]
  return (
    <HrRecordsSection
      kind="secondary"
      title="Failed imports"
      description="ব্যর্থ ইমপোর্ট সমস্যা খোঁজার জন্য রাখা থাকে; ইমপোর্ট জব কখনো মোছা হয় না।"
      countLabel="failed"
      count={count}
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(item) => item.id}
      page={page}
      totalPages={totalPages}
      onPageChange={onPageChange}
      emptyMessage="No import job has failed."
    />
  )
}
