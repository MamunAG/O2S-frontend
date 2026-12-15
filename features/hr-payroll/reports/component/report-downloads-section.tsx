"use client"

import { useMemo } from "react"

import { Badge } from "@/components/ui/badge"

import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import type { ReportDownload } from "../reports.types"

/** The files downloaded in this browser session (R14: collapsed at first). Reports are made on demand, not stored. */
export function ReportDownloadsSection({ data }: { data: ReportDownload[] }) {
  const columns = useMemo<HrDisplayColumn<ReportDownload>[]>(
    () => [
      { id: "report", header: "File", render: (item) => <span className="text-xs font-medium">{item.name}</span> },
      {
        id: "format",
        header: "Format",
        render: (item) => (
          <Badge variant="outline" className="rounded-full text-[11px]">
            {item.format.toUpperCase()}
          </Badge>
        ),
      },
    ],
    [],
  )
  return (
    <HrRecordsSection
      kind="secondary"
      title="Downloads this session"
      description="এই ব্রাউজার সেশনে নামানো রিপোর্ট ও পে-স্লিপ; রিপোর্ট চাহিদামতো তৈরি হয়, সংরক্ষিত থাকে না।"
      countLabel="files"
      count={data.length}
      data={data}
      columns={columns}
      getRowId={(item) => item.id}
      emptyMessage="Reports and payslips you download are listed here."
    />
  )
}
