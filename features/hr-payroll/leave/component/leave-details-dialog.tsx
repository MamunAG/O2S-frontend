"use client"

import { Loader2, Paperclip } from "lucide-react"

import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table"

import type { LeaveRequestRecord } from "../../operations/operations.types"
import {
  HR_CANCEL_BUTTON_CLASS,
  HR_DIALOG_BUTTONS_CLASS,
  HR_DIALOG_FOOTER_CLASS,
  HR_DIALOG_HEADER_CLASS,
  HR_SCROLL_AREA_CLASS,
  HR_SCROLL_VIEWPORT_CLASS,
} from "../../shared/hr-form-dialog"
import { day, durationLabel, employeeOf, quantity, statusLabel, statusVariant } from "../leave.types"

// R28: every column resizes; default widths in px.
const DAY_BREAKDOWN_COLUMNS: AppGridColumn[] = [
  { id: "date", width: 120 },
  { id: "dayType", width: 200 },
  { id: "duration", width: 120 },
  { id: "charged", width: 110 },
]
const TH_CLASS = "h-8 px-2 text-left align-middle text-xs font-medium whitespace-nowrap text-foreground"

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
      <div className="text-xs font-medium break-words">{children}</div>
    </div>
  )
}

/** A leave application, read only: the details dialog and the apply dialog after it is submitted (R32). */
export function LeaveDetailsBody({
  record,
  onDownload,
}: {
  record: LeaveRequestRecord
  onDownload: (record: LeaveRequestRecord) => void
}) {
  const history = record.history ?? []
  return (
    <div className="space-y-4 text-xs">
      <div className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2 lg:grid-cols-4">
        <Fact label="Employee">{employeeOf(record)}</Fact>
        <Fact label="Leave type">{record.leaveTypeName ?? "-"}</Fact>
        <Fact label="Dates">
          {day(record.startDate)} – {day(record.endDate)}
          <p className="font-normal text-slate-500 dark:text-slate-400">
            {quantity(record.days)} day(s) · {durationLabel(record)}
          </p>
        </Fact>
        <Fact label="Status">
          <Badge variant={statusVariant(record.status)} className="rounded-full text-[11px]">
            {statusLabel(record.status)}
          </Badge>
          <p className="mt-0.5 font-normal text-slate-500 dark:text-slate-400">
            Level {record.approvalLevel}/{record.requiredApprovalLevels}
          </p>
        </Fact>
      </div>

      <div className="space-y-1.5">
        <h3 className="text-sm font-semibold">Reason and contact</h3>
        <p className="rounded-lg border p-2.5 whitespace-pre-wrap text-slate-600 dark:text-slate-300">{record.reason || "No reason given."}</p>
        {record.contactDuringLeave ? <p>Contact during leave: {record.contactDuringLeave}</p> : null}
        {record.fileAttachmentId ? (
          <Button type="button" variant="outline" size="sm" className="h-7 rounded-lg px-2 text-xs" onClick={() => onDownload(record)}>
            <Paperclip className="size-3" />
            {record.fileName || "Attachment"}
          </Button>
        ) : null}
      </div>

      {record.dayBreakdown?.length ? (
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold">Day breakdown</h3>
          <div className="overflow-x-auto rounded-lg border [contain:inline-size]">
            <AppGridTable gridId="leave-day-breakdown" columns={DAY_BREAKDOWN_COLUMNS} className="text-xs">
              <TableHeader>
                <TableRow>
                  <AppGridTh column="date" className={TH_CLASS}>Date</AppGridTh>
                  <AppGridTh column="dayType" className={TH_CLASS}>Day type</AppGridTh>
                  <AppGridTh column="duration" className={TH_CLASS}>Duration</AppGridTh>
                  <AppGridTh column="charged" className={TH_CLASS}>Charged days</AppGridTh>
                </TableRow>
              </TableHeader>
              <TableBody>
                {record.dayBreakdown.map((entry) => (
                  <TableRow key={entry.date}>
                    <TableCell className="h-8 py-1">{day(entry.date)}</TableCell>
                    <TableCell className="h-8 py-1">
                      {statusLabel(entry.dayType)}
                      {entry.label ? ` · ${entry.label}` : ""}
                    </TableCell>
                    <TableCell className="h-8 py-1">{entry.duration ? `${statusLabel(entry.duration)}${entry.hours ? ` (${quantity(entry.hours)} h)` : ""}` : "-"}</TableCell>
                    <TableCell className="h-8 py-1">{quantity(entry.chargedDays)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </AppGridTable>
          </div>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <h3 className="text-sm font-semibold">Approval timeline</h3>
        {history.length ? (
          <ol className="space-y-2.5 border-l pl-4">
            {history.map((entry) => (
              <li key={entry.id} className="relative">
                <span className="absolute top-1 -left-[1.27rem] size-2 rounded-full bg-primary" />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{statusLabel(entry.decision)}</span>
                  {entry.level ? (
                    <Badge variant="outline" className="rounded-full text-[11px]">
                      Level {entry.level}
                    </Badge>
                  ) : null}
                </div>
                <p className="text-slate-500 dark:text-slate-400">
                  {entry.actorName || "-"} · {new Date(entry.actionDate).toLocaleString()}
                </p>
                {entry.comment ? <p className="mt-0.5 italic">“{entry.comment}”</p> : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-slate-500 dark:text-slate-400">No decisions yet.</p>
        )}
      </div>
    </div>
  )
}

export function LeaveDetailsDialog({
  open,
  loading,
  record,
  onOpenChange,
  onDownload,
}: {
  open: boolean
  loading: boolean
  record: LeaveRequestRecord | null
  onOpenChange: (open: boolean) => void
  onDownload: (record: LeaveRequestRecord) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-4xl">
        <div className="flex max-h-[90dvh] flex-col sm:max-h-[calc(100vh-2rem)]">
          <div className={HR_DIALOG_HEADER_CLASS}>
            <DialogHeader className="gap-0.5">
              <DialogTitle>Leave application {record?.applicationNumber ?? ""}</DialogTitle>
              <DialogDescription>আবেদন, দিনের হিসাব আর অনুমোদনের ধাপগুলো।</DialogDescription>
            </DialogHeader>
          </div>
          <ScrollArea className={HR_SCROLL_AREA_CLASS} viewportClassName={HR_SCROLL_VIEWPORT_CLASS}>
            <div className="px-6 py-4">
              {loading && !record ? (
                <div className="flex min-h-40 items-center justify-center">
                  <Loader2 className="size-5 animate-spin" />
                </div>
              ) : record ? (
                <LeaveDetailsBody record={record} onDownload={onDownload} />
              ) : (
                <p className="py-10 text-center text-xs text-slate-500">This application could not be loaded.</p>
              )}
            </div>
          </ScrollArea>
          <div className={HR_DIALOG_FOOTER_CLASS}>
            <DialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
              <Button type="button" variant="outline" className={HR_CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
