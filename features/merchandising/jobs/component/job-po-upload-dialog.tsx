"use client"

import { useRef } from "react"
import { Check, CheckCircle2, Loader2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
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

import {
  quickAddKey,
  type JobPoDetailsUploadRow,
  type JobPoUploadError,
  type JobPoUploadMissingGroup,
  type JobPoUploadMissingItem,
  type JobPoUploadQuickAdd,
  type JobPoUploadState,
} from "../job.types"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"

// R28: every column resizes (checkbox and row actions excepted); default widths in px.
const UPLOAD_ERROR_COLUMNS: AppGridColumn[] = [
  { id: "row", width: 64 },
  { id: "column", width: 140 },
  { id: "value", width: 180 },
  { id: "problem", width: 320 },
]

const UPLOAD_LINE_COLUMNS: AppGridColumn[] = [
  { id: "po", width: 140 },
  { id: "style", width: 160 },
  { id: "color", width: 120 },
  { id: "size", width: 100 },
  { id: "qty", width: 80 },
  { id: "delivery", width: 110 },
]

type JobPoUploadDialogProps = {
  upload: JobPoUploadState | null
  /** Adds (or activates) a style, color or size the file names. */
  onQuickAdd: (group: JobPoUploadMissingGroup, item: JobPoUploadMissingItem) => void
  /** Another (corrected) file. */
  onPick: (file: File) => void
  /** The same file again. */
  onVerify: () => void
  /** Puts the checked lines into the job form (the job's own Save saves them). */
  onAddLines: () => void
  /** How many of the checked lines the form already has (same PO, style, color and size): those are updated. */
  existingLineCount: number
  onClose: () => void
}

// A file can have thousands of problems or rows; the dialog shows the first ones.
const MAX_ERRORS_SHOWN = 200
const MAX_MISSING_SHOWN = 200
const MAX_ROW_NUMBERS_SHOWN = 10
const MAX_ROWS_SHOWN = 5

const BUTTON_CLASS = "h-9 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
const HEAD_CLASS = "px-2 py-1 text-left font-medium text-slate-500 dark:text-slate-400"
const CELL_CLASS = "px-2 py-1 align-top break-words"
const TABLE_BOX_CLASS = "overflow-x-auto rounded-sm border border-slate-200 dark:border-white/10"
const NOTE_CLASS = "text-xs text-slate-500 dark:text-slate-400"

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

function describe(upload: JobPoUploadState) {
  switch (upload.phase) {
    case "verifying":
      return `Checking ${upload.file.name}...`
    case "failed":
      return `${upload.file.name} could not be checked.`
    case "report": {
      const { rowCount, missing, errors } = upload.report
      const missingCount = missing.reduce((total, group) => total + group.items.length, 0)
      return [
        `${plural(rowCount, "row")} checked`,
        ...(missingCount ? [plural(missingCount, "missing record")] : []),
        ...(errors.length ? [plural(errors.length, "error")] : []),
        "No line was added",
      ].join(" · ")
    }
    case "verified":
      return `${upload.file.name} was checked. Its lines are not in the job yet.`
  }
}

function rowNumbers(rows: number[]) {
  const shown = rows.slice(0, MAX_ROW_NUMBERS_SHOWN).join(", ")
  const hidden = rows.length - MAX_ROW_NUMBERS_SHOWN
  return `${rows.length === 1 ? "Row" : "Rows"} ${shown}${hidden > 0 ? ` and ${hidden} more` : ""}`
}

function MissingItem({
  group,
  item,
  state,
  onQuickAdd,
}: {
  group: JobPoUploadMissingGroup
  item: JobPoUploadMissingItem
  state: JobPoUploadQuickAdd | undefined
  onQuickAdd: () => void
}) {
  const inactive = item.reason === "inactive"
  const allowed = inactive ? group.canUpdate : group.canCreate
  const saving = state?.status === "saving"
  const saved = state?.status === "saved"
  const styleName = group.kind === "style" ? item.fields?.styleName?.trim() : ""

  return (
    <div className="flex items-start justify-between gap-3 border-t border-slate-200 px-2 py-1.5 dark:border-white/10">
      <div className="min-w-0 space-y-0.5">
        <p className="break-words text-xs font-medium">
          {item.value}
          {styleName ? <span className="font-normal text-slate-500 dark:text-slate-400"> · {styleName}</span> : null}
          {inactive ? <span className="font-normal text-amber-700 dark:text-amber-300"> (inactive)</span> : null}
        </p>
        <p className={NOTE_CLASS}>{rowNumbers(item.rows)}</p>
        {state?.status === "failed" ? <p className="text-xs text-red-600 dark:text-red-300">{state.message}</p> : null}
        {allowed ? null : (
          <p className={NOTE_CLASS}>
            Ask someone with {group.menuName} access to {inactive ? "activate" : "add"} it.
          </p>
        )}
      </div>
      {allowed ? (
        <Button
          type="button"
          size="sm"
          variant={saved ? "outline" : "default"}
          className="shrink-0 rounded-xl"
          disabled={saving || saved}
          onClick={onQuickAdd}
        >
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
          {saved ? <Check className="size-3.5" /> : null}
          {saved ? "Saved" : inactive ? "Activate" : "Add"}
        </Button>
      ) : null}
    </div>
  )
}

function MissingBlock({
  group,
  quickAdds,
  onQuickAdd,
}: {
  group: JobPoUploadMissingGroup
  quickAdds: Record<string, JobPoUploadQuickAdd>
  onQuickAdd: JobPoUploadDialogProps["onQuickAdd"]
}) {
  const shown = group.items.slice(0, MAX_MISSING_SHOWN)
  const hidden = group.items.length - shown.length

  return (
    <div className="space-y-2">
      <div className={TABLE_BOX_CLASS}>
        <div className="flex items-center justify-between gap-3 bg-slate-50 px-2 py-1 dark:bg-white/5">
          <p className="text-xs font-medium">{group.label}s</p>
          <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-[11px]">
            {group.items.length} missing
          </Badge>
        </div>
        {shown.map((item) => (
          <MissingItem
            key={item.value}
            group={group}
            item={item}
            state={quickAdds[quickAddKey(group.kind, item.value)]}
            onQuickAdd={() => onQuickAdd(group, item)}
          />
        ))}
      </div>
      {hidden > 0 ? <p className={NOTE_CLASS}>And {hidden} more. Add these first, then verify the file again.</p> : null}
    </div>
  )
}

function ErrorsTable({ errors }: { errors: JobPoUploadError[] }) {
  const shown = errors.slice(0, MAX_ERRORS_SHOWN)
  const hidden = errors.length - shown.length

  return (
    <div className="space-y-2">
      <div className={TABLE_BOX_CLASS}>
        <AppGridTable gridId="job-po-upload-errors" columns={UPLOAD_ERROR_COLUMNS} className="table-fixed text-xs">
          <thead className="bg-slate-50 dark:bg-white/5">
            <tr>
              <AppGridTh column="row" className={`${HEAD_CLASS} w-14`}>Row</AppGridTh>
              <AppGridTh column="column" className={`${HEAD_CLASS} w-28`}>Column</AppGridTh>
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
        <p className={NOTE_CLASS}>And {plural(hidden, "more error")}. Correct these first, then verify the file again.</p>
      ) : null}
    </div>
  )
}

function RowsPreview({ rows }: { rows: JobPoDetailsUploadRow[] }) {
  const shown = rows.slice(0, MAX_ROWS_SHOWN)
  const hidden = rows.length - shown.length

  return (
    <div className="space-y-2">
      <div className={TABLE_BOX_CLASS}>
        <AppGridTable gridId="job-po-upload-lines" columns={UPLOAD_LINE_COLUMNS} className="table-fixed text-xs">
          <thead className="bg-slate-50 dark:bg-white/5">
            <tr>
              <AppGridTh column="po" className={HEAD_CLASS}>PO</AppGridTh>
              <AppGridTh column="style" className={HEAD_CLASS}>Style</AppGridTh>
              <AppGridTh column="color" className={HEAD_CLASS}>Color</AppGridTh>
              <AppGridTh column="size" className={`${HEAD_CLASS} w-16`}>Size</AppGridTh>
              <AppGridTh column="qty" className={`${HEAD_CLASS} w-16 text-right`}>Qty</AppGridTh>
              <AppGridTh column="delivery" className={`${HEAD_CLASS} w-24`}>Delivery</AppGridTh>
            </tr>
          </thead>
          <tbody>
            {shown.map((row, index) => (
              <tr key={index} className="border-t border-slate-200 dark:border-white/10">
                <td className={CELL_CLASS}>{row.pono}</td>
                <td className={CELL_CLASS}>{row.styleLabel}</td>
                <td className={CELL_CLASS}>{row.colorLabel}</td>
                <td className={CELL_CLASS}>{row.sizeLabel}</td>
                <td className={`${CELL_CLASS} text-right`}>{row.quantity}</td>
                <td className={CELL_CLASS}>{row.deliveryDate || "-"}</td>
              </tr>
            ))}
          </tbody>
        </AppGridTable>
      </div>
      {hidden > 0 ? <p className={NOTE_CLASS}>And {plural(hidden, "more row")}.</p> : null}
    </div>
  )
}

function JobPoUploadBody({
  upload,
  onQuickAdd,
  existingLineCount,
}: {
  upload: JobPoUploadState
  onQuickAdd: JobPoUploadDialogProps["onQuickAdd"]
  existingLineCount: number
}) {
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

  if (upload.phase === "report") {
    return (
      <>
        {upload.report.missing.map((group) => (
          <MissingBlock key={group.kind} group={group} quickAdds={upload.quickAdds} onQuickAdd={onQuickAdd} />
        ))}
        {upload.report.errors.length > 0 ? <ErrorsTable errors={upload.report.errors} /> : null}
      </>
    )
  }

  const { rowCount, rows } = upload.verified

  return (
    <>
      <p className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="size-4 shrink-0" />
        {rowCount === 1 ? "The 1 row is valid." : `All ${rowCount} rows are valid.`}
      </p>
      {existingLineCount > 0 ? (
        <p className="rounded-sm border border-sky-200 bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-100">
          {existingLineCount === 1
            ? "1 of these lines is already in the job (same PO, style, color and size): it is updated from the file, not added again."
            : `${existingLineCount} of these lines are already in the job (same PO, style, color and size): they are updated from the file, not added again.`}
        </p>
      ) : null}
      <RowsPreview rows={rows} />
    </>
  )
}

function addLabel(newCount: number, updateCount: number) {
  const lines = (count: number) => (count === 1 ? "1 line" : `${count} lines`)
  if (updateCount === 0) return `Add ${lines(newCount)}`
  if (newCount === 0) return `Update ${lines(updateCount)}`
  return `Add ${newCount}, update ${updateCount}`
}

/**
 * Job Entry's PO details upload: the check's answer (missing styles / colors / sizes with quick add, and the problems
 * by row) or, once every row is valid, a preview and "Add lines", which puts them into the job form.
 */
export function JobPoUploadDialog({
  upload,
  onQuickAdd,
  onPick,
  onVerify,
  onAddLines,
  existingLineCount,
  onClose,
}: JobPoUploadDialogProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)

  const adding =
    upload?.phase === "report" && Object.values(upload.quickAdds).some((quickAdd) => quickAdd.status === "saving")
  const lineCount = upload?.phase === "verified" ? upload.verified.rows.length : 0

  return (
    <Dialog
      open={Boolean(upload)}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="overflow-hidden p-0 sm:max-w-2xl">
        {upload ? (
          <div className="flex max-h-[90dvh] min-w-0 flex-col sm:max-h-[calc(100vh-2rem)]">
            <div className="border-b border-slate-200/70 py-1 pl-6 pr-10 dark:border-white/10">
              <DialogHeader className="gap-0.5">
                <DialogTitle>PO details upload report</DialogTitle>
                <DialogDescription className="break-words">{describe(upload)}</DialogDescription>
              </DialogHeader>
            </div>

            <ScrollArea className="min-h-0 flex-1" viewportClassName="max-h-[60dvh]">
              <div className="space-y-4 px-6 py-5">
                <JobPoUploadBody upload={upload} onQuickAdd={onQuickAdd} existingLineCount={existingLineCount} />
              </div>
            </ScrollArea>

            <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
              <DialogFooter>
                <Button type="button" variant="outline" onClick={onClose} className={`${BUTTON_CLASS} min-w-24`}>
                  Close
                </Button>
                {upload.phase === "report" || upload.phase === "failed" ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => inputRef.current?.click()}
                      disabled={adding}
                      className={`${BUTTON_CLASS} min-w-28`}
                    >
                      Upload corrected file
                    </Button>
                    <Button type="button" onClick={onVerify} disabled={adding} className={`${BUTTON_CLASS} min-w-28`}>
                      Verify again
                    </Button>
                  </>
                ) : null}
                {upload.phase === "verified" ? (
                  <Button type="button" onClick={onAddLines} className={`${BUTTON_CLASS} min-w-28`}>
                    {addLabel(lineCount - existingLineCount, existingLineCount)}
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
