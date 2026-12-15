"use client"

import { Badge } from "@/components/ui/badge"
import type { MasterDataRecord } from "../../../master-data/master-data.types"
import type { HrDisplayColumn } from "../../../shared/hr-records-section"
import { StatusBadge } from "../../../shared/hr-master-data-page"
import type { LeaveTypeSettings } from "../leave-type.types"

const settingsOf = (row: MasterDataRecord) => row.settings as Partial<LeaveTypeSettings>

export const leaveTypeColumns: HrDisplayColumn<MasterDataRecord>[] = [
  {
    id: "identity",
    header: "Leave type",
    render: (row) => {
      const settings = settingsOf(row)
      return (
        <div className="flex min-w-0 items-center gap-2">
          <span className="size-3 shrink-0 rounded-full border" style={{ backgroundColor: settings.color || "transparent" }} />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium">{row.name}</p>
            <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">{row.code}</p>
          </div>
        </div>
      )
    },
  },
  {
    id: "classification",
    header: "Classification",
    render: (row) => <Badge variant="outline" className="rounded-full text-[11px]">{settingsOf(row).leaveClassification ?? "PAID"}</Badge>,
  },
  {
    id: "duration",
    header: "Duration",
    render: (row) => {
      const settings = settingsOf(row)
      return (
        <div className="text-xs">
          <p>{settings.dayUnit ?? "DAY"}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {settings.halfDayAllowed ? "Half-day" : "Full-day only"}
            {settings.hourlyAllowed ? " · Hourly" : ""}
          </p>
        </div>
      )
    },
  },
  {
    id: "rules",
    header: "Rules",
    render: (row) => {
      const settings = settingsOf(row)
      return (
        <div className="text-xs">
          <p>Max: {Number(settings.maxConsecutiveDays ?? 0) || "No limit"}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Notice: {Number(settings.noticePeriodDays ?? 0)} day(s)</p>
        </div>
      )
    },
  },
  { id: "status", header: "Status", render: (row) => <StatusBadge active={row.isActive} /> },
]
