"use client"

import { useMemo } from "react"

import { Badge } from "@/components/ui/badge"

import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import type { AttendancePullIntegration, AttendancePullRunResult } from "../attendance-pull.service"
import { time } from "../attendance.types"

const MAX_REASONS = 20

const schedule = (record: AttendancePullIntegration) =>
  record.isActive && record.scheduleIntervalMinutes ? `Every ${record.scheduleIntervalMinutes} min` : "Manual only"

/** What the last run (scheduled or by hand) did; the refused ones' reasons show on hover. */
function LastResult({ result }: { result: AttendancePullRunResult }) {
  const reasons = result.missingEmployees ?? []
  return (
    <>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        {result.fetched ?? 0} fetched · {result.inserted ?? 0} new · {result.duplicates ?? 0} already there
      </p>
      {result.rejected ? (
        <div className="text-[11px] text-destructive" title={reasons.slice(0, MAX_REASONS).join("\n")}>
          <p>
            {result.rejected} refused{result.waiting ? ` · ${result.waiting} will be tried again` : ""}
          </p>
          {reasons.length ? <p className="truncate">{reasons.join(", ")}</p> : null}
        </div>
      ) : null}
    </>
  )
}

/** The vendor APIs O2S polls for punches: the view's main list (R15). The API answers every one, not paged. */
export function AttendancePullIntegrationsSection({
  data,
  loading,
  syncingId,
  onSync,
  onEdit,
  onDelete,
}: {
  data: AttendancePullIntegration[]
  loading: boolean
  syncingId: string
  onSync: (record: AttendancePullIntegration) => void
  onEdit: (record: AttendancePullIntegration) => void
  onDelete: (record: AttendancePullIntegration) => void
}) {
  const columns = useMemo<HrDisplayColumn<AttendancePullIntegration>[]>(
    () => [
      {
        id: "name",
        header: "Integration",
        render: (record) => (
          <div className="text-xs">
            <button type="button" className="font-medium underline-offset-4 hover:underline" onClick={() => onEdit(record)}>
              {record.name}
            </button>
            <p className="text-[11px] break-all text-slate-500 dark:text-slate-400">{record.source}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{record.companyName || "Any company"}</p>
          </div>
        ),
      },
      {
        id: "endpoint",
        header: "Request",
        render: (record) => (
          <div className="min-w-0 text-xs">
            <Badge variant="outline" className="rounded-full text-[11px]">
              {record.method}
            </Badge>
            <p className="mt-0.5 truncate" title={record.endpointUrl}>
              {record.endpointUrl}
            </p>
          </div>
        ),
      },
      {
        id: "schedule",
        header: "Schedule",
        render: (record) => (
          <div className="text-xs">
            <p>{schedule(record)}</p>
            {record.isActive && record.nextRunAt ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Next {time(record.nextRunAt)}</p>
            ) : null}
          </div>
        ),
      },
      {
        id: "status",
        header: "Last sync",
        render: (record) => (
          <div className="min-w-0 space-y-0.5 text-xs">
            <Badge
              variant={record.lastStatus === "FAILED" ? "destructive" : record.lastStatus === "SUCCESS" ? "secondary" : "outline"}
              className="rounded-full text-[11px]"
            >
              {syncingId === record.id ? "Syncing…" : (record.lastStatus ?? "Never")}
            </Badge>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{record.lastRunAt ? time(record.lastRunAt) : "Not run"}</p>
            {record.lastStatus === "SUCCESS" && record.lastResult ? <LastResult result={record.lastResult} /> : null}
            {record.lastError ? (
              <p className="truncate text-[11px] text-destructive" title={record.lastError}>
                {record.lastError}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        render: (record) => (
          <HrRowActions
            actions={[
              { label: syncingId === record.id ? "Syncing…" : "Sync now", onSelect: () => onSync(record) },
              { label: "Edit", onSelect: () => onEdit(record) },
              { label: "Delete", onSelect: () => onDelete(record), destructive: true, separated: true },
            ]}
          />
        ),
      },
    ],
    [onDelete, onEdit, onSync, syncingId],
  )
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(record) => record.id}
      emptyMessage="No vendor APIs yet. Add one to pull punches from a vendor's attendance API on a schedule."
    />
  )
}
