"use client"

import { useRef } from "react"
import { AlertTriangle, CheckCircle2, FileText, Loader2 } from "lucide-react"

import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { reportDay } from "@/components/app-report-document"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"

import {
  HR_CANCEL_BUTTON_CLASS,
  HR_DIALOG_BUTTONS_CLASS,
  HR_DIALOG_FOOTER_CLASS,
  HR_DIALOG_HEADER_CLASS,
  HR_SAVE_BUTTON_CLASS,
  HR_SCROLL_AREA_CLASS,
  HR_SCROLL_VIEWPORT_CLASS,
} from "./hr-form-dialog"
import type { SetupFilePreview, SetupFileReplaces, SetupFileReport, SetupFileVerified } from "./hr-setup-file.service"

export type SetupFileState =
  | { phase: "verifying"; file: File }
  | { phase: "failed"; file: File; message: string }
  | { phase: "report"; file: File; report: SetupFileReport }
  | { phase: "verified"; file: File; verified: SetupFileVerified; forbidden?: boolean }
  | { phase: "saving"; file: File; verified: SetupFileVerified }

const ERROR_COLUMNS: AppGridColumn[] = [
  { id: "row", width: 56 },
  { id: "column", width: 150 },
  { id: "value", width: 150 },
  { id: "problem", width: 320 },
]
const PREVIEW_COLUMNS: AppGridColumn[] = [
  { id: "row", width: 56 },
  { id: "code", width: 170 },
  { id: "name", width: 280 },
  { id: "lines", width: 90 },
]
const DETAIL_COLUMN: AppGridColumn = { id: "detail", width: 230 }
// A file can have thousands of problems; the dialog shows the first ones.
const MAX_ERRORS_SHOWN = 200

const HEAD_CLASS = "px-2 py-1 text-left font-medium text-slate-500 dark:text-slate-400"
const CELL_CLASS = "px-2 py-1 align-top break-words"
const TABLE_BOX_CLASS = "max-w-full overflow-x-auto rounded-sm border border-slate-200 [contain:inline-size] dark:border-white/10"

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

function describe(upload: SetupFileState) {
  switch (upload.phase) {
    case "verifying":
      return `Checking ${upload.file.name}...`
    case "failed":
      return `${upload.file.name} could not be checked.`
    case "report":
      return `${plural(upload.report.rowCount, "row")} checked · ${plural(upload.report.errors.length, "error")}. Nothing was saved.`
    case "verified":
      return `${upload.file.name} was checked. Nothing is saved yet.`
    case "saving":
      return "Saving..."
  }
}

function ErrorsTable({ report }: { report: SetupFileReport }) {
  const shown = report.errors.slice(0, MAX_ERRORS_SHOWN)
  const hidden = report.errors.length - shown.length
  return (
    <div className="space-y-2">
      <div className={TABLE_BOX_CLASS}>
        <AppGridTable gridId="hr-setup-file-errors" columns={ERROR_COLUMNS} className="text-xs">
          <thead className="bg-slate-50 dark:bg-white/5">
            <tr>
              <AppGridTh column="row" className={HEAD_CLASS}>Row</AppGridTh>
              <AppGridTh column="column" className={HEAD_CLASS}>Column</AppGridTh>
              <AppGridTh column="value" className={HEAD_CLASS}>Value</AppGridTh>
              <AppGridTh column="problem" className={HEAD_CLASS}>Problem</AppGridTh>
            </tr>
          </thead>
          <tbody>
            {shown.map((entry, index) => (
              <tr key={index} className="border-t border-slate-200 dark:border-white/10">
                <td className={CELL_CLASS}>{entry.row}</td>
                <td className={CELL_CLASS}>{entry.column || "-"}</td>
                <td className={CELL_CLASS}><div className="line-clamp-3">{entry.value || "-"}</div></td>
                <td className={`${CELL_CLASS} text-red-600 dark:text-red-300`}>{entry.message}</td>
              </tr>
            ))}
          </tbody>
        </AppGridTable>
      </div>
      {hidden > 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          And {plural(hidden, "more error")}. Correct these first, then verify the file again.
        </p>
      ) : null}
    </div>
  )
}

function PreviewTable({ records, hidden }: { records: SetupFilePreview[]; hidden: number }) {
  const hasLines = records.some((record) => record.lines > 0)
  const hasDetail = records.some((record) => record.detail)
  const columns = [...(hasLines ? PREVIEW_COLUMNS : PREVIEW_COLUMNS.slice(0, 3)), ...(hasDetail ? [DETAIL_COLUMN] : [])]
  return (
    <div className="space-y-2">
      <div className={TABLE_BOX_CLASS}>
        <AppGridTable gridId="hr-setup-file-preview" columns={columns} className="text-xs">
          <thead className="bg-slate-50 dark:bg-white/5">
            <tr>
              <AppGridTh column="row" className={HEAD_CLASS}>Row</AppGridTh>
              <AppGridTh column="code" className={HEAD_CLASS}>Code</AppGridTh>
              <AppGridTh column="name" className={HEAD_CLASS}>Name</AppGridTh>
              {hasLines ? <AppGridTh column="lines" className={HEAD_CLASS}>Lines</AppGridTh> : null}
              {hasDetail ? <AppGridTh column="detail" className={HEAD_CLASS}>Details</AppGridTh> : null}
            </tr>
          </thead>
          <tbody>
            {records.map((record) => (
              <tr key={record.row} className="border-t border-slate-200 dark:border-white/10">
                <td className={CELL_CLASS}>{record.row}</td>
                <td className={`${CELL_CLASS} font-mono`}>{record.code}</td>
                <td className={CELL_CLASS}>{record.name}</td>
                {hasLines ? <td className={CELL_CLASS}>{record.lines}</td> : null}
                {hasDetail ? <td className={CELL_CLASS}>{record.detail}</td> : null}
              </tr>
            ))}
          </tbody>
        </AppGridTable>
      </div>
      {hidden > 0 ? <p className="text-xs text-slate-500 dark:text-slate-400">And {plural(hidden, "more record")}.</p> : null}
    </div>
  )
}

/** An upload that replaces what is there: what will be deleted for good, before Save. */
function ReplacesWarning({ replaces, companyName }: { replaces: SetupFileReplaces; companyName?: string }) {
  const from = reportDay(replaces.fromDate)
  const to = reportDay(replaces.toDate)
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
      <p className="flex items-center gap-1.5 font-semibold">
        <AlertTriangle className="size-3.5 shrink-0" />
        Previous data will be deleted permanently
      </p>
      <p>
        সেভ করলে {companyName ? `${companyName}-এর ` : ""}এই ফাইলের {replaces.employees} জন কর্মীর, ফাইলে যার যে তারিখ আছে সেই তারিখের ({from === to ? from : `${from} – ${to}`}) আগের
        সব ডাটা স্থায়ীভাবে মুছে যাবে এবং ফাইলের ডাটা বসবে। হাতে দেওয়া, ডিভাইস বা ভেন্ডর API থেকে আসা পাঞ্চও মুছবে; আর ফেরানো যাবে না।
      </p>
      <p className="font-medium">
        {replaces.count > 0 ? `এখন মুছবে: ${replaces.count}টি পাঞ্চ।` : "এখন ওই তারিখগুলোতে আগের কোনো পাঞ্চ নেই।"}
      </p>
    </div>
  )
}

function Body({ upload, canSave, saveNote, companyName }: { upload: SetupFileState; canSave: boolean; saveNote?: string; companyName?: string }) {
  if (upload.phase === "verifying")
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500 dark:text-slate-400">
        <Loader2 className="size-4 animate-spin" />
        Checking the file...
      </div>
    )
  if (upload.phase === "failed")
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
        {upload.message}
      </div>
    )
  if (upload.phase === "report") return <ErrorsTable report={upload.report} />

  const { rowCount, recordCount, records, replaces } = upload.verified
  const named = records.filter((record) => record.code)
  return (
    <>
      <p className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="size-4 shrink-0" />
        {rowCount === 1 ? "The 1 row is valid." : `All ${rowCount} rows are valid.`}
      </p>
      {!canSave || (upload.phase === "verified" && upload.forbidden) ? (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100">
          <p className="font-semibold">This upload file is OK, but only an organization admin can save it.</p>
          <p>Send the file to an admin of this organization to upload and save it.</p>
        </div>
      ) : null}
      {replaces ? <ReplacesWarning replaces={replaces} companyName={companyName} /> : null}
      {saveNote ? <p className="text-xs text-slate-500 dark:text-slate-400">{saveNote}</p> : null}
      {named.length ? <PreviewTable records={named} hidden={recordCount - named.length} /> : null}
    </>
  )
}

/** Step 1's answer (the problems, or all valid), whose records they become, and an organization admin's Save. */
export function HrSetupFileDialog({
  upload,
  title,
  saveLabel,
  saveNote,
  companyName,
  canSave,
  onPick,
  onVerify,
  onSave,
  onClose,
}: {
  upload: SetupFileState | null
  title: string
  saveLabel: string
  /** Bangla: what the save does beyond adding the records. */
  saveNote?: string
  /** The page's company: whose records they become. */
  companyName?: string
  /** An admin of the selected organization: nobody else saves an uploaded file. */
  canSave: boolean
  onPick: (file: File) => void
  onVerify: () => void
  onSave: () => void
  onClose: () => void
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const saving = upload?.phase === "saving"
  const deletes = upload && "verified" in upload ? (upload.verified.replaces?.count ?? 0) > 0 : false
  const savable = saving || (upload?.phase === "verified" && canSave && !upload.forbidden)
  return (
    <Dialog
      open={Boolean(upload)}
      onOpenChange={(open) => {
        // A save under way is seen through: its answer belongs in this dialog.
        if (!open && !saving) onClose()
      }}
    >
      <DialogContent className="overflow-hidden p-0 sm:max-w-3xl">
        {upload ? (
          <div className="flex max-h-[90dvh] min-w-0 flex-col sm:max-h-[calc(100vh-2rem)]">
            <div className={HR_DIALOG_HEADER_CLASS}>
              <DialogHeader className="gap-0.5">
                <DialogTitle>{title}</DialogTitle>
                <DialogDescription className="break-words">{describe(upload)}</DialogDescription>
              </DialogHeader>
            </div>
            <ScrollArea className={HR_SCROLL_AREA_CLASS} viewportClassName={HR_SCROLL_VIEWPORT_CLASS}>
              <div className="space-y-4 px-6 py-4">
                {companyName ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    এগুলো শুধু <span className="font-medium">{companyName}</span>-এর জন্য সেভ হবে। অন্য কোম্পানির জন্য উপরের বারে সেই কোম্পানি বেছে ফাইলটি আবার দিন।
                  </p>
                ) : null}
                <Body upload={upload} canSave={canSave} saveNote={saveNote} companyName={companyName} />
              </div>
            </ScrollArea>
            <div className={HR_DIALOG_FOOTER_CLASS}>
              <DialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
                <Button type="button" variant="outline" className={HR_CANCEL_BUTTON_CLASS} disabled={saving} onClick={onClose}>
                  Close
                </Button>
                {upload.phase === "report" || upload.phase === "failed" ? (
                  <>
                    <Button type="button" variant="outline" className={HR_CANCEL_BUTTON_CLASS} onClick={() => inputRef.current?.click()}>
                      Upload corrected file
                    </Button>
                    <Button type="button" className={HR_SAVE_BUTTON_CLASS} onClick={onVerify}>
                      Verify again
                    </Button>
                  </>
                ) : null}
                {savable ? (
                  <Button type="button" variant={deletes ? "destructive" : "default"} className={HR_SAVE_BUTTON_CLASS} disabled={saving} onClick={onSave}>
                    {saving ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                    {deletes ? `Delete previous & ${saveLabel.charAt(0).toLowerCase()}${saveLabel.slice(1)}` : saveLabel}
                  </Button>
                ) : null}
              </DialogFooter>
              <input
                ref={inputRef}
                type="file"
                accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0]
                  event.currentTarget.value = ""
                  if (file) onPick(file)
                }}
              />
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
