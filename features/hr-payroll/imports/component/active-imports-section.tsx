"use client"

import { Badge } from "@/components/ui/badge"
import { formatAuditDateTime } from "@/components/app-audit-columns"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import { importStatusVariant, importTypeLabel, type ImportJobRow } from "../import.types"

export function importColumns(): HrDisplayColumn<ImportJobRow>[] {
  return [
    {
      id: "file",
      header: "File",
      render: (item) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-medium" title={item.fileName}>{item.fileName || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{importTypeLabel(item.importType)}</p>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      render: (item) => <Badge variant={importStatusVariant(item.status)} className="rounded-full text-[11px]">{item.status}</Badge>,
    },
    { id: "rows", header: "Rows", render: (item) => <span className="text-xs tabular-nums">{item.processedRows}/{item.totalRows} · {item.progress}%</span> },
    {
      id: "result",
      header: "Result",
      render: (item) => (
        <span className="text-xs tabular-nums">
          {item.inserted} added · {item.updated} updated · <span className={item.failed ? "text-destructive" : undefined}>{item.failed} failed</span>
        </span>
      ),
    },
    { id: "completed", header: "Completed", render: (item) => <span className="text-xs">{formatAuditDateTime(item.completedDate)}</span> },
  ]
}

/** The organization's import jobs that did not fail, newest first. The jobs API takes no filters (R3), so the list has none. */
export function ActiveImportsSection({
  data,
  loading,
  page,
  totalPages,
  limit,
  onPageChange,
  onLimitChange,
  onView,
}: {
  data: ImportJobRow[]
  loading: boolean
  page: number
  totalPages: number
  limit: number
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onView: (row: ImportJobRow) => void
}) {
  const columns: HrDisplayColumn<ImportJobRow>[] = [
    ...importColumns(),
    { id: "actions", header: "Actions", render: (item) => <HrRowActions actions={[{ label: "View job", onSelect: () => onView(item) }]} /> },
  ]
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(item) => item.id}
      page={page}
      totalPages={totalPages}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage="No import jobs yet. Use New import to upload a file."
    />
  )
}
