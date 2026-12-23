"use client"

import { useRef } from "react"
import { Check, CheckCircle2, Loader2, FileText } from "lucide-react"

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
  type EmployeeUploadError,
  type EmployeeUploadMissingGroup,
  type EmployeeUploadMissingItem,
  type EmployeeUploadQuickAdd,
  type EmployeeUploadRow,
  type EmployeeUploadState,
} from "../employee.types"
import { HR_DIALOG_BUTTONS_CLASS } from "../../shared/hr-form-dialog"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"

// R28: every column resizes (checkbox and row actions excepted); default widths in px.
const UPLOAD_ERROR_COLUMNS: AppGridColumn[] = [
  { id: "row", width: 64 },
  { id: "column", width: 140 },
  { id: "value", width: 180 },
  { id: "problem", width: 320 },
]

const UPLOAD_ROW_COLUMNS: AppGridColumn[] = [
  { id: "code", width: 100 },
  { id: "name", width: 180 },
  { id: "designation", width: 150 },
  { id: "department", width: 150 },
  { id: "joining", width: 110 },
  { id: "active", width: 72 },
]

type EmployeeUploadDialogProps = {
  upload: EmployeeUploadState | null
  /** An admin of the selected organization: nobody else saves an uploaded file. */
  canSave: boolean
  /** Adds (or activates) a record the file names. */
  onQuickAdd: (group: EmployeeUploadMissingGroup, item: EmployeeUploadMissingItem) => void
  /** Another (corrected) file. */
  onPick: (file: File) => void
  /** The same file again. */
  onVerify: () => void
  onSave: () => void
  onClose: () => void
}

// A file can have thousands of problems or rows; the dialog shows the first ones.
const MAX_ERRORS_SHOWN = 200
const MAX_MISSING_SHOWN = 200
const MAX_ROW_NUMBERS_SHOWN = 10
const MAX_ROWS_SHOWN = 5

const BUTTON_CLASS = "h-9 rounded-xl px-4 text-sm sm:h-7 sm:w-full sm:min-w-20 sm:px-3 sm:text-xs/relaxed"
const HEAD_CLASS = "px-2 py-1 text-left font-medium text-slate-500 dark:text-slate-400"
const CELL_CLASS = "px-2 py-1 align-top break-words"
const TABLE_BOX_CLASS = "overflow-x-auto rounded-sm border border-slate-200 dark:border-white/10"
const NOTE_CLASS = "text-xs text-slate-500 dark:text-slate-400"

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

function describe(upload: EmployeeUploadState) {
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
        "Nothing was saved",
      ].join(" · ")
    }
    case "verified":
      return `${upload.file.name} was checked. Nothing is saved yet.`
    case "saving":
      return "Saving the employees..."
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
  group: EmployeeUploadMissingGroup
  item: EmployeeUploadMissingItem
  state: EmployeeUploadQuickAdd | undefined
  onQuickAdd: () => void
}) {
  const inactive = item.reason === "inactive"
  const allowed = inactive ? group.canUpdate : group.canCreate
  const saving = state?.status === "saving"
  const saved = state?.status === "saved"

  return (
    <div className="flex items-start justify-between gap-3 border-t border-slate-200 px-2 py-1.5 dark:border-white/10">
      <div className="min-w-0 space-y-0.5">
        <p className="break-words text-xs font-medium">
          {item.value}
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
  group: EmployeeUploadMissingGroup
  quickAdds: Record<string, EmployeeUploadQuickAdd>
  onQuickAdd: EmployeeUploadDialogProps["onQuickAdd"]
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

function ErrorsTable({ errors }: { errors: EmployeeUploadError[] }) {
  const shown = errors.slice(0, MAX_ERRORS_SHOWN)
  const hidden = errors.length - shown.length

  return (
    <div className="space-y-2">
      <div className={TABLE_BOX_CLASS}>
        <AppGridTable gridId="employee-upload-errors" columns={UPLOAD_ERROR_COLUMNS} className="table-fixed text-xs">
          <thead className="bg-slate-50 dark:bg-white/5">
            <tr>
              <AppGridTh column="row" className={`${HEAD_CLASS} w-14`}>Row</AppGridTh>
              <AppGridTh column="column" className={`${HEAD_CLASS} w-24`}>Column</AppGridTh>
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

function RowsPreview({ rows }: { rows: EmployeeUploadRow[] }) {
  const shown = rows.slice(0, MAX_ROWS_SHOWN)
  const hidden = rows.length - shown.length

  return (
    <div className="space-y-2">
      <div className={TABLE_BOX_CLASS}>
        <AppGridTable gridId="employee-upload-rows" columns={UPLOAD_ROW_COLUMNS} className="table-fixed text-xs">
          <thead className="bg-slate-50 dark:bg-white/5">
            <tr>
              <AppGridTh column="code" className={`${HEAD_CLASS} w-24`}>Code</AppGridTh>
              <AppGridTh column="name" className={HEAD_CLASS}>Name</AppGridTh>
              <AppGridTh column="designation" className={HEAD_CLASS}>Designation</AppGridTh>
              <AppGridTh column="department" className={HEAD_CLASS}>Department</AppGridTh>
              <AppGridTh column="joining" className={`${HEAD_CLASS} w-24`}>Joining</AppGridTh>
              <AppGridTh column="active" className={`${HEAD_CLASS} w-16`}>Active</AppGridTh>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.row} className="border-t border-slate-200 dark:border-white/10">
                <td className={CELL_CLASS}>{row.employeeCode}</td>
                <td className={CELL_CLASS}>{row.employeeName}</td>
                <td className={CELL_CLASS}>{row.designation || "-"}</td>
                <td className={CELL_CLASS}>{row.department || "-"}</td>
                <td className={CELL_CLASS}>{row.joiningDate ? row.joiningDate.slice(0, 10) : "-"}</td>
                <td className={CELL_CLASS}>{row.isActive ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </AppGridTable>
      </div>
      {hidden > 0 ? <p className={NOTE_CLASS}>And {plural(hidden, "more row")}.</p> : null}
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

function EmployeeUploadBody({
  upload,
  canSave,
  onQuickAdd,
}: {
  upload: EmployeeUploadState
  canSave: boolean
  onQuickAdd: EmployeeUploadDialogProps["onQuickAdd"]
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
  const refused = !canSave || (upload.phase === "verified" && upload.forbidden)

  return (
    <>
      <p className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="size-4 shrink-0" />
        {rowCount === 1 ? "The 1 row is valid." : `All ${rowCount} rows are valid.`}
      </p>
      <p className={NOTE_CLASS}>The employees are added to the company selected in the top bar.</p>
      {refused ? <UploadAccessNotice /> : null}
      <RowsPreview rows={rows} />
    </>
  )
}

/** Step 1's answer (the missing records and problems, or all valid) and, for an organization admin, step 2: Save. */
export function EmployeeUploadDialog({
  upload,
  canSave,
  onQuickAdd,
  onPick,
  onVerify,
  onSave,
  onClose,
}: EmployeeUploadDialogProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)

  const saving = upload?.phase === "saving"
  const savable = saving || (upload?.phase === "verified" && canSave && !upload.forbidden)
  const adding =
    upload?.phase === "report" && Object.values(upload.quickAdds).some((quickAdd) => quickAdd.status === "saving")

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
                <DialogTitle>Employee upload report</DialogTitle>
                <DialogDescription className="break-words">{describe(upload)}</DialogDescription>
              </DialogHeader>
            </div>

            <ScrollArea className="min-h-0 flex-1" viewportClassName="max-h-[60dvh]">
              <div className="space-y-4 px-6 py-5">
                <EmployeeUploadBody upload={upload} canSave={canSave} onQuickAdd={onQuickAdd} />
              </div>
            </ScrollArea>

            <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
              <DialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
                <Button type="button" variant="outline" onClick={onClose} disabled={saving} className={`${BUTTON_CLASS} min-w-24`}>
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
                {savable ? (
                  <Button type="button" onClick={onSave} disabled={saving} className={`${BUTTON_CLASS} min-w-28`}>
                    {saving ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                    Save employees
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
