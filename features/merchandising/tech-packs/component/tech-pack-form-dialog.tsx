"use client"

import { useEffect, useId, useState, type Dispatch, type SetStateAction } from "react"
import { CheckCircle2, FileDown, FileSpreadsheet, Loader2, Plus, Trash2, Wand2 } from "lucide-react"
import { toast } from "sonner"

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
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { LcFileField, type LcFileHandlers } from "@/features/merchandising/export-lcs/component/lc-common"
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
  ReadOnlyField,
  TD_CLASS,
  TEXT_CELL_CLASS,
} from "@/features/merchandising/payments/component/payment-common"
import { cn } from "@/lib/utils"

import type { TechPackPomOption } from "../tech-pack.api"
import {
  emptyFile,
  emptyPom,
  fileTypeLabel,
  formatDay,
  gradeFromBase,
  TECH_PACK_FILE_TYPES,
  TECH_PACK_UNITS,
  toleranceText,
  unitLabel,
  type TechPackFileValues,
  type TechPackFormInfo,
  type TechPackFormValues,
  type TechPackPomValues,
  type TechPackSize,
} from "../tech-pack.types"
import { TechPackStatusBadge } from "./active-tech-packs-section"

type OptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const POMS_GRID_ID = "tech-pack-poms"
const FILES_GRID_ID = "tech-pack-files"
// A select needs a non-empty value for "no base size".
const NONE = "__none__"

const FILE_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 40 },
  { id: "type", width: 160 },
  { id: "file", width: 240 },
  { id: "description", width: 240 },
  { id: "added", width: 170 },
]

/** The dialog's pickers and the point-of-measure suggestions. */
export type TechPackLookups = {
  style: OptionLoader
  styleSizes: (styleId: string) => Promise<TechPackSize[]>
  pomOptions: () => Promise<TechPackPomOption[]>
}

/** The stored tech pack's steps, shown in the first section's header (edit mode only). */
export type TechPackActions = {
  onApprove?: () => void
  onPdf?: () => void
  onExcel?: () => void
  downloading?: "pdf" | "excel" | null
}

export function TechPackFormDialog({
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
  files,
  actions,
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
  values: TechPackFormValues
  info: TechPackFormInfo | null
  errors: string[]
  lookups: TechPackLookups
  files: LcFileHandlers
  actions: TechPackActions
  onValuesChange: Dispatch<SetStateAction<TechPackFormValues>>
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const isEdit = mode !== "create"
  // R32: view mode shows the record as when it is locked; Edit opens it, unless it is locked (then its reason shows).
  const viewing = mode === "view"
  const readOnly = lockedByRecord || viewing
  const datalistId = useId()
  const { pomOptions: loadPomOptions } = lookups

  // The points of measure offered while typing (the usual ones first): read once per opened dialog.
  const [pomOptions, setPomOptions] = useState<TechPackPomOption[]>([])
  useEffect(() => {
    if (!open || readOnly) return
    let cancelled = false
    loadPomOptions()
      .then((list) => {
        if (!cancelled) setPomOptions(list ?? [])
      })
      .catch(() => {
        // only suggestions: the field still takes any name
      })
    return () => {
      cancelled = true
    }
  }, [loadPomOptions, open, readOnly])

  const update = <K extends keyof TechPackFormValues>(key: K, value: TechPackFormValues[K]) =>
    onValuesChange((current) => ({ ...current, [key]: value }))

  function updatePom(key: string, patch: Partial<TechPackPomValues>) {
    onValuesChange((current) => ({ ...current, poms: current.poms.map((row) => (row.key === key ? { ...row, ...patch } : row)) }))
  }

  function updatePomValue(key: string, sizeId: string, value: string) {
    onValuesChange((current) => ({
      ...current,
      poms: current.poms.map((row) => (row.key === key ? { ...row, values: { ...row.values, [sizeId]: value } } : row)),
    }))
  }

  function updateFile(key: string, patch: Partial<TechPackFileValues>) {
    onValuesChange((current) => ({ ...current, files: current.files.map((row) => (row.key === key ? { ...row, ...patch } : row)) }))
  }

  /** A new tech pack's style: its sizes become the chart's columns (values of sizes it lacks are dropped). */
  function pickStyle(style: AppComboboxOption | null) {
    onValuesChange((current) => ({ ...current, style, sizes: [], sizesLoading: Boolean(style), baseSizeId: "" }))
    if (!style) return
    lookups
      .styleSizes(style.value)
      .then((sizes) => {
        const list = sizes ?? []
        const ids = new Set(list.map((size) => size.id))
        onValuesChange((current) =>
          current.style?.value !== style.value
            ? current
            : {
                ...current,
                sizes: list,
                sizesLoading: false,
                poms: current.poms.map((pom) => ({
                  ...pom,
                  values: Object.fromEntries(Object.entries(pom.values).filter(([sizeId]) => ids.has(sizeId))),
                })),
              },
        )
        if (list.length === 0) toast.warning("This style has no sizes yet: add them on the Style screen to fill the chart.")
      })
      .catch((caught: unknown) => {
        onValuesChange((current) => (current.style?.value !== style.value ? current : { ...current, sizesLoading: false }))
        toast.error(caught instanceof Error ? caught.message : "Unable to load the style's sizes.")
      })
  }

  /** Picking a usual point fills its how-to-measure when the row has none. */
  function changePomName(row: TechPackPomValues, pomName: string) {
    const known = pomOptions.find((item) => item.pomName.toLowerCase() === pomName.trim().toLowerCase())
    updatePom(row.key, {
      pomName,
      ...(known?.howToMeasure && !row.howToMeasure.trim() ? { howToMeasure: known.howToMeasure } : {}),
    })
  }

  function grade() {
    const result = gradeFromBase(values)
    if (result.graded === 0) {
      toast.warning("Nothing to grade: give a point a value in the base size and a grade step first.")
      return
    }
    onValuesChange((current) => ({ ...current, poms: gradeFromBase(current).poms }))
    toast.success(`${result.graded} point(s) graded from the base size.`)
  }

  function textArea(label: string, value: string, onChange: (value: string) => void, maxLength: number, placeholder: string) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly ? (
          <p className="min-h-7 rounded-md border border-slate-200/70 bg-slate-50 px-2 py-1 text-xs whitespace-pre-line text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
            {value || "-"}
          </p>
        ) : (
          <Textarea
            value={value}
            maxLength={maxLength}
            rows={3}
            placeholder={placeholder}
            onChange={(event) => onChange(event.target.value)}
            className="min-h-16 w-full min-w-0 rounded-md text-xs"
          />
        )}
      </div>
    )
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

  const unit = unitLabel(values.measurementUnit)
  const onStyleSizes = values.sizes.filter((size) => size.isOnStyle)
  const baseSize = values.sizes.find((size) => size.id === values.baseSizeId)
  const isRevision = values.storedStatus === "APPROVED"

  const pomColumns: AppGridColumn[] = [
    { id: "sl", width: 40 },
    { id: "code", width: 64 },
    { id: "name", width: 190 },
    { id: "how", width: 210 },
    { id: "tolMinus", width: 64 },
    { id: "tolPlus", width: 64 },
    { id: "grade", width: 72 },
    { id: "critical", width: 60 },
    ...values.sizes.map((size) => ({ id: `size-${size.id}`, width: 76 })),
    { id: "remarks", width: 160 },
    ...(readOnly ? [] : [{ id: "actions", width: 40, resizable: false }]),
  ]
  const fileColumns: AppGridColumn[] = readOnly ? FILE_COLUMNS : [...FILE_COLUMNS, { id: "actions", width: 40, resizable: false }]
  // The keyboard grid's columns: code, name, how, tol -, tol +, grade, a column per size, remarks.
  const sizeColumn = (index: number) => 6 + index
  const remarksColumn = 6 + values.sizes.length

  const styleNo = values.style?.label ?? ""
  const title = !isEdit ? "New tech pack" : readOnly ? `Tech pack ${styleNo}` : `Edit tech pack ${styleNo}`
  const description = !isEdit
    ? "স্টাইলের মেজারমেন্ট স্পেক: স্টাইল বাছুন (তার সাইজগুলো চার্টের কলাম হবে), একক ও বেস সাইজ দিন, প্রতিটি পয়েন্ট অফ মেজার (POM) কীভাবে মাপতে হয়, টলারেন্স ও প্রতিটি সাইজের মাপ লিখুন। কনস্ট্রাকশন, ফেব্রিক, ট্রিমস, কেয়ার নোট আর টেক প্যাক / স্কেচ ফাইল যোগ করা যায়।"
    : readOnly
      ? "এই টেক প্যাক শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : isRevision
        ? "এই টেক প্যাক বায়ার অনুমোদন করেছে: এখন সেভ করলে একটি রিভিশন হবে (কারণ লিখতে হবে), কী বদলেছে তা ইতিহাসে থাকবে, আর আবার অনুমোদন লাগবে।"
        : "স্পেক, পয়েন্ট, মাপ, নোট ও ফাইল বদলানো যাবে; স্টাইল বদলানো যাবে না। বায়ার অনুমোদন দিলে Buyer approved দিয়ে রাখুন।"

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
          {values.poms.length} point(s) · {onStyleSizes.length} size(s) · {values.files.length} file(s)
        </Badge>
      }
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      view={viewing && onEdit ? { onAddNew, onEdit, editBlockedReason: lockedByRecord ? description : "" } : undefined}
    >
      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Style &amp; Spec</CardTitle>
            {isEdit && info ? <TechPackStatusBadge status={info.status} revisionNo={info.revisionNo} /> : null}
          </div>
          {isEdit ? (
            <div className="flex flex-wrap items-center gap-1">
              {actions.onApprove ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-emerald-300 text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-300")}
                  onClick={actions.onApprove}
                >
                  <CheckCircle2 className="size-3" />
                  Buyer approved
                </Button>
              ) : null}
              {actions.onPdf ? (
                <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={actions.downloading != null} onClick={actions.onPdf}>
                  {actions.downloading === "pdf" ? <Loader2 className="size-3 animate-spin" /> : <FileDown className="size-3" />}
                  Spec PDF
                </Button>
              ) : null}
              {actions.onExcel ? (
                <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={actions.downloading != null} onClick={actions.onExcel}>
                  {actions.downloading === "excel" ? <Loader2 className="size-3 animate-spin" /> : <FileSpreadsheet className="size-3" />}
                  Spec Excel
                </Button>
              ) : null}
            </div>
          ) : null}
        </CardHeader>
        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
          <div className={FIELD_CLASS}>
            <div className="flex items-center gap-1">
              <FieldLabel required>Style</FieldLabel>
              <AppListPageLink href="/merchandising/masters/styles" label="style" className={LINK_CLASS} />
            </div>
            {readOnly || isEdit ? (
              <p className={READ_ONLY_FIELD_CLASS} title={isEdit ? "A tech pack stays with its style." : styleNo}>
                {styleNo || "-"}
              </p>
            ) : (
              <AppCombobox
                value={values.style}
                onValueChange={pickStyle}
                loadItems={lookups.style}
                initialLimit={20}
                searchLimit={20}
                placeholder="Search style"
                emptyMessage="No style without a tech pack matches."
                showClear={Boolean(values.style)}
                inputClassName={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          {isEdit && info ? <ReadOnlyField label="Buyer · Style Name" value={[info.buyerName, info.styleName].filter(Boolean).join(" · ")} /> : null}
          <div className={FIELD_CLASS}>
            <FieldLabel>Measurement Unit</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS}>{unit}</p>
            ) : (
              <AppSelect
                value={values.measurementUnit || "CM"}
                options={TECH_PACK_UNITS}
                onValueChange={(measurementUnit) => update("measurementUnit", measurementUnit)}
                triggerClassName={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          <div className={FIELD_CLASS}>
            <div className="flex items-center gap-1">
              <FieldLabel>Base Size (sample)</FieldLabel>
              <AppListPageLink href="/merchandising/masters/sizes" label="size" className={LINK_CLASS} />
            </div>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS}>{baseSize?.name || "-"}</p>
            ) : (
              <AppSelect
                value={values.baseSizeId || NONE}
                options={[{ value: NONE, label: values.sizesLoading ? "Loading sizes…" : "No base size" }, ...onStyleSizes.map((size) => ({ value: size.id, label: size.name }))]}
                onValueChange={(value) => update("baseSizeId", value === NONE ? "" : value)}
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
                placeholder="Men's crew neck tee, regular fit"
                onChange={(event) => update("description", event.target.value)}
                className={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          {isEdit && info ? (
            <>
              <ReadOnlyField
                label="Buyer Approval"
                value={
                  info.status === "APPROVED"
                    ? [formatDay(info.approvedDate), info.buyerApprovedByName].filter(Boolean).join(" · ") || "Approved"
                    : "Awaiting approval"
                }
              />
              <ReadOnlyField
                label="Revision"
                value={info.revisionNo > 0 ? `Rev ${info.revisionNo}${info.lastRevisionDate ? ` · ${formatDay(info.lastRevisionDate)}` : ""}` : "None"}
              />
              {info.approvalNote ? <ReadOnlyField label="Approval Note" value={info.approvalNote} className="sm:col-span-2" /> : null}
            </>
          ) : null}
          {isRevision && !readOnly ? (
            <div className={cn(FIELD_CLASS, "sm:col-span-2 xl:col-span-4")}>
              <FieldLabel required>Revision Reason</FieldLabel>
              <Input
                value={values.revisionReason}
                maxLength={500}
                placeholder="Buyer's fit comments: body length +1 cm"
                onChange={(event) => update("revisionReason", event.target.value)}
                className={cn(FIELD_INPUT_CLASS, "border-amber-300 dark:border-amber-500/40")}
              />
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                অনুমোদিত টেক প্যাক বদলালে রিভিশন নম্বর বাড়বে, অনুমোদন মুছে যাবে, আর পরিবর্তনগুলো রিভিশন ইতিহাসে লেখা থাকবে।
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Measurement Chart</CardTitle>
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {values.poms.length} point(s) · {unit}
            </Badge>
          </div>
          {readOnly ? null : (
            <div className="flex flex-wrap items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={APP_FORM_SECTION_BUTTON_CLASS}
                disabled={!values.baseSizeId || values.poms.length === 0}
                title={values.baseSizeId ? "Fill the other sizes from the base size and each point's grade step" : "Choose the base size first"}
                onClick={grade}
              >
                <Wand2 className="size-3" />
                Grade from base size
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={APP_FORM_SECTION_BUTTON_CLASS}
                onClick={() => onValuesChange((current) => ({ ...current, poms: [...current.poms, emptyPom()] }))}
              >
                <Plus className="size-3" />
                Add point
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-1 px-3 py-3 sm:px-4">
          {!values.style ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              Choose the style first: its sizes become the chart&apos;s columns.
            </div>
          ) : values.poms.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly ? "No points of measure." : "Use Add point for each point of measure (body length, chest width, sleeve length ...)."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={POMS_GRID_ID} columns={pomColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="code" className="px-2 py-2">Code</AppGridTh>
                    <AppGridTh column="name" className="px-2 py-2">Point of Measure</AppGridTh>
                    <AppGridTh column="how" className="px-2 py-2">How to Measure</AppGridTh>
                    <AppGridTh column="tolMinus" className="px-2 py-2 text-right">Tol −</AppGridTh>
                    <AppGridTh column="tolPlus" className="px-2 py-2 text-right">Tol +</AppGridTh>
                    <AppGridTh column="grade" className="px-2 py-2 text-right" title="The step between two sizes, used by Grade from base size">Grade</AppGridTh>
                    <AppGridTh column="critical" className="px-2 py-2 text-center" title="A critical point: checked first at inspection">Critical</AppGridTh>
                    {values.sizes.map((size) => (
                      <AppGridTh
                        key={size.id}
                        column={`size-${size.id}`}
                        className={cn(
                          "px-2 py-2 text-right",
                          size.id === values.baseSizeId && "text-sky-700 dark:text-sky-300",
                          !size.isOnStyle && "text-amber-700 dark:text-amber-300",
                        )}
                        title={size.isOnStyle ? (size.id === values.baseSizeId ? "Base size" : undefined) : "No longer a size of the style: clear its values to save"}
                      >
                        {size.name}
                        {size.id === values.baseSizeId ? " *" : ""}
                        {size.isOnStyle ? "" : " !"}
                      </AppGridTh>
                    ))}
                    <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                    {readOnly ? null : (
                      <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                        <span className="sr-only">Actions</span>
                      </AppGridTh>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {values.poms.map((row, index) => (
                    <tr key={row.key} className={cn("bg-white dark:bg-transparent", row.isCritical && "bg-rose-50/60 dark:bg-rose-500/5")}>
                      <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                      {readOnly ? (
                        <>
                          <td className={TEXT_CELL_CLASS}>{row.pomCode || "-"}</td>
                          <td className={cn(TEXT_CELL_CLASS, "font-medium")} title={row.pomName}>{row.pomName || "-"}</td>
                          <td className={TEXT_CELL_CLASS} title={row.howToMeasure}>{row.howToMeasure || "-"}</td>
                          <td className={cn(TEXT_CELL_CLASS, "text-right tabular-nums")} colSpan={2}>{toleranceText(row.toleranceMinus, row.tolerancePlus)}</td>
                          <td className={cn(TEXT_CELL_CLASS, "text-right tabular-nums")}>{row.gradeIncrement || "-"}</td>
                          <td className={cn(TEXT_CELL_CLASS, "text-center")}>{row.isCritical ? "Yes" : ""}</td>
                          {values.sizes.map((size) => (
                            <td key={size.id} className={cn(TEXT_CELL_CLASS, "text-right tabular-nums", size.id === values.baseSizeId && "font-semibold")}>
                              {row.values[size.id] || "-"}
                            </td>
                          ))}
                          <td className={TEXT_CELL_CLASS} title={row.remarks}>{row.remarks || "-"}</td>
                        </>
                      ) : (
                        <>
                          <td className="px-1 py-1">
                            <Input
                              value={row.pomCode}
                              maxLength={20}
                              aria-label="Code"
                              {...appGridCell(POMS_GRID_ID, index, 0)}
                              onChange={(event) => updatePom(row.key, { pomCode: event.target.value })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              value={row.pomName}
                              maxLength={150}
                              list={datalistId}
                              aria-label="Point of measure"
                              {...appGridCell(POMS_GRID_ID, index, 1)}
                              onChange={(event) => changePomName(row, event.target.value)}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              value={row.howToMeasure}
                              maxLength={500}
                              aria-label="How to measure"
                              title={row.howToMeasure}
                              {...appGridCell(POMS_GRID_ID, index, 2)}
                              onChange={(event) => updatePom(row.key, { howToMeasure: event.target.value })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              value={row.toleranceMinus}
                              inputMode="decimal"
                              aria-label="Tolerance minus"
                              {...appGridCell(POMS_GRID_ID, index, 3)}
                              onChange={(event) => updatePom(row.key, { toleranceMinus: event.target.value })}
                              className={cn(CELL_INPUT_CLASS, "text-right")}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              value={row.tolerancePlus}
                              inputMode="decimal"
                              aria-label="Tolerance plus"
                              {...appGridCell(POMS_GRID_ID, index, 4)}
                              onChange={(event) => updatePom(row.key, { tolerancePlus: event.target.value })}
                              className={cn(CELL_INPUT_CLASS, "text-right")}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              value={row.gradeIncrement}
                              inputMode="decimal"
                              aria-label="Grade step"
                              {...appGridCell(POMS_GRID_ID, index, 5)}
                              onChange={(event) => updatePom(row.key, { gradeIncrement: event.target.value })}
                              className={cn(CELL_INPUT_CLASS, "text-right")}
                            />
                          </td>
                          <td className="px-1 py-1 text-center">
                            <Checkbox
                              checked={row.isCritical}
                              aria-label="Critical point"
                              onCheckedChange={(checked) => updatePom(row.key, { isCritical: checked === true })}
                            />
                          </td>
                          {values.sizes.map((size, sizeIndex) => (
                            <td key={size.id} className="px-1 py-1">
                              <Input
                                value={row.values[size.id] ?? ""}
                                inputMode="decimal"
                                aria-label={`${row.pomName || "Point"} ${size.name}`}
                                {...appGridCell(POMS_GRID_ID, index, sizeColumn(sizeIndex))}
                                onChange={(event) => updatePomValue(row.key, size.id, event.target.value)}
                                className={cn(
                                  CELL_INPUT_CLASS,
                                  "text-right",
                                  size.id === values.baseSizeId && "border-sky-300 font-semibold dark:border-sky-500/40",
                                  !size.isOnStyle && "border-amber-300 dark:border-amber-500/40",
                                )}
                              />
                            </td>
                          ))}
                          <td className="px-1 py-1">
                            <Input
                              value={row.remarks}
                              maxLength={500}
                              aria-label="Remarks"
                              {...appGridCell(POMS_GRID_ID, index, remarksColumn)}
                              onChange={(event) => updatePom(row.key, { remarks: event.target.value })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          {removeCell("Remove point", () =>
                            onValuesChange((current) => ({ ...current, poms: current.poms.filter((item) => item.key !== row.key) })),
                          )}
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </AppGridTable>
            </div>
          )}
          <datalist id={datalistId}>
            {pomOptions.map((item) => (
              <option key={item.pomName} value={item.pomName} />
            ))}
          </datalist>
          {readOnly || !values.style ? null : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              মাপ {unit}-এ। বেস সাইজ (*) নীল, স্টাইলে আর নেই এমন সাইজ (!) হলুদ — সেভ করতে তার মাপ মুছে দিন। Grade ধাপ দিলে Grade from base size বেস সাইজের মাপ থেকে
              অন্য সাইজগুলো ভরে দেয় (আগের মান বদলে যায়)। Enter / Tab দিয়ে ঘরে ঘরে যাওয়া যায়।
            </p>
          )}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <CardTitle className="text-sm">Construction &amp; Notes</CardTitle>
        </CardHeader>
        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4">
          {textArea("Fabric Details", values.fabricDetails, (value) => update("fabricDetails", value), 1000, "100% cotton single jersey, 180 GSM")}
          {textArea("Construction Notes", values.constructionNotes, (value) => update("constructionNotes", value), 2000, "Shoulder taped, 2-needle bottom hem 2.5 cm")}
          {textArea("Trims", values.trimDetails, (value) => update("trimDetails", value), 1000, "Main label at CB neck, care label left side seam")}
          {textArea("Care Instructions", values.careInstructions, (value) => update("careInstructions", value), 500, "Machine wash 30°C, do not tumble dry")}
          <div className="sm:col-span-2">
            {textArea("Remarks", values.remarks, (value) => update("remarks", value), 1000, "")}
          </div>
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Files</CardTitle>
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {values.files.length}
            </Badge>
          </div>
          {readOnly ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={APP_FORM_SECTION_BUTTON_CLASS}
              onClick={() => onValuesChange((current) => ({ ...current, files: [...current.files, emptyFile()] }))}
            >
              <Plus className="size-3" />
              Add file
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-1 px-3 py-3 sm:px-4">
          {values.files.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly ? "No files." : "Use Add file for the buyer's tech pack, sketches, artwork or patterns."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={FILES_GRID_ID} columns={fileColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="type" className="px-2 py-2">Type</AppGridTh>
                    <AppGridTh column="file" className="px-2 py-2">File</AppGridTh>
                    <AppGridTh column="description" className="px-2 py-2">Description</AppGridTh>
                    <AppGridTh column="added" className="px-2 py-2">Added</AppGridTh>
                    {readOnly ? null : (
                      <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                        <span className="sr-only">Actions</span>
                      </AppGridTh>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {values.files.map((row, index) => (
                    <tr key={row.key} className="bg-white dark:bg-transparent">
                      <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                      <td className={readOnly ? TEXT_CELL_CLASS : "px-1 py-1"}>
                        {readOnly ? (
                          fileTypeLabel(row.fileType)
                        ) : (
                          <AppSelect value={row.fileType || "OTHER"} options={TECH_PACK_FILE_TYPES} onValueChange={(fileType) => updateFile(row.key, { fileType })} triggerClassName={CELL_INPUT_CLASS} />
                        )}
                      </td>
                      <td className="px-1 py-1">
                        <LcFileField
                          file={row.file}
                          readOnly={readOnly}
                          onChange={(file) => updateFile(row.key, { file })}
                          onUploadFile={files.onUploadFile}
                          onDownloadFile={files.onDownloadFile}
                        />
                      </td>
                      {readOnly ? (
                        <td className={TEXT_CELL_CLASS} title={row.description}>{row.description || "-"}</td>
                      ) : (
                        <td className="px-1 py-1">
                          <Input
                            value={row.description}
                            maxLength={300}
                            aria-label="Description"
                            {...appGridCell(FILES_GRID_ID, index, 0)}
                            onChange={(event) => updateFile(row.key, { description: event.target.value })}
                            className={CELL_INPUT_CLASS}
                          />
                        </td>
                      )}
                      <td className={TEXT_CELL_CLASS}>
                        {row.id ? [row.createdByName, formatDay(row.createdDate)].filter(Boolean).join(" · ") || "-" : <span className="text-slate-400">After save</span>}
                      </td>
                      {readOnly
                        ? null
                        : removeCell("Remove file", () =>
                            onValuesChange((current) => ({ ...current, files: current.files.filter((item) => item.key !== row.key) })),
                          )}
                    </tr>
                  ))}
                </tbody>
              </AppGridTable>
            </div>
          )}
        </CardContent>
      </Card>

      {isEdit && info && info.revisions.length > 0 ? (
        <Card className={APP_FORM_SECTION_CARD_CLASS}>
          <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-sm">Revision History</CardTitle>
              <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
                {info.revisions.length}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 px-3 pb-3 sm:px-4">
            {info.revisions.map((revision) => (
              <div key={revision.id} className="min-w-0 rounded-lg border border-slate-200/70 bg-white px-3 py-2 dark:border-white/10 dark:bg-white/3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-50">Rev {revision.revisionNo}</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {[formatDay(revision.revisionDate), revision.createdByName].filter(Boolean).join(" · ")}
                  </span>
                </div>
                {revision.reason ? <p className="mt-0.5 text-xs break-words text-slate-700 dark:text-slate-200">{revision.reason}</p> : null}
                {revision.changes ? (
                  <p className="mt-1 text-[11px] break-words whitespace-pre-line text-slate-500 dark:text-slate-400">{revision.changes}</p>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </PaymentEditorShell>
  )
}
