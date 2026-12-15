"use client"

import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import type { LoanRow } from "../loan.types"
import { loanColumns } from "./active-loans-section"

/** Settled and cancelled loans: kept for audit, the API never deletes a loan. */
export function ClosedLoansSection({
  data,
  loading,
  page,
  totalPages,
  onPageChange,
  onView,
}: {
  data: LoanRow[]
  loading: boolean
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  onView: (row: LoanRow) => void
}) {
  const columns: HrDisplayColumn<LoanRow>[] = [
    ...loanColumns(),
    { id: "actions", header: "Actions", render: (item) => <HrRowActions actions={[{ label: "View loan", onSelect: () => onView(item) }]} /> },
  ]
  return (
    <HrRecordsSection
      kind="secondary"
      title="Closed loans"
      description="শোধ হওয়া ও বাতিল ঋণ হিসাবের জন্য রাখা থাকে; ঋণ কখনো মোছা হয় না।"
      countLabel="closed"
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(item) => item.id}
      page={page}
      totalPages={totalPages}
      onPageChange={onPageChange}
      emptyMessage="No settled or cancelled loans."
    />
  )
}
