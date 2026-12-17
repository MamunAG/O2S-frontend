"use client"

// Approval Setup (menu "Approval Setup", /support/approval-setup): who approves each kind of document, level by level.
// Level 1 decides first, then 2, 3 ...; several approvers on one level = any one of them decides for it. Saved as the
// full list of a document type (replace-all on the API, reconciled by id): levels 1..20 without a gap, a user once per
// level, a new approver an active member of the organization.

import { useCallback, useMemo, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { FileText, Loader2, Plus, RotateCcw, ShieldCheck, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { AppActionButton } from "@/components/app-action-button"
import { AppCombobox, type AppComboboxLoadParams } from "@/components/app-combobox"
import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { ModulePageHeader } from "@/components/module-page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { parseStoredAuthUser } from "@/lib/auth-session"
import { cn } from "@/lib/utils"

import { fetchApprovalLevels, fetchSetupDocumentTypes, loadApproverOptions, saveApprovalLevels } from "../approvals.api"
import type { ApprovalLevelRow } from "../approvals.types"
import { APPROVALS_QUERY_KEY, endSessionOnAuthFailure, errorMessage, isAuthFailure, useApprovalsContext } from "../use-approvals"

const MENU_NAME = "Approval Setup"
const GRID_ID = "approval-setup-levels"
const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 py-0 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"
const TH = "border-b border-slate-200 px-2 py-1.5 text-left text-xs font-medium text-slate-600 dark:border-white/10 dark:text-slate-300"
const TD = "border-b border-slate-100 px-2 py-1 align-middle dark:border-white/5"
const CELL_INPUT = "h-7 w-full min-w-0 rounded-sm px-1.5 text-xs"

const COLUMNS: AppGridColumn[] = [
  { id: "level", width: 80 },
  { id: "approver", width: 260 },
  { id: "email", width: 220 },
  { id: "active", width: 70, resizable: false },
  { id: "remarks", width: 260 },
  { id: "actions", width: 40, resizable: false },
]

type Access = { canView: boolean; canCreate: boolean; canUpdate: boolean; canDelete: boolean }
const FULL_ACCESS: Access = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

type DraftRow = {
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

let clientSeq = 0
const nextClientId = () => `row-${++clientSeq}`

function toDraft(row: ApprovalLevelRow): DraftRow {
  return {
    clientId: row.id,
    id: row.id,
    levelNo: String(row.levelNo),
    userId: row.userId,
    userLabel: row.fullName?.trim() || row.userName || row.userId,
    email: row.email ?? "",
    isUserActive: row.isUserActive,
    isActive: row.isActive,
    remarks: row.remarks ?? "",
  }
}

/** Problems the API would refuse, said before the save (it checks them again). */
function problemsOf(rows: DraftRow[]) {
  const problems: string[] = []
  const levels = new Set<number>()
  const pairs = new Set<string>()
  rows.forEach((row, i) => {
    const level = Number(row.levelNo)
    if (!Number.isInteger(level) || level < 1 || level > 20) problems.push(`Row ${i + 1}: the level is a number from 1 to 20.`)
    else levels.add(level)
    if (!row.userId) problems.push(`Row ${i + 1}: choose the approver.`)
    const key = `${level}:${row.userId}`
    if (row.userId && pairs.has(key)) problems.push(`Row ${i + 1}: ${row.userLabel} is on level ${level} twice.`)
    pairs.add(key)
  })
  const sorted = [...levels].sort((a, b) => a - b)
  sorted.forEach((level, i) => {
    if (level !== i + 1) problems.push(`Levels run 1, 2, 3 … without a gap: level ${i + 1} has no approver.`)
  })
  return [...new Set(problems)]
}

export function ApprovalSetupWorkspace({ apiUrl }: { apiUrl: string }) {
  const client = useQueryClient()
  const { ctx, organizationId } = useApprovalsContext(apiUrl)
  const enabled = Boolean(organizationId)
  const [selectedType, setSelectedType] = useState("")
  const [draft, setDraft] = useState<{ type: string; rows: DraftRow[] } | null>(null)
  const [saving, setSaving] = useState(false)

  const access = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "setup-access", organizationId],
    enabled,
    queryFn: async (): Promise<Access> => {
      if (parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin") return FULL_ACCESS
      const token = window.localStorage.getItem("access_token")
      if (!token) throw new Error("Your session expired. Please sign in again.")
      return fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })
    },
  })
  const canView = Boolean(access.data?.canView)
  const canEdit = Boolean(access.data?.canUpdate)

  const types = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "setup-types", organizationId],
    queryFn: () => fetchSetupDocumentTypes(ctx),
    enabled: enabled && canView,
  })
  const documentType = selectedType || types.data?.[0]?.documentType || ""
  const typeInfo = types.data?.find((type) => type.documentType === documentType)

  const levels = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "setup-levels", organizationId, documentType],
    queryFn: () => fetchApprovalLevels(ctx, documentType),
    enabled: enabled && canView && Boolean(documentType),
  })

  const saved = useMemo(() => (levels.data ?? []).map(toDraft), [levels.data])
  const rows = draft?.type === documentType ? draft.rows : saved
  const dirty = draft?.type === documentType
  const problems = useMemo(() => problemsOf(rows), [rows])

  const setRows = useCallback(
    (update: (rows: DraftRow[]) => DraftRow[]) =>
      setDraft((current) => ({ type: documentType, rows: update(current?.type === documentType ? current.rows : saved) })),
    [documentType, saved],
  )
  const patch = (clientId: string, change: Partial<DraftRow>) =>
    setRows((list) => list.map((row) => (row.clientId === clientId ? { ...row, ...change } : row)))

  const addRow = (sameLevel: boolean) =>
    setRows((list) => {
      const top = list.reduce((max, row) => Math.max(max, Number(row.levelNo) || 0), 0)
      const level = sameLevel ? Math.max(top, 1) : top + 1
      return [
        ...list,
        { clientId: nextClientId(), id: "", levelNo: String(level), userId: "", userLabel: "", email: "", isUserActive: true, isActive: true, remarks: "" },
      ]
    })

  const loadUsers = useCallback((p: AppComboboxLoadParams) => loadApproverOptions(ctx, p), [ctx])

  const failure = access.error ?? types.error ?? levels.error

  async function save() {
    if (!documentType || problems.length) return
    setSaving(true)
    try {
      const body = [...rows]
        .sort((a, b) => Number(a.levelNo) - Number(b.levelNo))
        .map((row) => ({
          id: row.id || null,
          documentType,
          levelNo: Number(row.levelNo),
          userId: row.userId,
          isActive: row.isActive,
          remarks: row.remarks.trim() || null,
        }))
      await saveApprovalLevels(ctx, documentType, body)
      toast.success(`${typeInfo?.title ?? "The"} approval levels saved.`)
      setDraft(null)
      await client.invalidateQueries({ queryKey: [APPROVALS_QUERY_KEY] })
    } catch (error) {
      if (!endSessionOnAuthFailure(error)) toast.error(errorMessage(error, "Unable to save the approval levels."))
    } finally {
      setSaving(false)
    }
  }

  const levelCount = new Set(rows.map((row) => Number(row.levelNo)).filter((n) => n > 0)).size
  const badges = typeInfo ? [{ label: `${levelCount} level(s)`, variant: "secondary" as const }, { label: `${rows.length} approver(s)`, variant: "outline" as const }] : []

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className="min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4">
          <ModulePageHeader
            eyebrow="Identity & access"
            title="Approval Setup"
            description="প্রতিটি ডকুমেন্টের জন্য লেভেল অনুযায়ী কে অনুমোদন করবে তা ঠিক করুন।"
            badges={badges}
            onRefresh={() => void client.invalidateQueries({ queryKey: [APPROVALS_QUERY_KEY] })}
          />

          {failure && !isAuthFailure(failure) ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
              {errorMessage(failure, "Unable to load the approval setup.")}
            </div>
          ) : null}

          {access.data && !canView ? (
            <Card className={CARD_CLASS}>
              <CardContent className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-300">
                এই পেজ দেখার অনুমতি আপনার নেই (মেনু &quot;Approval Setup&quot;)।
              </CardContent>
            </Card>
          ) : null}

          {canView ? (
            <>
              <ScrollArea type="auto" className="w-full">
                <div role="tablist" aria-label="Document types" className="flex w-max gap-1 pb-3">
                  {(types.data ?? []).map((type) => (
                    <button
                      key={type.documentType}
                      type="button"
                      role="tab"
                      aria-selected={documentType === type.documentType}
                      onClick={(event) => {
                        setSelectedType(type.documentType)
                        event.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" })
                      }}
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition",
                        documentType === type.documentType
                          ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                          : "border-slate-200 bg-white/80 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300",
                      )}
                    >
                      <ShieldCheck className="size-3.5" aria-hidden />
                      {type.title}
                      <span
                        className={cn(
                          "rounded-full px-1.5 text-[11px] tabular-nums",
                          documentType === type.documentType ? "bg-white/20 dark:bg-slate-900/15" : "bg-slate-100 dark:bg-white/10",
                        )}
                        title={`${type.levelCount} level(s), ${type.approverCount} approver(s)`}
                      >
                        {type.levelCount}
                      </span>
                    </button>
                  ))}
                  {types.isLoading ? <Skeleton className="h-8 w-40 rounded-xl" /> : null}
                </div>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>

              <Card className={CARD_CLASS}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 px-3 py-2 dark:border-white/10">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-slate-950 dark:text-white">
                      {typeInfo ? `${typeInfo.title} approvers` : "Approvers"}
                    </h2>
                    {typeInfo ? (
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">Screen: {typeInfo.menuName}</p>
                    ) : null}
                  </div>
                  {canEdit ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={() => addRow(true)} disabled={!documentType}>
                        <Plus className="size-3" /> Add approver
                      </Button>
                      <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={() => addRow(false)} disabled={!documentType}>
                        <Plus className="size-3" /> Add level
                      </Button>
                    </div>
                  ) : null}
                </div>

                <CardContent className="space-y-2 px-3 py-3">
                  {levels.isLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <Skeleton key={i} className="h-8 rounded-lg" />
                      ))}
                    </div>
                  ) : rows.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-600 dark:border-white/10 dark:text-slate-300">
                      কোনো অনুমোদনকারী নেই: এই ডকুমেন্ট এখন অনুমোদনের জন্য পাঠানো যাবে না।{canEdit ? " “Add level” দিয়ে শুরু করুন।" : ""}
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
                          {rows.map((row, index) => (
                            <tr key={row.clientId}>
                              <td className={TD}>
                                {canEdit ? (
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
                                ) : (
                                  <span className="block text-right text-xs tabular-nums">{row.levelNo}</span>
                                )}
                              </td>
                              <td className={TD}>
                                {canEdit ? (
                                  <AppCombobox
                                    value={row.userId ? { value: row.userId, label: row.userLabel || row.userId, description: row.email } : null}
                                    onValueChange={(picked) => {
                                      patch(row.clientId, {
                                        userId: picked?.value ?? "",
                                        userLabel: picked?.label ?? "",
                                        email: picked?.description ?? "",
                                        isUserActive: true,
                                      })
                                    }}
                                    loadItems={loadUsers}
                                    placeholder="Choose a user"
                                    inputClassName={CELL_INPUT}
                                    itemClassName="py-1.5"
                                    inputProps={appGridCell(GRID_ID, index, 1)}
                                    renderItem={(item) => (
                                      <div className="min-w-0">
                                        <p className="truncate">{item.label}</p>
                                        {item.description ? (
                                          <p className="truncate text-[11px] font-normal text-slate-500">{item.description}</p>
                                        ) : null}
                                      </div>
                                    )}
                                  />
                                ) : (
                                  <span className="block truncate text-xs">{row.userLabel}</span>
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
                                  disabled={!canEdit}
                                  onCheckedChange={(checked) => patch(row.clientId, { isActive: checked === true })}
                                  aria-label={`Row ${index + 1} active`}
                                />
                              </td>
                              <td className={TD}>
                                {canEdit ? (
                                  <Input
                                    value={row.remarks}
                                    maxLength={500}
                                    onChange={(event) => patch(row.clientId, { remarks: event.target.value })}
                                    className={CELL_INPUT}
                                    aria-label={`Row ${index + 1} remarks`}
                                    {...appGridCell(GRID_ID, index, 2)}
                                  />
                                ) : (
                                  <span className="block truncate text-xs">{row.remarks || "-"}</span>
                                )}
                              </td>
                              <td className={cn(TD, "px-0.5 text-center")}>
                                {canEdit ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className="size-7 rounded-full text-red-600 hover:text-red-700"
                                    onClick={() => setRows((list) => list.filter((item) => item.clientId !== row.clientId))}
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
                    লেভেল ১ আগে সিদ্ধান্ত দেয়, তারপর ২, ৩ …; এক লেভেলে কয়েকজন থাকলে যেকোনো একজনের সিদ্ধান্তই যথেষ্ট। যে ডকুমেন্ট জমা দেয়
                    সে নিজের ডকুমেন্টে সিদ্ধান্ত দিতে পারে না। নিষ্ক্রিয় (Active বন্ধ) সারি গণ্য হয় না। পরিবর্তন শুধু নতুন ধাপে প্রযোজ্য, আগে
                    দেওয়া সিদ্ধান্ত বদলায় না।
                  </p>

                  {dirty && problems.length ? (
                    <ul className="list-disc space-y-0.5 rounded-lg border border-amber-200 bg-amber-50 py-1.5 pr-2 pl-6 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                      {problems.map((problem) => (
                        <li key={problem}>{problem}</li>
                      ))}
                    </ul>
                  ) : null}
                </CardContent>

                {canEdit ? (
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200/70 px-3 py-2 dark:border-white/10">
                    {dirty ? <Badge variant="outline" className="mr-auto rounded-full px-2 py-0 text-[11px]">Unsaved changes</Badge> : null}
                    <AppActionButton icon={<RotateCcw />} disabled={!dirty || saving} onClick={() => setDraft(null)}>
                      Discard
                    </AppActionButton>
                    <AppActionButton
                      variant="default"
                      icon={saving ? <Loader2 className="animate-spin" /> : <FileText />}
                      disabled={!dirty || saving || problems.length > 0}
                      onClick={() => void save()}
                    >
                      Save changes
                    </AppActionButton>
                  </div>
                ) : null}
              </Card>
            </>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  )
}
