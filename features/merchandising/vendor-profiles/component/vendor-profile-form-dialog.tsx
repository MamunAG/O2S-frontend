"use client"

import { useEffect, useId, useState, type Dispatch, type SetStateAction } from "react"
import { Plus, Trash2 } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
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

import {
  APPROVAL_STATUSES,
  approvalStatusLabel,
  AUDIT_RESULTS,
  AUDIT_TYPES,
  averageRating,
  daysText,
  emptyAudit,
  emptyCertificate,
  formatDay,
  RATING_FIELDS,
  RATING_OPTIONS,
  todayValue,
  type VendorAuditValues,
  type VendorCertificateValues,
  type VendorProfileFormInfo,
  type VendorProfileFormValues,
} from "../vendor-profile.types"
import { ComplianceBadge, RatingText, VendorApprovalBadge } from "./active-vendor-profiles-section"

type OptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const AUDITS_GRID_ID = "vendor-profile-audits"
const CERTIFICATES_GRID_ID = "vendor-profile-certificates"
// A select needs a non-empty value for "not rated".
const NONE = "__none__"

const AUDIT_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 40 },
  { id: "type", width: 160 },
  { id: "date", width: 130 },
  { id: "auditor", width: 150 },
  { id: "buyer", width: 160 },
  { id: "grade", width: 80 },
  { id: "result", width: 120 },
  { id: "validUntil", width: 130 },
  { id: "expiry", width: 130 },
  { id: "file", width: 210 },
  { id: "remarks", width: 180 },
]

const CERTIFICATE_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 40 },
  { id: "name", width: 190 },
  { id: "number", width: 130 },
  { id: "issuedBy", width: 150 },
  { id: "issueDate", width: 130 },
  { id: "expiryDate", width: 130 },
  { id: "expiry", width: 130 },
  { id: "file", width: 210 },
  { id: "remarks", width: 180 },
]

/** The dialog's pickers and the certificate name suggestions. */
export type VendorProfileLookups = {
  supplier: OptionLoader
  buyer: OptionLoader
  certificateNames: () => Promise<string[]>
}

/** A stored row's expiry: its status and days, or "Superseded" when a later one of its kind is in force. */
function ExpiryCell({ row }: { row: Pick<VendorAuditValues, "id" | "isCurrent" | "expiryStatus" | "daysToExpiry"> }) {
  if (!row.id) return <span className="text-[11px] text-slate-400">After save</span>
  if (!row.isCurrent) return <span className="text-[11px] text-slate-500 dark:text-slate-400">Superseded</span>
  if (!row.expiryStatus || row.expiryStatus === "NONE") return <span className="text-[11px] text-slate-500 dark:text-slate-400">No expiry</span>
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1">
      <ComplianceBadge status={row.expiryStatus} />
      <span className="text-[11px] text-slate-500 dark:text-slate-400">{daysText(row.daysToExpiry)}</span>
    </span>
  )
}

export function VendorProfileFormDialog({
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
  values: VendorProfileFormValues
  info: VendorProfileFormInfo | null
  errors: string[]
  lookups: VendorProfileLookups
  files: LcFileHandlers
  onValuesChange: Dispatch<SetStateAction<VendorProfileFormValues>>
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const isEdit = mode !== "create"
  // R32: view mode shows the record as when it is locked; Edit opens it, unless it is locked (then its reason shows).
  const viewing = mode === "view"
  const readOnly = lockedByRecord || viewing
  const datalistId = useId()
  const { certificateNames } = lookups

  // The certificate names offered while typing (the usual ones first): read once per opened dialog.
  const [names, setNames] = useState<string[]>([])
  useEffect(() => {
    if (!open || readOnly) return
    let cancelled = false
    certificateNames()
      .then((list) => {
        if (!cancelled) setNames(list ?? [])
      })
      .catch(() => {
        // only suggestions: the field still takes any name
      })
    return () => {
      cancelled = true
    }
  }, [certificateNames, open, readOnly])

  const update = <K extends keyof VendorProfileFormValues>(key: K, value: VendorProfileFormValues[K]) =>
    onValuesChange((current) => ({ ...current, [key]: value }))

  function updateAudit(key: string, patch: Partial<VendorAuditValues>) {
    onValuesChange((current) => ({ ...current, audits: current.audits.map((row) => (row.key === key ? { ...row, ...patch } : row)) }))
  }

  function updateCertificate(key: string, patch: Partial<VendorCertificateValues>) {
    onValuesChange((current) => ({
      ...current,
      certificates: current.certificates.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    }))
  }

  function textField(label: string, value: string, onChange: (value: string) => void, maxLength: number, className?: string) {
    return (
      <div className={cn(FIELD_CLASS, className)}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS} title={value}>{value || "-"}</p>
        ) : (
          <Input value={value} maxLength={maxLength} onChange={(event) => onChange(event.target.value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  function numberField(label: string, value: string, onChange: (value: string) => void, suffix?: string) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS}>{value ? `${Number(value).toLocaleString()}${suffix ? ` ${suffix}` : ""}` : "-"}</p>
        ) : (
          <Input value={value} inputMode="numeric" onChange={(event) => onChange(event.target.value)} className={cn(FIELD_INPUT_CLASS, "text-right")} />
        )}
      </div>
    )
  }

  function fileCell(file: VendorAuditValues["file"], onChange: (file: VendorAuditValues["file"]) => void) {
    return (
      <td className="px-1 py-1">
        <LcFileField file={file} readOnly={readOnly} onChange={onChange} onUploadFile={files.onUploadFile} onDownloadFile={files.onDownloadFile} />
      </td>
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

  const overall = averageRating(values)
  const auditColumns: AppGridColumn[] = readOnly ? AUDIT_COLUMNS : [...AUDIT_COLUMNS, { id: "actions", width: 40, resizable: false }]
  const certificateColumns: AppGridColumn[] = readOnly ? CERTIFICATE_COLUMNS : [...CERTIFICATE_COLUMNS, { id: "actions", width: 40, resizable: false }]
  const supplierName = values.supplier?.label ?? ""

  const title = !isEdit ? "New vendor profile" : readOnly ? `Vendor profile ${supplierName}` : `Edit vendor profile ${supplierName}`
  const description = !isEdit
    ? "যে কোম্পানিতে অর্ডার দেওয়া হয় তার প্রোফাইল: সাপ্লায়ার বাছুন, পণ্যের ধরন, মাসিক ক্যাপাসিটি, লাইন, শ্রমিক, লিড টাইম ও MOQ লিখুন; অনুমোদনের অবস্থা ও রেটিং দিন; অডিট (BSCI, WRAP, Sedex, Accord …) ও সার্টিফিকেট মেয়াদসহ যোগ করুন। মেয়াদ শেষ হলে বা ৬০ দিনের মধ্যে শেষ হলে তালিকায় দেখা যাবে।"
    : readOnly
      ? "এই ভেন্ডর প্রোফাইল শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : "প্রোফাইল, রেটিং, অডিট ও সার্টিফিকেট বদলানো যাবে; সাপ্লায়ার বদলানো যাবে না। প্রতিটি অডিটের ধরনের সর্বশেষটি আর প্রতিটি সার্টিফিকেটের সর্বশেষটি চালু ধরা হয়; পুরোনোগুলো Superseded।"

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
          {values.audits.length} audit(s) · {values.certificates.length} certificate(s)
        </Badge>
      }
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      view={viewing && onEdit ? { onAddNew, onEdit, editBlockedReason: lockedByRecord ? description : "" } : undefined}
    >
      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Vendor</CardTitle>
            {isEdit ? <VendorApprovalBadge status={values.approvalStatus} /> : null}
            {isEdit && info ? <ComplianceBadge status={info.complianceStatus} /> : null}
          </div>
        </CardHeader>
        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
          <div className={FIELD_CLASS}>
            <div className="flex items-center gap-1">
              <FieldLabel required>Supplier (Company)</FieldLabel>
              <AppListPageLink href="/app-config/data/suppliers" label="supplier" className={LINK_CLASS} />
            </div>
            {readOnly || isEdit ? (
              <p className={READ_ONLY_FIELD_CLASS} title={isEdit ? "A profile stays with its supplier." : supplierName}>{supplierName || "-"}</p>
            ) : (
              <AppCombobox
                value={values.supplier}
                onValueChange={(supplier) => update("supplier", supplier)}
                loadItems={lookups.supplier}
                initialLimit={20}
                searchLimit={20}
                placeholder="Search supplier"
                emptyMessage="No active supplier without a profile matches."
                showClear={Boolean(values.supplier)}
                inputClassName={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          <div className={FIELD_CLASS}>
            <FieldLabel>Approval</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS}>{approvalStatusLabel(values.approvalStatus)}</p>
            ) : (
              <AppSelect
                value={values.approvalStatus || "PENDING"}
                options={APPROVAL_STATUSES}
                onValueChange={(approvalStatus) => update("approvalStatus", approvalStatus)}
                triggerClassName={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          {textField("Product Categories", values.productCategories, (value) => update("productCategories", value), 500, "sm:col-span-2")}
          {numberField("Monthly Capacity (pcs)", values.monthlyCapacity, (value) => update("monthlyCapacity", value), "pcs")}
          {numberField("Sewing Lines", values.sewingLines, (value) => update("sewingLines", value))}
          {numberField("Workers", values.workerCount, (value) => update("workerCount", value))}
          {numberField("Lead Time (days)", values.leadTimeDays, (value) => update("leadTimeDays", value), "days")}
          {numberField("Minimum Order (pcs)", values.minOrderQty, (value) => update("minOrderQty", value), "pcs")}
          {isEdit && info ? (
            <>
              <ReadOnlyField label="Supplier Code" value={info.supplierCode || "-"} />
              <ReadOnlyField label="Contact" value={[info.supplierContact, info.supplierEmail].filter(Boolean).join(" · ") || "-"} />
              <ReadOnlyField label="Address" value={info.supplierAddress || "-"} />
              <ReadOnlyField
                label="Next Expiry"
                value={info.nextExpiryDate ? `${info.nextExpiryItem} · ${formatDay(info.nextExpiryDate)}` : "-"}
                className="sm:col-span-2"
              />
              <ReadOnlyField label="Expired / Expiring" value={`${info.expiredCount} / ${info.expiringCount}`} />
            </>
          ) : null}
          {readOnly ? null : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:col-span-2 xl:col-span-4">
              পণ্যের ধরন কমা দিয়ে আলাদা করুন (Knit, Denim, Woven)। Suspended ভেন্ডরকে Company Quotation-এ বাছাই করা যাবে না।
            </p>
          )}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Rating</CardTitle>
            <RatingText value={overall} />
          </div>
        </CardHeader>
        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
          {RATING_FIELDS.map((field) => (
            <div key={field.key} className={FIELD_CLASS}>
              <FieldLabel>{field.label}</FieldLabel>
              {readOnly ? (
                <p className={READ_ONLY_FIELD_CLASS}>{values[field.key] ? `${values[field.key]} / 5` : "-"}</p>
              ) : (
                <AppSelect
                  value={values[field.key] || NONE}
                  options={[{ value: NONE, label: "Not rated" }, ...RATING_OPTIONS]}
                  onValueChange={(value) => update(field.key, value === NONE ? "" : value)}
                  triggerClassName={FIELD_INPUT_CLASS}
                />
              )}
            </div>
          ))}
          {textField("Rating Note", values.ratingNote, (value) => update("ratingNote", value), 1000, "sm:col-span-2 xl:col-span-4")}
          {readOnly ? null : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:col-span-2 xl:col-span-4">
              প্রতিটি ১ (খুব খারাপ) থেকে ৫ (চমৎকার); যেগুলো দেওয়া হয়েছে তার গড়ই সামগ্রিক রেটিং।
            </p>
          )}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Audits</CardTitle>
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {values.audits.length}
            </Badge>
          </div>
          {readOnly ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={APP_FORM_SECTION_BUTTON_CLASS}
              onClick={() => onValuesChange((current) => ({ ...current, audits: [...current.audits, emptyAudit()] }))}
            >
              <Plus className="size-3" />
              Add audit
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-1 px-3 py-3 sm:px-4">
          {values.audits.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly ? "No audits." : "Use Add audit for each social / technical audit (BSCI, WRAP, Sedex, Accord, the buyer's own)."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={AUDITS_GRID_ID} columns={auditColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="type" className="px-2 py-2">Audit</AppGridTh>
                    <AppGridTh column="date" className="px-2 py-2">Audit Date</AppGridTh>
                    <AppGridTh column="auditor" className="px-2 py-2">Auditor</AppGridTh>
                    <AppGridTh column="buyer" className="px-2 py-2">
                      <span className="inline-flex items-center gap-1">
                        Buyer
                        <AppListPageLink href="/merchandising/masters/buyers" label="buyer" className={LINK_CLASS} />
                      </span>
                    </AppGridTh>
                    <AppGridTh column="grade" className="px-2 py-2">Grade</AppGridTh>
                    <AppGridTh column="result" className="px-2 py-2">Result</AppGridTh>
                    <AppGridTh column="validUntil" className="px-2 py-2">Valid Until</AppGridTh>
                    <AppGridTh column="expiry" className="px-2 py-2" title="Worked out on save: the latest audit of each type is the one in force">Expiry</AppGridTh>
                    <AppGridTh column="file" className="px-2 py-2">Report</AppGridTh>
                    <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                    {readOnly ? null : (
                      <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                        <span className="sr-only">Actions</span>
                      </AppGridTh>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {values.audits.map((row, index) => (
                    <tr key={row.key} className="bg-white dark:bg-transparent">
                      <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                      {readOnly ? (
                        <>
                          <td className={TEXT_CELL_CLASS}>{AUDIT_TYPES.find((item) => item.value === row.auditType)?.label ?? row.auditType}</td>
                          <td className={TEXT_CELL_CLASS}>{formatDay(row.auditDate)}</td>
                          <td className={TEXT_CELL_CLASS} title={row.auditorName}>{row.auditorName || "-"}</td>
                          <td className={TEXT_CELL_CLASS} title={row.buyer?.label}>{row.buyer?.label || "-"}</td>
                          <td className={TEXT_CELL_CLASS}>{row.grade || "-"}</td>
                          <td className={TEXT_CELL_CLASS}>{AUDIT_RESULTS.find((item) => item.value === row.result)?.label ?? row.result}</td>
                          <td className={TEXT_CELL_CLASS}>{formatDay(row.validUntil)}</td>
                        </>
                      ) : (
                        <>
                          <td className="px-1 py-1">
                            <AppSelect value={row.auditType} options={AUDIT_TYPES} onValueChange={(auditType) => updateAudit(row.key, { auditType })} triggerClassName={CELL_INPUT_CLASS} />
                          </td>
                          <td className="px-1 py-1">
                            <AppDatePicker
                              value={row.auditDate}
                              max={todayValue()}
                              aria-label="Audit date"
                              {...appGridCell(AUDITS_GRID_ID, index, 0)}
                              onValueChange={(auditDate) => updateAudit(row.key, { auditDate })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              value={row.auditorName}
                              maxLength={150}
                              aria-label="Auditor"
                              {...appGridCell(AUDITS_GRID_ID, index, 1)}
                              onChange={(event) => updateAudit(row.key, { auditorName: event.target.value })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <AppCombobox
                              value={row.buyer}
                              onValueChange={(buyer) => updateAudit(row.key, { buyer })}
                              loadItems={lookups.buyer}
                              initialLimit={20}
                              searchLimit={20}
                              placeholder="Buyer audit"
                              showClear={Boolean(row.buyer)}
                              inputProps={{ "aria-label": "Buyer", ...appGridCell(AUDITS_GRID_ID, index, 2) }}
                              inputClassName={CELL_INPUT_CLASS}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              value={row.grade}
                              maxLength={30}
                              aria-label="Grade"
                              {...appGridCell(AUDITS_GRID_ID, index, 3)}
                              onChange={(event) => updateAudit(row.key, { grade: event.target.value })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <AppSelect value={row.result || "PASSED"} options={AUDIT_RESULTS} onValueChange={(result) => updateAudit(row.key, { result })} triggerClassName={CELL_INPUT_CLASS} />
                          </td>
                          <td className="px-1 py-1">
                            <AppDatePicker
                              value={row.validUntil}
                              min={row.auditDate || undefined}
                              aria-label="Valid until"
                              {...appGridCell(AUDITS_GRID_ID, index, 4)}
                              onValueChange={(validUntil) => updateAudit(row.key, { validUntil })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                        </>
                      )}
                      <td className={TD_CLASS}>
                        <ExpiryCell row={row} />
                      </td>
                      {fileCell(row.file, (file) => updateAudit(row.key, { file }))}
                      {readOnly ? (
                        <td className={TEXT_CELL_CLASS} title={row.remarks}>{row.remarks || "-"}</td>
                      ) : (
                        <>
                          <td className="px-1 py-1">
                            <Input
                              value={row.remarks}
                              maxLength={500}
                              aria-label="Remarks"
                              {...appGridCell(AUDITS_GRID_ID, index, 5)}
                              onChange={(event) => updateAudit(row.key, { remarks: event.target.value })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          {removeCell("Remove audit", () =>
                            onValuesChange((current) => ({ ...current, audits: current.audits.filter((item) => item.key !== row.key) })),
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
              বায়ারের নিজের অডিট হলে Buyer বাছুন। Valid Until থেকে মেয়াদ হিসাব হয়; একই ধরনের নতুন অডিট যোগ করলে পুরোনোটি Superseded হয়, মুছতে হয় না।
            </p>
          )}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Certificates</CardTitle>
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {values.certificates.length}
            </Badge>
          </div>
          {readOnly ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={APP_FORM_SECTION_BUTTON_CLASS}
              onClick={() => onValuesChange((current) => ({ ...current, certificates: [...current.certificates, emptyCertificate()] }))}
            >
              <Plus className="size-3" />
              Add certificate
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-1 px-3 py-3 sm:px-4">
          {values.certificates.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly ? "No certificates." : "Use Add certificate for each certificate the company holds (OEKO-TEX, GOTS, ISO 9001 ...)."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={CERTIFICATES_GRID_ID} columns={certificateColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="name" className="px-2 py-2">Certificate</AppGridTh>
                    <AppGridTh column="number" className="px-2 py-2">Number</AppGridTh>
                    <AppGridTh column="issuedBy" className="px-2 py-2">Issued By</AppGridTh>
                    <AppGridTh column="issueDate" className="px-2 py-2">Issue Date</AppGridTh>
                    <AppGridTh column="expiryDate" className="px-2 py-2">Expiry Date</AppGridTh>
                    <AppGridTh column="expiry" className="px-2 py-2" title="Worked out on save: the latest certificate of each name is the one in force">Expiry</AppGridTh>
                    <AppGridTh column="file" className="px-2 py-2">File</AppGridTh>
                    <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                    {readOnly ? null : (
                      <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                        <span className="sr-only">Actions</span>
                      </AppGridTh>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {values.certificates.map((row, index) => (
                    <tr key={row.key} className="bg-white dark:bg-transparent">
                      <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                      {readOnly ? (
                        <>
                          <td className={TEXT_CELL_CLASS} title={row.certificateName}>{row.certificateName || "-"}</td>
                          <td className={TEXT_CELL_CLASS} title={row.certificateNo}>{row.certificateNo || "-"}</td>
                          <td className={TEXT_CELL_CLASS} title={row.issuedBy}>{row.issuedBy || "-"}</td>
                          <td className={TEXT_CELL_CLASS}>{formatDay(row.issueDate)}</td>
                          <td className={TEXT_CELL_CLASS}>{formatDay(row.expiryDate)}</td>
                        </>
                      ) : (
                        <>
                          <td className="px-1 py-1">
                            <Input
                              value={row.certificateName}
                              maxLength={100}
                              list={datalistId}
                              aria-label="Certificate name"
                              {...appGridCell(CERTIFICATES_GRID_ID, index, 0)}
                              onChange={(event) => updateCertificate(row.key, { certificateName: event.target.value })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              value={row.certificateNo}
                              maxLength={100}
                              aria-label="Certificate number"
                              {...appGridCell(CERTIFICATES_GRID_ID, index, 1)}
                              onChange={(event) => updateCertificate(row.key, { certificateNo: event.target.value })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              value={row.issuedBy}
                              maxLength={150}
                              aria-label="Issued by"
                              {...appGridCell(CERTIFICATES_GRID_ID, index, 2)}
                              onChange={(event) => updateCertificate(row.key, { issuedBy: event.target.value })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <AppDatePicker
                              value={row.issueDate}
                              max={todayValue()}
                              aria-label="Issue date"
                              {...appGridCell(CERTIFICATES_GRID_ID, index, 3)}
                              onValueChange={(issueDate) => updateCertificate(row.key, { issueDate })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <AppDatePicker
                              value={row.expiryDate}
                              min={row.issueDate || undefined}
                              aria-label="Expiry date"
                              {...appGridCell(CERTIFICATES_GRID_ID, index, 4)}
                              onValueChange={(expiryDate) => updateCertificate(row.key, { expiryDate })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                        </>
                      )}
                      <td className={TD_CLASS}>
                        <ExpiryCell row={row} />
                      </td>
                      {fileCell(row.file, (file) => updateCertificate(row.key, { file }))}
                      {readOnly ? (
                        <td className={TEXT_CELL_CLASS} title={row.remarks}>{row.remarks || "-"}</td>
                      ) : (
                        <>
                          <td className="px-1 py-1">
                            <Input
                              value={row.remarks}
                              maxLength={500}
                              aria-label="Remarks"
                              {...appGridCell(CERTIFICATES_GRID_ID, index, 5)}
                              onChange={(event) => updateCertificate(row.key, { remarks: event.target.value })}
                              className={CELL_INPUT_CLASS}
                            />
                          </td>
                          {removeCell("Remove certificate", () =>
                            onValuesChange((current) => ({ ...current, certificates: current.certificates.filter((item) => item.key !== row.key) })),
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
            <>
              <datalist id={datalistId}>
                {names.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                নাম লিখতে শুরু করলে প্রচলিত সার্টিফিকেটগুলো দেখাবে, যেকোনো নামও লেখা যায়। নবায়ন হলে নতুন লাইন যোগ করুন; একই নামের সর্বশেষটি চালু ধরা হয়।
              </p>
            </>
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
