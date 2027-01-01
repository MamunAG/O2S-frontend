import { Badge } from "@/components/ui/badge"

import type { PageAccessRequestRecord, PageAccessRequestStatus } from "./page-access-requests.api"

export const PAGE_ACCESS_STATUS_LABELS: Record<PageAccessRequestStatus, string> = { PENDING: "Waiting", APPROVED: "Approved", REJECTED: "Rejected" }

const STATUS_CLASSES: Record<PageAccessRequestStatus, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
  APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  REJECTED: "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200",
}

export function PageAccessStatusBadge({ status }: { status: PageAccessRequestStatus }) {
  return <Badge variant="outline" className={`px-1.5 text-[10px] ${STATUS_CLASSES[status] ?? ""}`}>{PAGE_ACCESS_STATUS_LABELS[status] ?? status}</Badge>
}

export const requesterLabel = (row: PageAccessRequestRecord) => row.fullName || row.userName || "-"
