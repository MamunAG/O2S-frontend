"use client"

import { useRef } from "react"
import { CheckCircle2, Loader2, FileText } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"

import type { SupplierUploadReport, SupplierUploadRow, SupplierUploadState } from "../supplier.types"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"

// R28: every column resizes (checkbox and row actions excepted); default widths in px.
const UPLOAD_ERROR_COLUMNS: AppGridColumn[] = [
  { id: "row", width: 64 },
  { id: "column", width: 140 },
  { id: "value", width: 180 },
  { id: "problem", width: 320 },
]

const UPLOAD_ROW_COLUMNS: AppGridColumn[] = [
  { id: "name", width: 200 },
  { id: "code", width: 110 },
  { id: "contact", width: 140 },
  { id: "email", width: 200 },
  { id: "active", width: 72 },
]

type SupplierUploadDialogProps = {
  upload: SupplierUploadState | null
  /** An admin of the selected organization: nobody else saves an uploaded file. */
  canSave: boolean
  /** Another (corrected) file. */
  onPick: (file: File) => void
  /** The same file again. */
  onVerify: () => void
  onSave: () => void
  onClose: () => void
}

// A file can have thousands of problems or rows; the dialog shows the first ones.
const MAX_ERRORS_SHOWN = 200
const MAX_ROWS_SHOWN = 5

const BUTTON_CLASS = "h-9 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"
const HEAD_CLASS = "px-2 py-1 text-left font-medium text-slate-500 dark:text-slate-400"
const CELL_CLASS = "px-2 py-1 align-top break-words"
const TABLE_BOX_CLASS = "overflow-x-auto rounded-sm border border-slate-200 dark:border-white/10"

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

function describe(upload: SupplierUploadState) {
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
      return "Saving the suppliers..."
  }
}

function ErrorsTable({ report }: { report: SupplierUploadReport }) {
  const shown = report.errors.slice(0, MAX_ERRORS_SHOWN)
  const hidden = report.errors.length - shown.length

  return (
    <div className="space-y-2">
      <div className={TABLE_BOX_CLASS}>
        <AppGridTable gridId="supplier-upload-errors" columns={UPLOAD_ERROR_COLUMNS} className="table-fixed text-xs">
          <thead className="bg-slate-50 dark:bg-white/5">
            <tr>
              <AppGridTh column="row" className={`${HEAD_CLASS} w-14`}>Row</AppGridTh>
              <AppGridTh column="column" className={`${HEAD_CLASS} w-20`}>Column</AppGridTh>
              <AppGridTh column="value" className={HEAD_CLASS}>Value</AppGridTh>
              <AppGridTh column="problem" className={HEAD_CLASS}>Problem</AppGridTh>
            </tr>
          </thead>
          <tbody>
            {shown.map((entry, index) => (
              <tr key={index} className="border-t border-slate-200 dark:border-white/10">
                <td className={CELL_CLASS}>{entry.row}</td>
                <td className={CELL_CLASS}>{entry.column}</td>
                <td className={CELL_CLASS}>
                  <div className="line-clamp-3">{entry.value || "-"}</div>
                </td>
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

function RowsPreview({ rows }: { rows: SupplierUploadRow[] }) {
  const shown = rows.slice(0, MAX_ROWS_SHOWN)
  const hidden = rows.length - shown.length

  return (
    <div className="space-y-2">
      <div className={TABLE_BOX_CLASS}>
        <AppGridTable gridId="supplier-upload-rows" columns={UPLOAD_ROW_COLUMNS} className="table-fixed text-xs">
          <thead className="bg-slate-50 dark:bg-white/5">
            <tr>
              <AppGridTh column="name" className={HEAD_CLASS}>Name</AppGridTh>
              <AppGridTh column="code" className={HEAD_CLASS}>Code</AppGridTh>
              <AppGridTh column="contact" className={HEAD_CLASS}>Contact</AppGridTh>
              <AppGridTh column="email" className={HEAD_CLASS}>Email</AppGridTh>
              <AppGridTh column="active" className={`${HEAD_CLASS} w-16`}>Active</AppGridTh>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.row} className="border-t border-slate-200 dark:border-white/10">
                <td className={CELL_CLASS}>{row.name}</td>
                <td className={CELL_CLASS}>{row.code || "-"}</td>
                <td className={CELL_CLASS}>{row.contact || "-"}</td>
                <td className={CELL_CLASS}>{row.email || "-"}</td>
                <td className={CELL_CLASS}>{row.isActive ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </AppGridTable>
      </div>
      {hidden > 0 ? <p className="text-xs text-slate-500 dark:text-slate-400">And {plural(hidden, "more row")}.</p> : null}
    </div>
  )
}

function UploadAccessNotice() {
  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100"
    >
      <p className="font-semibold">This upload file is OK, but only an organization admin can save it.</p>
      <p>Send the file to an admin of this organization to upload and save it.</p>
    </div>
  )
}

function SupplierUploadBody({ upload, canSave }: { upload: SupplierUploadState; canSave: boolean }) {
  if (upload.phase === "verifying") {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500 dark:text-slate-400">
        <Loader2 className="size-4 animate-spin" />
        Checking the file...
      </div>
    )
  }

  if (upload.phase === "failed") {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
      >
        {upload.message}
      </div>
    )
  }

  if (upload.phase === "report") return <ErrorsTable report={upload.report} />

  const { rowCount, rows } = upload.verified
  const refused = !canSave || (upload.phase === "verified" && upload.forbidden)

  return (
    <>
      <p className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="size-4 shrink-0" />
        {rowCount === 1 ? "The 1 row is valid." : `All ${rowCount} rows are valid.`}
      </p>
      {refused ? <UploadAccessNotice /> : null}
      <RowsPreview rows={rows} />
    </>
  )
}

/** Step 1's answer (the problems, or all valid) and, for an organization admin, step 2: Save. */
export function SupplierUploadDialog({
  upload,
  canSave,
  onPick,
  onVerify,
  onSave,
  onClose,
}: SupplierUploadDialogProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const saving = upload?.phase === "saving"
  const savable = saving || (upload?.phase === "verified" && canSave && !upload.forbidden)

  return (
    <Dialog
      open={Boolean(upload)}
      onOpenChange={(open) => {
        // A save under way is seen through: its answer belongs in this dialog.
        if (!open && !saving) onClose()
      }}
    >
      <DialogContent className="overflow-hidden p-0 sm:max-w-2xl">
        {upload ? (
          <div className="flex max-h-[90dvh] min-w-0 flex-col sm:max-h-[calc(100vh-2rem)]">
            <div className="border-b border-slate-200/70 py-1 pl-6 pr-10 dark:border-white/10">
              <DialogHeader className="gap-0.5">
                <DialogTitle>Supplier upload report</DialogTitle>
                <DialogDescription className="break-words">{describe(upload)}</DialogDescription>
              </DialogHeader>
            </div>

            <ScrollArea className="min-h-0 flex-1" viewportClassName="max-h-[60dvh]">
              <div className="space-y-4 px-6 py-5">
                <SupplierUploadBody upload={upload} canSave={canSave} />
              </div>
            </ScrollArea>

            <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
              <DialogFooter>
                <Button type="button" variant="outline" onClick={onClose} disabled={saving} className={`${BUTTON_CLASS} min-w-24`}>
                  Close
                </Button>
                {upload.phase === "report" || upload.phase === "failed" ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => inputRef.current?.click()}
                      className={`${BUTTON_CLASS} min-w-28`}
                    >
                      Upload corrected file
                    </Button>
                    <Button type="button" onClick={onVerify} className={`${BUTTON_CLASS} min-w-28`}>
                      Verify again
                    </Button>
                  </>
                ) : null}
                {savable ? (
                  <Button type="button" onClick={onSave} disabled={saving} className={`${BUTTON_CLASS} min-w-28`}>
                    {saving ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                    Save suppliers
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
