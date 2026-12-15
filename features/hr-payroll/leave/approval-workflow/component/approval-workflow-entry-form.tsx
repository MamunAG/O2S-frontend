"use client"

import { Plus, Trash2 } from "lucide-react"

import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppRowDragHandle, moveItem, useRowReorder } from "@/components/app-row-reorder"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { HR_FIELD_LABEL_CLASS } from "../../../shared/hr-form-dialog"
import { ConfigToggle, HrMasterDataDialog } from "../../../shared/hr-master-data-dialog"
import { settingText, type HrMasterDataFormProps } from "../../../shared/hr-master-data-page"

type Level = Record<string, unknown>
const GRID = "hr-leave-workflow-levels"
const APPROVER_TYPES = ["REPORTING_MANAGER", "DEPARTMENT_HEAD", "SECTION_HEAD", "HR", "SPECIFIC_USER", "ROLE", "DESIGNATION"].map((value) => ({
  value,
  label: value.replaceAll("_", " "),
}))
/** The approver types that name someone, and the setting that holds the id. */
const APPROVER_ID: Record<string, string> = { SPECIFIC_USER: "userId", ROLE: "roleId", DESIGNATION: "designationId" }
const FLAGS: Array<[string, string]> = [
  ["mandatory", "Mandatory"],
  ["allowSelfApproval", "Self approval"],
  ["canReject", "Reject"],
  ["canReturn", "Return"],
  ["notifications", "Notify"],
]
const COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 56, resizable: false },
  { id: "name", width: 170 },
  { id: "type", width: 170 },
  { id: "approver", width: 190 },
  { id: "minimum", width: 80 },
  ...FLAGS.map(([id]) => ({ id, width: 76, resizable: false })),
  { id: "actions", width: 40, resizable: false },
]
const TH = "border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold dark:border-white/10 dark:bg-white/5"
const TD = "border-b border-slate-200/70 px-1 py-1 align-top text-xs dark:border-white/10"

export const NEW_LEVEL = (number: number): Level => ({
  levelNumber: number,
  name: number === 1 ? "Reporting Manager" : `Level ${number}`,
  approverType: "REPORTING_MANAGER",
  minimumApprovals: 1,
  mandatory: true,
  allowSelfApproval: false,
  canReject: true,
  canReturn: true,
  notifications: true,
})

export function ApprovalWorkflowEntryForm({ form }: { form: HrMasterDataFormProps }) {
  const { values, onValuesChange } = form
  const busy = form.submitting || form.loading
  const levels = (Array.isArray(values.settings.levels) ? values.settings.levels : []) as Level[]
  // The level number is the row's place: dragging a row renumbers every level.
  const setLevels = (next: Level[]) =>
    onValuesChange({ ...values, settings: { ...values.settings, levels: next.map((level, row) => ({ ...level, levelNumber: row + 1 })) } })
  const update = (index: number, patch: Level) => setLevels(levels.map((level, row) => (row === index ? { ...level, ...patch } : level)))
  const ids = levels.map((_, index) => `level-${index}`)
  const reorder = useRowReorder({ ids, disabled: busy, onReorder: (from, to) => setLevels(moveItem(levels, from, to)) })
  return (
    <HrMasterDataDialog
      form={form}
      label="approval workflow"
      description="অনুমোদনের ধাপগুলো ক্রম অনুযায়ী সাজান (টেনে ক্রম বদলান)। নির্দিষ্ট ব্যবহারকারী, রোল বা পদবির ধাপে তার আইডি দিন।"
      codePlaceholder="STANDARD"
      namePlaceholder="Standard leave approval"
      wide
    >
      <div className="min-w-0 sm:col-span-2">
        <ConfigToggle label="Workflow in force" hint="বন্ধ করলে এই ধাপে কোনো আবেদন যাবে না।" checked={values.settings.active !== false} disabled={busy} onChange={(active) => onValuesChange({ ...values, settings: { ...values.settings, active } })} />
      </div>
      <div className="min-w-0 space-y-1 sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={HR_FIELD_LABEL_CLASS}>Approval levels *</p>
          <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={busy} onClick={() => setLevels([...levels, NEW_LEVEL(levels.length + 1)])}>
            <Plus className="size-3" />
            Add level
          </Button>
        </div>
        <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
          <AppGridTable gridId={GRID} columns={COLUMNS} className="w-full">
            <thead>
              <tr>
                <AppGridTh column="sl" className={TH}>Level</AppGridTh>
                <AppGridTh column="name" className={TH}>Name</AppGridTh>
                <AppGridTh column="type" className={TH}>Approver</AppGridTh>
                <AppGridTh column="approver" className={TH}>User / role / designation id</AppGridTh>
                <AppGridTh column="minimum" className={`${TH} text-right`}>Min.</AppGridTh>
                {FLAGS.map(([id, label]) => (
                  <AppGridTh key={id} column={id} className={TH}>{label}</AppGridTh>
                ))}
                <AppGridTh column="actions" className={TH}><span className="sr-only">Actions</span></AppGridTh>
              </tr>
            </thead>
            <tbody>
              {levels.map((level, index) => {
                const type = settingText(level.approverType) || "REPORTING_MANAGER"
                const idKey = APPROVER_ID[type]
                return (
                  <tr key={ids[index]} {...reorder.rowProps(ids[index])} className={reorder.rowClassName(ids[index])}>
                    <td className={TD}>
                      <div className="flex items-center gap-1 pt-1">
                        <AppRowDragHandle {...reorder.handleProps(ids[index], `Move level ${index + 1}`)} />
                        <span className="tabular-nums">{index + 1}</span>
                      </div>
                    </td>
                    <td className={TD}>
                      <Input value={settingText(level.name)} disabled={busy} className="h-7 text-xs" onChange={(event) => update(index, { name: event.target.value })} {...appGridCell(GRID, index, 0)} />
                    </td>
                    <td className={TD}>
                      <AppSelect value={type} onValueChange={(approverType) => update(index, { approverType })} options={APPROVER_TYPES} disabled={busy} triggerClassName="h-7 w-full text-xs" />
                    </td>
                    <td className={TD}>
                      {idKey ? (
                        <Input value={settingText(level[idKey])} placeholder={`${type.replaceAll("_", " ").toLowerCase()} id`} disabled={busy} className="h-7 font-mono text-xs" onChange={(event) => update(index, { [idKey]: event.target.value })} {...appGridCell(GRID, index, 1)} />
                      ) : (
                        <span className="block px-1 pt-1.5 text-[11px] text-slate-500">Not needed</span>
                      )}
                    </td>
                    <td className={TD}>
                      <Input type="number" inputMode="numeric" min={1} value={settingText(level.minimumApprovals) || "1"} disabled={busy} className="h-7 text-right text-xs" onChange={(event) => update(index, { minimumApprovals: Number(event.target.value) })} {...appGridCell(GRID, index, 2)} />
                    </td>
                    {FLAGS.map(([key, label]) => (
                      <td key={key} className={`${TD} text-center`}>
                        <Checkbox checked={Boolean(level[key])} disabled={busy} aria-label={label} className="mt-1.5" onCheckedChange={(checked) => update(index, { [key]: checked === true })} />
                      </td>
                    ))}
                    <td className={`${TD} sticky right-0 z-10 border-l bg-white px-0.5 dark:bg-slate-950`}>
                      <Button type="button" variant="ghost" size="icon" className="size-7 rounded-lg text-slate-500 hover:text-destructive" disabled={busy || levels.length === 1} aria-label={`Remove level ${index + 1}`} onClick={() => setLevels(levels.filter((_, row) => row !== index))}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </AppGridTable>
        </div>
      </div>
    </HrMasterDataDialog>
  )
}
