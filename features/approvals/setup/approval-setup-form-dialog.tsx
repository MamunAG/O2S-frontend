"use client"

// One Approval Setup, master + detail: the master is the document type and the user whose documents the chain
// approves (empty = all users, the default chain the others fall back to), the details its levels and approvers.
// Level 1 decides first, then 2, 3 …; several approvers on a level = any one of them decides. Saved whole (the API
// reconciles the levels by id): levels 1..20 without a gap, an approver once per level, never the chain's own user.

import { useCallback, useMemo } from "react"
import { FileText, Loader2, Plus, Trash2 } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams } from "@/components/app-combobox"
import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import { loadApproverOptions, type ApiContext, type ApprovalSetupPayload } from "../approvals.api"
import type { ApprovalDocumentType, ApprovalSetup } from "../approvals.types"

const GRID_ID = "approval-setup-levels"
const TH = "border-b border-slate-200 px-2 py-1.5 text-left text-xs font-medium text-slate-600 dark:border-white/10 dark:text-slate-300"
const TD = "border-b border-slate-100 px-2 py-1 align-middle dark:border-white/5"
const CELL_INPUT = "h-7 w-full min-w-0 rounded-sm px-1.5 text-xs"
const FIELD_INPUT = "h-7 w-full min-w-0 rounded-md px-2 text-xs"
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"

const COLUMNS: AppGridColumn[] = [
  { id: "level", width: 80 },
  { id: "approver", width: 260 },
  { id: "email", width: 200 },
  { id: "active", width: 70, resizable: false },
  { id: "remarks", width: 240 },
  { id: "actions", width: 40, resizable: false },
]

export type SetupLevelDraft = {
  clientId: string
  id: string
  levelNo: string
  userId: string
  userLabel: string
  email: string
  isUserActive: boolean
  isActive: boolean
  remarks: string
}

export type SetupDraft = {
  documentType: string
  userId: string
  userLabel: string
  userEmail: string
  isActive: boolean
  remarks: string
  levels: SetupLevelDraft[]
}

let clientSeq = 0
export const nextLevelClientId = () => `level-${++clientSeq}`

const userLabelOf = (row: { fullName?: string | null; userName?: string | null; userId?: string | null }) =>
  row.fullName?.trim() || row.userName || row.userId || ""

export function emptySetupDraft(documentType: string): SetupDraft {
  return {
    documentType,
    userId: "",
    userLabel: "",
    userEmail: "",
    isActive: true,
    remarks: "",
    levels: [{ clientId: nextLevelClientId(), id: "", levelNo: "1", userId: "", userLabel: "", email: "", isUserActive: true, isActive: true, remarks: "" }],
  }
}

export function setupDraftOf(setup: ApprovalSetup): SetupDraft {
  return {
    documentType: setup.documentType,
    userId: setup.userId ?? "",
    userLabel: setup.userId ? userLabelOf(setup) : "",
    userEmail: setup.email ?? "",
    isActive: setup.isActive,
    remarks: setup.remarks ?? "",
    levels: [...setup.levels]
      .sort((a, b) => a.levelNo - b.levelNo)
      .map((level) => ({
        clientId: level.id || nextLevelClientId(),
        id: level.id ?? "",
        levelNo: String(level.levelNo),
        userId: level.userId,
        userLabel: userLabelOf(level),
        email: level.email ?? "",
        isUserActive: level.isUserActive !== false,
        isActive: level.isActive,
        remarks: level.remarks ?? "",
      })),
  }
}

export function setupPayloadOf(draft: SetupDraft): ApprovalSetupPayload {
  return {
    documentType: draft.documentType,
    userId: draft.userId || null,
    isActive: draft.isActive,
    remarks: draft.remarks.trim() || null,
    levels: [...draft.levels]
      .sort((a, b) => Number(a.levelNo) - Number(b.levelNo))
      .map((level) => ({
        id: level.id || null,
        levelNo: Number(level.levelNo),
        userId: level.userId,
        isActive: level.isActive,
        remarks: level.remarks.trim() || null,
      })),
  }
}

/** What the API would refuse, said before the save (it checks again). */
export function setupProblemsOf(draft: SetupDraft) {
  const problems: string[] = []
  if (!draft.documentType) problems.push("Choose the document type.")
  if (draft.levels.length === 0) problems.push("Add at least one level with an approver.")
  const levels = new Set<number>()
  const pairs = new Set<string>()
  draft.levels.forEach((row, i) => {
    const level = Number(row.levelNo)
    if (!Number.isInteger(level) || level < 1 || level > 20) problems.push(`Row ${i + 1}: the level is a number from 1 to 20.`)
    else levels.add(level)
    if (!row.userId) problems.push(`Row ${i + 1}: choose the approver.`)
    else if (draft.userId && row.userId === draft.userId) problems.push(`Row ${i + 1}: ${row.userLabel} cannot approve their own documents.`)
    const key = `${level}:${row.userId}`
    if (row.userId && pairs.has(key)) problems.push(`Row ${i + 1}: ${row.userLabel} is on level ${level} twice.`)
    pairs.add(key)
  })
  ;[...levels]
    .sort((a, b) => a - b)
    .forEach((level, i) => {
      if (level !== i + 1) problems.push(`Levels run 1, 2, 3 … without a gap: level ${i + 1} has no approver.`)
    })
  return [...new Set(problems)]
}

function FieldLabel({ children, required = false }: { children: React.ReactNode; required?: boolean }) {
  return (
    <span className="block text-sm font-medium">
      {children}
      {required ? <span className="text-destructive"> *</span> : null}
    </span>
  )
}

function UserItem({ label, description }: { label: string; description?: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate">{label}</p>
      {description ? <p className="truncate text-[11px] font-normal text-slate-500">{description}</p> : null}
    </div>
  )
}

export function ApprovalSetupFormDialog({
  open,
  mode,
  ctx,
  types,
  draft,
  loading,
  submitting,
  error,
  readOnly: lockedByRecord,
  view,
  onDraftChange,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  mode: "create" | "edit" | "view"
  /** R32: the saved setup, read only, with Add New and Edit beside Close. */
  view?: { onAddNew?: () => void; onEdit: () => void }
  ctx: ApiContext
  types: ApprovalDocumentType[]
  draft: SetupDraft
  loading: boolean
  submitting: boolean
  error: string
  readOnly: boolean
  onDraftChange: (draft: SetupDraft) => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const problems = useMemo(() => setupProblemsOf(draft), [draft])
  const loadUsers = useCallback((p: AppComboboxLoadParams) => loadApproverOptions(ctx, p), [ctx])
  const typeTitle = types.find((type) => type.documentType === draft.documentType)?.title ?? draft.documentType

  const set = (change: Partial<SetupDraft>) => onDraftChange({ ...draft, ...change })
  const setLevels = (update: (levels: SetupLevelDraft[]) => SetupLevelDraft[]) => onDraftChange({ ...draft, levels: update(draft.levels) })
  const patch = (clientId: string, change: Partial<SetupLevelDraft>) =>
    setLevels((list) => list.map((row) => (row.clientId === clientId ? { ...row, ...change } : row)))
  const addRow = (sameLevel: boolean) =>
    setLevels((list) => {
      const top = list.reduce((max, row) => Math.max(max, Number(row.levelNo) || 0), 0)
      const level = sameLevel ? Math.max(top, 1) : top + 1
      return [
        ...list,
        { clientId: nextLevelClientId(), id: "", levelNo: String(level), userId: "", userLabel: "", email: "", isUserActive: true, isActive: true, remarks: "" },
      ]
    })

  // R32: view mode (after a save) is read only, as a setup the user may not change.
  const readOnly = lockedByRecord || Boolean(view)
  const title = readOnly ? "Approval setup" : mode === "create" ? "New approval setup" : "Edit approval setup"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-4xl">
        <form
          className="flex max-h-[95dvh] flex-col sm:max-h-[calc(100vh-2rem)]"
          onSubmit={(event) => {
            event.preventDefault()
            if (!readOnly && !problems.length) onSubmit()
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{view && !lockedByRecord ? APP_RECORD_VIEW_DESCRIPTION : <>ডকুমেন্টের ধরন আর যার ডকুমেন্ট (খালি = সবার), তারপর লেভেল অনুযায়ী অনুমোদনকারী।</>}</DialogDescription>
            </DialogHeader>
            {error ? (
              <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </div>
            ) : null}
          </div>

          <ScrollArea
            className="min-h-0 w-full min-w-0 max-w-full flex-1"
            viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
          >
            {loading ? (
              <div className="space-y-2 px-6 py-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 rounded-lg" />
                ))}
              </div>
            ) : (
              <div className="space-y-4 px-6 py-4">
                <div className="grid gap-x-3 gap-y-1.5 sm:grid-cols-2">
                  <div className="min-w-0 space-y-0.5">
                    <FieldLabel required>Document type</FieldLabel>
                    <Select value={draft.documentType} onValueChange={(documentType) => set({ documentType })} disabled={readOnly || mode !== "create"}>
                      <SelectTrigger className={cn(FIELD_INPUT, "w-full")} aria-label="Document type">
                        <SelectValue placeholder="Choose a document type" />
                      </SelectTrigger>
                      <SelectContent>
                        {types.map((type) => (
                          <SelectItem key={type.documentType} value={type.documentType} className="text-xs">
                            {type.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1">
                      <FieldLabel>User (whose documents)</FieldLabel>
                      <AppListPageLink href="/iam/identity/users" label="user" />
                    </div>
                    <AppCombobox
                      value={draft.userId ? { value: draft.userId, label: draft.userLabel || draft.userId, description: draft.userEmail } : null}
                      onValueChange={(picked) =>
                        set({ userId: picked?.value ?? "", userLabel: picked?.label ?? "", userEmail: picked?.description ?? "" })
                      }
                      loadItems={loadUsers}
                      placeholder="All users (default)"
                      disabled={readOnly}
                      inputClassName={FIELD_INPUT}
                      renderItem={(item) => <UserItem label={item.label} description={item.description} />}
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {draft.userId
                        ? "শুধু এই ইউজারের জমা দেওয়া ডকুমেন্ট এই চেইনে যাবে।"
                        : "খালি রাখলে: সব ইউজারের ডিফল্ট চেইন — যার নিজের চেইন নেই তার ডকুমেন্ট এখানে যাবে।"}
                    </p>
                  </div>
                  <div className="min-w-0 space-y-0.5 sm:col-span-2">
                    <FieldLabel>Remarks</FieldLabel>
                    <Textarea
                      value={draft.remarks}
                      maxLength={500}
                      rows={2}
                      readOnly={readOnly}
                      onChange={(event) => set({ remarks: event.target.value })}
                      className="min-h-0 text-xs"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 sm:col-span-2 dark:border-white/10 dark:bg-white/3">
                    <div className="min-w-0 space-y-0.5">
                      <FieldLabel>Active</FieldLabel>
                      <p className="text-xs text-slate-500 dark:text-slate-400">নিষ্ক্রিয় চেইন গণ্য হয় না: ইউজারের ডকুমেন্ট তখন ডিফল্ট চেইনে যায়।</p>
                    </div>
                    <Switch checked={draft.isActive} onCheckedChange={(isActive) => set({ isActive })} disabled={readOnly} />
                  </div>
                </div>

                <section className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Levels &amp; approvers{typeTitle ? ` · ${typeTitle}` : ""}
                    </h3>
                    {!readOnly ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={() => addRow(true)}>
                          <Plus className="size-3" /> Add approver
                        </Button>
                        <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={() => addRow(false)}>
                          <Plus className="size-3" /> Add level
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {draft.levels.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-600 dark:border-white/10 dark:text-slate-300">
                      কোনো অনুমোদনকারী নেই। “Add level” দিয়ে শুরু করুন।
                    </div>
                  ) : (
                    <div className="overflow-x-auto [contain:inline-size]">
                      <AppGridTable gridId={GRID_ID} columns={COLUMNS} className="border-collapse">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-white/5">
                            <AppGridTh column="level" className={TH}>Level</AppGridTh>
                            <AppGridTh column="approver" className={TH}>Approver</AppGridTh>
                            <AppGridTh column="email" className={TH}>Email</AppGridTh>
                            <AppGridTh column="active" className={cn(TH, "text-center")}>Active</AppGridTh>
                            <AppGridTh column="remarks" className={TH}>Remarks</AppGridTh>
                            <AppGridTh column="actions" className={TH}>
                              <span className="sr-only">Actions</span>
                            </AppGridTh>
                          </tr>
                        </thead>
                        <tbody>
                          {draft.levels.map((row, index) => (
                            <tr key={row.clientId}>
                              <td className={TD}>
                                {readOnly ? (
                                  <span className="block text-right text-xs tabular-nums">{row.levelNo}</span>
                                ) : (
                                  <Input
                                    type="number"
                                    inputMode="numeric"
                                    min={1}
                                    max={20}
                                    value={row.levelNo}
                                    onChange={(event) => patch(row.clientId, { levelNo: event.target.value })}
                                    className={cn(CELL_INPUT, "text-right tabular-nums")}
                                    aria-label={`Row ${index + 1} level`}
                                    {...appGridCell(GRID_ID, index, 0)}
                                  />
                                )}
                              </td>
                              <td className={TD}>
                                {readOnly ? (
                                  <span className="block truncate text-xs">{row.userLabel}</span>
                                ) : (
                                  <AppCombobox
                                    value={row.userId ? { value: row.userId, label: row.userLabel || row.userId, description: row.email } : null}
                                    onValueChange={(picked) =>
                                      patch(row.clientId, {
                                        userId: picked?.value ?? "",
                                        userLabel: picked?.label ?? "",
                                        email: picked?.description ?? "",
                                        isUserActive: true,
                                      })
                                    }
                                    loadItems={loadUsers}
                                    placeholder="Choose a user"
                                    inputClassName={CELL_INPUT}
                                    itemClassName="py-1.5"
                                    inputProps={appGridCell(GRID_ID, index, 1)}
                                    renderItem={(item) => <UserItem label={item.label} description={item.description} />}
                                  />
                                )}
                                {!row.isUserActive ? (
                                  <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">এই ইউজার আর সক্রিয় নন।</p>
                                ) : null}
                              </td>
                              <td className={cn(TD, "text-xs text-slate-600 dark:text-slate-300")}>
                                <span className="block truncate" title={row.email}>
                                  {row.email || "-"}
                                </span>
                              </td>
                              <td className={cn(TD, "text-center")}>
                                <Checkbox
                                  checked={row.isActive}
                                  disabled={readOnly}
                                  onCheckedChange={(checked) => patch(row.clientId, { isActive: checked === true })}
                                  aria-label={`Row ${index + 1} active`}
                                />
                              </td>
                              <td className={TD}>
                                {readOnly ? (
                                  <span className="block truncate text-xs">{row.remarks || "-"}</span>
                                ) : (
                                  <Input
                                    value={row.remarks}
                                    maxLength={500}
                                    onChange={(event) => patch(row.clientId, { remarks: event.target.value })}
                                    className={CELL_INPUT}
                                    aria-label={`Row ${index + 1} remarks`}
                                    {...appGridCell(GRID_ID, index, 2)}
                                  />
                                )}
                              </td>
                              <td className={cn(TD, "sticky right-0 z-10 border-l border-slate-200/70 bg-white px-0.5 text-center dark:border-white/10 dark:bg-slate-950")}>
                                {!readOnly ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className="size-7 rounded-full text-red-600 hover:text-red-700"
                                    onClick={() => setLevels((list) => list.filter((item) => item.clientId !== row.clientId))}
                                  >
                                    <Trash2 className="size-3.5" />
                                    <span className="sr-only">Remove row {index + 1}</span>
                                  </Button>
                                ) : null}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </AppGridTable>
                    </div>
                  )}

                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    লেভেল ১ আগে সিদ্ধান্ত দেয়, তারপর ২, ৩ …; এক লেভেলে কয়েকজন থাকলে যেকোনো একজনের সিদ্ধান্তই যথেষ্ট। কেউ নিজের ডকুমেন্টে সিদ্ধান্ত দিতে
                    পারে না। নিষ্ক্রিয় সারি গণ্য হয় না। পরিবর্তন পরের সিদ্ধান্ত থেকে প্রযোজ্য, আগে দেওয়া সিদ্ধান্ত বদলায় না।
                  </p>

                  {!readOnly && problems.length ? (
                    <ul className="list-disc space-y-0.5 rounded-lg border border-amber-200 bg-amber-50 py-1.5 pr-2 pl-6 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                      {problems.map((problem) => (
                        <li key={problem}>{problem}</li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              </div>
            )}
          </ScrollArea>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="sm:items-center">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className={CANCEL_BUTTON_CLASS}>
                {readOnly ? "Close" : "Cancel"}
              </Button>
              {view ? (
                <AppRecordViewActions
                  onAddNew={view.onAddNew}
                  onEdit={view.onEdit}
                  editBlockedReason={lockedByRecord ? "You do not have permission to update approval setups." : ""}
                  disabled={loading}
                  addNewClassName={CANCEL_BUTTON_CLASS}
                  editClassName={SAVE_BUTTON_CLASS}
                />
              ) : !readOnly ? (
                <Button type="submit" disabled={loading || submitting || problems.length > 0} className={SAVE_BUTTON_CLASS}>
                  {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                  {mode === "create" ? "Save setup" : "Save changes"}
                </Button>
              ) : null}
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
