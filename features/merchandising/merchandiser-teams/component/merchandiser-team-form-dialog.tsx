"use client"

import { useMemo, type Dispatch, type SetStateAction } from "react"
import { Crown, Plus, Trash2 } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import {
  APP_FORM_SECTION_BUTTON_CLASS,
  APP_FORM_SECTION_CARD_CLASS,
  APP_FORM_SECTION_HEADER_CLASS,
} from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  CELL_INPUT_CLASS,
  FIELD_CLASS,
  FIELD_INPUT_CLASS,
  FieldLabel,
  HEAD_CLASS,
  LINK_CLASS,
  PaymentEditorShell,
  PINNED_CELL_CLASS,
  PINNED_HEAD_CLASS,
  READ_ONLY_FIELD_CLASS,
  TD_CLASS,
  TEXT_CELL_CLASS,
} from "@/features/merchandising/payments/component/payment-common"
import { cn } from "@/lib/utils"

import {
  emptyBuyer,
  emptyMember,
  type BuyerValues,
  type UserOption,
  type MemberValues,
  type MerchandiserTeamFormInfo,
  type MerchandiserTeamFormValues,
} from "../merchandiser-team.types"
import { TeamStatusBadge } from "./active-merchandiser-teams-section"

const MEMBERS_GRID_ID = "merchandiser-team-members"
const BUYERS_GRID_ID = "merchandiser-team-buyers"
// A select needs a non-empty value for "no leader".
const NONE = "__none__"

const MEMBER_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 40 },
  { id: "user", width: 240 },
  { id: "details", width: 220 },
  { id: "responsibility", width: 220 },
  { id: "leader", width: 80 },
]

const BUYER_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 40 },
  { id: "buyer", width: 320 },
]

/** The dialog's pickers: users and buyers on no other live team (`teamId` = the team being edited). */
export type MerchandiserTeamLookups = {
  user: (params: AppComboboxLoadParams, teamId?: string) => Promise<AppComboboxLoadResult<UserOption>>
  buyer: (params: AppComboboxLoadParams, teamId?: string) => Promise<AppComboboxLoadResult<AppComboboxOption>>
}

export function MerchandiserTeamFormDialog({
  open,
  mode,
  readOnly: lockedByRecord,
  onAddNew,
  onEdit,
  loading,
  submitting,
  values,
  info,
  errors,
  lookups,
  onValuesChange,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  /** "view": the stored record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** A user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: MerchandiserTeamFormValues
  info: MerchandiserTeamFormInfo | null
  errors: string[]
  lookups: MerchandiserTeamLookups
  onValuesChange: Dispatch<SetStateAction<MerchandiserTeamFormValues>>
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const isEdit = mode !== "create"
  // R32: view mode shows the record as when it is locked; Edit opens it, unless it is locked (then its reason shows).
  const viewing = mode === "view"
  const readOnly = lockedByRecord || viewing
  const teamId = isEdit ? info?.id : undefined
  const { user, buyer } = lookups
  const loadUsers = useMemo(() => (params: AppComboboxLoadParams) => user(params, teamId), [user, teamId])
  const loadBuyers = useMemo(() => (params: AppComboboxLoadParams) => buyer(params, teamId), [buyer, teamId])

  const update = <K extends keyof MerchandiserTeamFormValues>(key: K, value: MerchandiserTeamFormValues[K]) =>
    onValuesChange((current) => ({ ...current, [key]: value }))

  function updateMember(key: string, patch: Partial<MemberValues>) {
    onValuesChange((current) => ({ ...current, members: current.members.map((row) => (row.key === key ? { ...row, ...patch } : row)) }))
  }

  function updateBuyer(key: string, patch: Partial<BuyerValues>) {
    onValuesChange((current) => ({ ...current, buyers: current.buyers.map((row) => (row.key === key ? { ...row, ...patch } : row)) }))
  }

  function removeCell(label: string, onRemove: () => void) {
    return (
      <td className={PINNED_CELL_CLASS}>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="size-6 rounded-full text-slate-500 hover:text-red-600"
          aria-label={label}
          title={label}
          onClick={onRemove}
        >
          <Trash2 className="size-3" />
        </Button>
      </td>
    )
  }

  const pickedMembers = values.members.filter((member) => member.user)
  const leaderOptions = [
    { value: NONE, label: "No leader" },
    ...pickedMembers.map((member) => ({ value: member.user?.value ?? "", label: member.user?.label ?? "" })),
  ]
  const leaderLabel = pickedMembers.find((member) => member.user?.value === values.teamLeaderId)?.user?.label ?? ""
  const memberColumns: AppGridColumn[] = readOnly ? MEMBER_COLUMNS : [...MEMBER_COLUMNS, { id: "actions", width: 40, resizable: false }]
  const buyerColumns: AppGridColumn[] = readOnly ? BUYER_COLUMNS : [...BUYER_COLUMNS, { id: "actions", width: 40, resizable: false }]

  const title = !isEdit ? "New merchandiser team" : readOnly ? `Merchandiser team ${values.name}` : `Edit merchandiser team ${values.name}`
  const description = !isEdit
    ? "টিমের নাম দিন, টিমের মার্চেন্ডাইজারদের (এমপ্লয়ি) আর টিম যে বায়ারদের কাজ দেখে তাদের যোগ করুন; সদস্যদের একজনকে টিম লিডার বাছুন। একজন এমপ্লয়ি বা একটি বায়ার একটি টিমেই থাকতে পারে। বায়ারের সব জব তার টিমের ধরা হয়।"
    : readOnly
      ? "এই টিম শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : "নাম, সদস্য, লিডার ও বায়ার বদলানো যাবে। একটি বায়ার অন্য টিমে সরালে তার জবগুলোও সেই টিমে দেখাবে।"

  return (
    <PaymentEditorShell
      open={open}
      title={title}
      description={description}
      errors={errors}
      loading={loading}
      readOnly={readOnly}
      submitting={submitting}
      isEdit={isEdit}
      footerNote={
        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
          {pickedMembers.length} member(s) · {values.buyers.filter((row) => row.buyer).length} buyer(s)
        </Badge>
      }
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      view={viewing && onEdit ? { onAddNew, onEdit, editBlockedReason: lockedByRecord ? description : "" } : undefined}
    >
      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Team</CardTitle>
            {isEdit ? <TeamStatusBadge isActive={values.isActive} /> : null}
          </div>
        </CardHeader>
        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
          <div className={FIELD_CLASS}>
            <FieldLabel required>Team Name</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS} title={values.name}>{values.name || "-"}</p>
            ) : (
              <Input value={values.name} maxLength={100} onChange={(event) => update("name", event.target.value)} className={FIELD_INPUT_CLASS} />
            )}
          </div>
          <div className={FIELD_CLASS}>
            <FieldLabel>Team Leader</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS} title={leaderLabel}>{leaderLabel || "-"}</p>
            ) : (
              <AppSelect
                value={values.teamLeaderId && leaderLabel ? values.teamLeaderId : NONE}
                options={leaderOptions}
                onValueChange={(value) => update("teamLeaderId", value === NONE ? "" : value)}
                triggerClassName={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
            <FieldLabel>Description</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS} title={values.description}>{values.description || "-"}</p>
            ) : (
              <Input
                value={values.description}
                maxLength={500}
                placeholder="Knit tops for EU buyers ..."
                onChange={(event) => update("description", event.target.value)}
                className={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          <div className={FIELD_CLASS}>
            <FieldLabel>Status</FieldLabel>
            <div className="flex h-7 items-center gap-2">
              <Switch checked={values.isActive} disabled={readOnly} onCheckedChange={(checked) => update("isActive", checked)} aria-label="Active" />
              <span className="text-xs text-slate-600 dark:text-slate-300">{values.isActive ? "Active" : "Inactive"}</span>
            </div>
          </div>
          {readOnly ? null : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:col-span-2 xl:col-span-3">
              লিডার বাছতে আগে তাকে Members-এ যোগ করুন। Inactive টিমও তার বায়ার ও সদস্যদের ধরে রাখে; ছেড়ে দিতে টিম ডিলিট করুন।
            </p>
          )}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Members</CardTitle>
            <AppListPageLink href="/iam/identity/user-setup" label="user" className={LINK_CLASS} />
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {pickedMembers.length}
            </Badge>
          </div>
          {readOnly ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={APP_FORM_SECTION_BUTTON_CLASS}
              onClick={() => onValuesChange((current) => ({ ...current, members: [...current.members, emptyMember()] }))}
            >
              <Plus className="size-3" />
              Add member
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-1 px-3 py-3 sm:px-4">
          {values.members.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly ? "No members." : "Use Add member for each merchandiser in the team."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={MEMBERS_GRID_ID} columns={memberColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="user" className="px-2 py-2">User</AppGridTh>
                    <AppGridTh column="details" className="px-2 py-2">Login · Email</AppGridTh>
                    <AppGridTh column="responsibility" className="px-2 py-2">Responsibility</AppGridTh>
                    <AppGridTh column="leader" className="px-2 py-2 text-center">Leader</AppGridTh>
                    {readOnly ? null : (
                      <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                        <span className="sr-only">Actions</span>
                      </AppGridTh>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {values.members.map((row, index) => {
                    const isLeader = Boolean(row.user && row.user.value === values.teamLeaderId)
                    return (
                      <tr key={row.key} className="bg-white dark:bg-transparent">
                        <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                        {readOnly ? (
                          <td className={TEXT_CELL_CLASS} title={row.user?.label}>{row.user?.label || "-"}</td>
                        ) : (
                          <td className="px-1 py-1">
                            <AppCombobox<UserOption>
                              value={row.user}
                              onValueChange={(option) =>
                                updateMember(row.key, { user: option, details: option?.description ?? "" })
                              }
                              loadItems={loadUsers}
                              initialLimit={20}
                              searchLimit={20}
                              placeholder="Search user"
                              emptyMessage="No active user off another team matches."
                              showClear={Boolean(row.user)}
                              inputProps={{ "aria-label": "User", ...appGridCell(MEMBERS_GRID_ID, index, 0) }}
                              inputClassName={CELL_INPUT_CLASS}
                            />
                          </td>
                        )}
                        <td className={cn(TEXT_CELL_CLASS, "text-slate-500 dark:text-slate-400")} title={row.details}>{row.details || "-"}</td>
                        {readOnly ? (
                          <td className={TEXT_CELL_CLASS} title={row.responsibility}>{row.responsibility || "-"}</td>
                        ) : (
                          <td className="px-1 py-1">
                            <Input
                              value={row.responsibility}
                              maxLength={150}
                              placeholder="Sampling, costing ..."
                              aria-label="Responsibility"
                              {...appGridCell(MEMBERS_GRID_ID, index, 1)}
                              onChange={(event) => updateMember(row.key, { responsibility: event.target.value })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                        )}
                        <td className={cn(TD_CLASS, "text-center")}>
                          {readOnly || !row.user ? (
                            isLeader ? <Crown className="mx-auto size-3.5 text-amber-500" aria-label="Team leader" /> : null
                          ) : (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className={cn("size-6 rounded-full", isLeader ? "text-amber-500" : "text-slate-300 hover:text-amber-500 dark:text-slate-600")}
                              aria-pressed={isLeader}
                              aria-label={isLeader ? "Team leader" : "Make team leader"}
                              title={isLeader ? "Team leader (click to clear)" : "Make team leader"}
                              onClick={() => update("teamLeaderId", isLeader ? "" : (row.user?.value ?? ""))}
                            >
                              <Crown className="size-3.5" />
                            </Button>
                          )}
                        </td>
                        {readOnly
                          ? null
                          : removeCell("Remove member", () =>
                              onValuesChange((current) => ({
                                ...current,
                                teamLeaderId: row.user?.value === current.teamLeaderId ? "" : current.teamLeaderId,
                                members: current.members.filter((item) => item.key !== row.key),
                              })),
                            )}
                      </tr>
                    )
                  })}
                </tbody>
              </AppGridTable>
            </div>
          )}
          {readOnly ? null : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              শুধু আপনার কোম্পানিগুলোর সক্রিয় এমপ্লয়ি, যারা অন্য কোনো টিমে নেই, তালিকায় আসে। মুকুট চিহ্নে ক্লিক করলে সেই সদস্য টিম লিডার হবে।
            </p>
          )}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Buyers</CardTitle>
            <AppListPageLink href="/merchandising/masters/buyers" label="buyer" className={LINK_CLASS} />
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {values.buyers.filter((row) => row.buyer).length}
            </Badge>
          </div>
          {readOnly ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={APP_FORM_SECTION_BUTTON_CLASS}
              onClick={() => onValuesChange((current) => ({ ...current, buyers: [...current.buyers, emptyBuyer()] }))}
            >
              <Plus className="size-3" />
              Add buyer
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-1 px-3 py-3 sm:px-4">
          {values.buyers.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly ? "No buyers." : "Use Add buyer for each buyer this team handles."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={BUYERS_GRID_ID} columns={buyerColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="buyer" className="px-2 py-2">Buyer</AppGridTh>
                    {readOnly ? null : (
                      <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                        <span className="sr-only">Actions</span>
                      </AppGridTh>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {values.buyers.map((row, index) => (
                    <tr key={row.key} className="bg-white dark:bg-transparent">
                      <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                      {readOnly ? (
                        <td className={TEXT_CELL_CLASS} title={row.buyer?.label}>{row.buyer?.label || "-"}</td>
                      ) : (
                        <>
                          <td className="px-1 py-1">
                            <AppCombobox
                              value={row.buyer}
                              onValueChange={(option) => updateBuyer(row.key, { buyer: option })}
                              loadItems={loadBuyers}
                              initialLimit={20}
                              searchLimit={20}
                              placeholder="Search buyer"
                              emptyMessage="No active buyer off another team matches."
                              showClear={Boolean(row.buyer)}
                              inputProps={{ "aria-label": "Buyer", ...appGridCell(BUYERS_GRID_ID, index, 0) }}
                              inputClassName={CELL_INPUT_CLASS}
                            />
                          </td>
                          {removeCell("Remove buyer", () =>
                            onValuesChange((current) => ({ ...current, buyers: current.buyers.filter((item) => item.key !== row.key) })),
                          )}
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </AppGridTable>
            </div>
          )}
          {readOnly ? null : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              অন্য কোনো টিমে নেই এমন সক্রিয় বায়ার তালিকায় আসে। Job Entry ও Merchandising Dashboard-এ টিম দিয়ে ফিল্টার করলে এই বায়ারদের জব দেখাবে।
            </p>
          )}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <CardTitle className="text-sm">Remarks</CardTitle>
        </CardHeader>
        <CardContent className="px-3 pb-2 sm:px-4">
          {readOnly ? (
            <p className="min-h-7 text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.remarks || "-"}</p>
          ) : (
            <Textarea value={values.remarks} rows={3} maxLength={1000} onChange={(event) => update("remarks", event.target.value)} className="min-h-16 text-xs" />
          )}
        </CardContent>
      </Card>
    </PaymentEditorShell>
  )
}
