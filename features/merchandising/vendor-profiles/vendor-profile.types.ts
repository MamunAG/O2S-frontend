// Vendor Profile (backlog M-08): a company we place orders with, as the O2S routes under /merchandising/vendor-profile
// answer and take it (VendorProfileDto, VendorAuditDto, VendorCertificateDto). One profile per supplier; audits and
// certificates are reconciled by id. The compliance fields are read only, worked out by the API from the expiry dates
// (the latest audit per type and the latest certificate per name are the ones in force). Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { newKey, option, parseNumber } from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type VendorApprovalStatus = "PENDING" | "APPROVED" | "CONDITIONAL" | "SUSPENDED"

export const APPROVAL_STATUSES: { value: VendorApprovalStatus; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "CONDITIONAL", label: "Conditional" },
  { value: "SUSPENDED", label: "Suspended" },
]

export const approvalStatusLabel = (status?: string | null) =>
  APPROVAL_STATUSES.find((item) => item.value === status)?.label ?? (status || "Pending")

/** VendorAuditTypes, labelled as VendorAuditTypes.Label. */
export const AUDIT_TYPES: { value: string; label: string }[] = [
  { value: "BSCI", label: "amfori BSCI" },
  { value: "WRAP", label: "WRAP" },
  { value: "SEDEX", label: "Sedex / SMETA" },
  { value: "ACCORD", label: "Accord / RSC" },
  { value: "HIGG", label: "Higg FEM / FSLM" },
  { value: "BUYER_SOCIAL", label: "Buyer social audit" },
  { value: "BUYER_TECHNICAL", label: "Buyer technical audit" },
  { value: "OTHER", label: "Other" },
]

export const AUDIT_RESULTS: { value: string; label: string }[] = [
  { value: "PASSED", label: "Passed" },
  { value: "CONDITIONAL", label: "Conditional" },
  { value: "FAILED", label: "Failed" },
]

export type ComplianceStatus = "NONE" | "VALID" | "EXPIRING" | "EXPIRED"

export const COMPLIANCE_STATUSES: { value: ComplianceStatus; label: string }[] = [
  { value: "VALID", label: "Valid" },
  { value: "EXPIRING", label: "Expiring (60 days)" },
  { value: "EXPIRED", label: "Expired" },
  { value: "NONE", label: "No expiry on record" },
]

export const complianceLabel = (status?: string | null) =>
  ({ VALID: "Valid", EXPIRING: "Expiring", EXPIRED: "Expired", NONE: "No expiry" })[status ?? "NONE"] ?? (status || "No expiry")

/** The four ratings, 1 (poor) to 5 (excellent). */
export const RATING_FIELDS = [
  { key: "qualityRating", label: "Quality" },
  { key: "deliveryRating", label: "On-time Delivery" },
  { key: "priceRating", label: "Price" },
  { key: "communicationRating", label: "Communication" },
] as const

export type RatingKey = (typeof RATING_FIELDS)[number]["key"]

export const RATING_OPTIONS = [
  { value: "5", label: "5 - Excellent" },
  { value: "4", label: "4 - Good" },
  { value: "3", label: "3 - Average" },
  { value: "2", label: "2 - Poor" },
  { value: "1", label: "1 - Very poor" },
]

export type VendorAudit = {
  id: string
  auditType: string
  auditTypeLabel?: string | null
  auditDate: string
  auditorName?: string | null
  buyerId?: string | null
  buyerName?: string | null
  grade?: string | null
  result?: string | null
  validUntil?: string | null
  fileAttachmentId?: string | null
  fileName?: string | null
  remarks?: string | null
  isCurrent?: boolean
  expiryStatus?: string | null
  daysToExpiry?: number | null
}

export type VendorCertificate = {
  id: string
  certificateName: string
  certificateNo?: string | null
  issuedBy?: string | null
  issueDate?: string | null
  expiryDate?: string | null
  fileAttachmentId?: string | null
  fileName?: string | null
  remarks?: string | null
  isCurrent?: boolean
  expiryStatus?: string | null
  daysToExpiry?: number | null
}

export type VendorProfileRecord = {
  id: string
  supplierId: string
  supplierName?: string | null
  supplierCode?: string | null
  supplierContact?: string | null
  supplierEmail?: string | null
  supplierAddress?: string | null
  productCategories?: string | null
  monthlyCapacity?: number | null
  sewingLines?: number | null
  workerCount?: number | null
  leadTimeDays?: number | null
  minOrderQty?: number | null
  approvalStatus?: string | null
  qualityRating?: number | null
  deliveryRating?: number | null
  priceRating?: number | null
  communicationRating?: number | null
  overallRating?: number | null
  ratingNote?: string | null
  remarks?: string | null
  audits: VendorAudit[]
  certificates: VendorCertificate[]
  complianceStatus?: string | null
  expiredCount: number
  expiringCount: number
  nextExpiryDate?: string | null
  nextExpiryItem?: string | null
  auditSummary?: string | null
  auditCount: number
  certificateCount: number
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** VendorProfileParams (supplierName = name or code; productCategory contains). */
export type VendorProfileFilterValues = {
  supplierName: string
  approvalStatus: string
  productCategory: string
  auditType: string
  complianceStatus: string
}

export const EMPTY_FILTERS: VendorProfileFilterValues = {
  supplierName: "",
  approvalStatus: "",
  productCategory: "",
  auditType: "",
  complianceStatus: "",
}

export type AttachedFile = { id: string; name: string }

export type VendorAuditValues = {
  key: string
  id: string
  auditType: string
  auditDate: string
  auditorName: string
  buyer: AppComboboxOption | null
  grade: string
  result: string
  validUntil: string
  file: AttachedFile | null
  remarks: string
  // read only, as stored
  isCurrent: boolean
  expiryStatus: string
  daysToExpiry: number | null
}

export type VendorCertificateValues = {
  key: string
  id: string
  certificateName: string
  certificateNo: string
  issuedBy: string
  issueDate: string
  expiryDate: string
  file: AttachedFile | null
  remarks: string
  isCurrent: boolean
  expiryStatus: string
  daysToExpiry: number | null
}

export type VendorProfileFormValues = {
  supplier: AppComboboxOption | null
  productCategories: string
  monthlyCapacity: string
  sewingLines: string
  workerCount: string
  leadTimeDays: string
  minOrderQty: string
  approvalStatus: string
  qualityRating: string
  deliveryRating: string
  priceRating: string
  communicationRating: string
  ratingNote: string
  remarks: string
  audits: VendorAuditValues[]
  certificates: VendorCertificateValues[]
}

/** What the form shows of the stored profile (read only). */
export type VendorProfileFormInfo = {
  id: string
  supplierCode: string
  supplierContact: string
  supplierEmail: string
  supplierAddress: string
  overallRating: number | null
  complianceStatus: string
  expiredCount: number
  expiringCount: number
  nextExpiryDate: string
  nextExpiryItem: string
  auditSummary: string
}

export function emptyAudit(): VendorAuditValues {
  return {
    key: newKey("vendor-audit"),
    id: "",
    auditType: "BSCI",
    auditDate: "",
    auditorName: "",
    buyer: null,
    grade: "",
    result: "PASSED",
    validUntil: "",
    file: null,
    remarks: "",
    isCurrent: false,
    expiryStatus: "",
    daysToExpiry: null,
  }
}

export function emptyCertificate(): VendorCertificateValues {
  return {
    key: newKey("vendor-certificate"),
    id: "",
    certificateName: "",
    certificateNo: "",
    issuedBy: "",
    issueDate: "",
    expiryDate: "",
    file: null,
    remarks: "",
    isCurrent: false,
    expiryStatus: "",
    daysToExpiry: null,
  }
}

export function emptyFormValues(): VendorProfileFormValues {
  return {
    supplier: null,
    productCategories: "",
    monthlyCapacity: "",
    sewingLines: "",
    workerCount: "",
    leadTimeDays: "",
    minOrderQty: "",
    approvalStatus: "PENDING",
    qualityRating: "",
    deliveryRating: "",
    priceRating: "",
    communicationRating: "",
    ratingNote: "",
    remarks: "",
    audits: [],
    certificates: [],
  }
}

const numberText = (value?: number | null) => (value == null ? "" : String(value))
const fileOf = (id?: string | null, name?: string | null): AttachedFile | null => (id ? { id, name: name || "attachment" } : null)

export function recordToFormValues(record: VendorProfileRecord): VendorProfileFormValues {
  return {
    supplier: option(record.supplierId, record.supplierName),
    productCategories: record.productCategories ?? "",
    monthlyCapacity: numberText(record.monthlyCapacity),
    sewingLines: numberText(record.sewingLines),
    workerCount: numberText(record.workerCount),
    leadTimeDays: numberText(record.leadTimeDays),
    minOrderQty: numberText(record.minOrderQty),
    approvalStatus: record.approvalStatus || "PENDING",
    qualityRating: numberText(record.qualityRating),
    deliveryRating: numberText(record.deliveryRating),
    priceRating: numberText(record.priceRating),
    communicationRating: numberText(record.communicationRating),
    ratingNote: record.ratingNote ?? "",
    remarks: record.remarks ?? "",
    audits: (record.audits ?? []).map((audit) => ({
      key: newKey("vendor-audit"),
      id: audit.id,
      auditType: audit.auditType || "OTHER",
      auditDate: dayOf(audit.auditDate),
      auditorName: audit.auditorName ?? "",
      buyer: option(audit.buyerId, audit.buyerName),
      grade: audit.grade ?? "",
      result: audit.result || "PASSED",
      validUntil: dayOf(audit.validUntil),
      file: fileOf(audit.fileAttachmentId, audit.fileName),
      remarks: audit.remarks ?? "",
      isCurrent: Boolean(audit.isCurrent),
      expiryStatus: audit.expiryStatus ?? "",
      daysToExpiry: audit.daysToExpiry ?? null,
    })),
    certificates: (record.certificates ?? []).map((certificate) => ({
      key: newKey("vendor-certificate"),
      id: certificate.id,
      certificateName: certificate.certificateName ?? "",
      certificateNo: certificate.certificateNo ?? "",
      issuedBy: certificate.issuedBy ?? "",
      issueDate: dayOf(certificate.issueDate),
      expiryDate: dayOf(certificate.expiryDate),
      file: fileOf(certificate.fileAttachmentId, certificate.fileName),
      remarks: certificate.remarks ?? "",
      isCurrent: Boolean(certificate.isCurrent),
      expiryStatus: certificate.expiryStatus ?? "",
      daysToExpiry: certificate.daysToExpiry ?? null,
    })),
  }
}

export const recordToFormInfo = (record: VendorProfileRecord): VendorProfileFormInfo => ({
  id: record.id,
  supplierCode: record.supplierCode ?? "",
  supplierContact: record.supplierContact ?? "",
  supplierEmail: record.supplierEmail ?? "",
  supplierAddress: record.supplierAddress ?? "",
  overallRating: record.overallRating ?? null,
  complianceStatus: record.complianceStatus ?? "NONE",
  expiredCount: record.expiredCount ?? 0,
  expiringCount: record.expiringCount ?? 0,
  nextExpiryDate: dayOf(record.nextExpiryDate),
  nextExpiryItem: record.nextExpiryItem ?? "",
  auditSummary: record.auditSummary ?? "",
})

/** A whole number, null when empty; NaN when it is not one (formErrors says so). */
function wholeNumber(text: string) {
  const value = parseNumber(text)
  if (value == null) return null
  return Number.isInteger(value) ? value : Number.NaN
}

/** The average of the ratings given, to one decimal (as overallRating). */
export function averageRating(values: Pick<VendorProfileFormValues, RatingKey>) {
  const given = RATING_FIELDS.map((field) => Number(values[field.key])).filter((value) => value >= 1 && value <= 5)
  if (given.length === 0) return null
  return Math.round((given.reduce((sum, value) => sum + value, 0) / given.length) * 10) / 10
}

const isBlankAudit = (audit: VendorAuditValues) =>
  !audit.id && !audit.auditDate && !audit.auditorName.trim() && !audit.grade.trim() && !audit.validUntil && !audit.file && !audit.remarks.trim()

const isBlankCertificate = (certificate: VendorCertificateValues) =>
  !certificate.id &&
  !certificate.certificateName.trim() &&
  !certificate.certificateNo.trim() &&
  !certificate.issuedBy.trim() &&
  !certificate.issueDate &&
  !certificate.expiryDate &&
  !certificate.file

/** The checks VendorProfileValidator makes that the form can make first. */
export function formErrors(values: VendorProfileFormValues) {
  const errors: string[] = []
  const today = todayValue()
  if (!values.supplier) errors.push("Pick the supplier (company) this profile is for.")
  const numbers: [string, string][] = [
    ["Monthly capacity", values.monthlyCapacity],
    ["Sewing lines", values.sewingLines],
    ["Workers", values.workerCount],
    ["Lead time", values.leadTimeDays],
    ["Minimum order", values.minOrderQty],
  ]
  for (const [label, text] of numbers) {
    const value = wholeNumber(text)
    if (value != null && (Number.isNaN(value) || value < 0)) errors.push(`${label} must be a whole number, 0 or more.`)
  }
  values.audits.filter((audit) => !isBlankAudit(audit)).forEach((audit, index) => {
    const at = `Audit ${index + 1}`
    if (!audit.auditDate) errors.push(`${at}: the audit date is required.`)
    else if (audit.auditDate > today) errors.push(`${at}: the audit date cannot be in the future.`)
    if (audit.validUntil && audit.auditDate && audit.validUntil < audit.auditDate) errors.push(`${at}: valid until cannot be before the audit date.`)
    if (audit.auditType === "OTHER" && !audit.auditorName.trim()) errors.push(`${at}: name the auditor of an "Other" audit.`)
  })
  values.certificates.filter((certificate) => !isBlankCertificate(certificate)).forEach((certificate, index) => {
    const at = `Certificate ${index + 1}`
    if (!certificate.certificateName.trim()) errors.push(`${at}: the certificate name is required.`)
    if (certificate.issueDate && certificate.issueDate > today) errors.push(`${at}: the issue date cannot be in the future.`)
    if (certificate.expiryDate && certificate.issueDate && certificate.expiryDate < certificate.issueDate) errors.push(`${at}: the expiry date cannot be before the issue date.`)
  })
  return errors
}

const rating = (text: string) => (text ? Number(text) : null)

export function buildVendorProfilePayload(values: VendorProfileFormValues) {
  return {
    supplierId: values.supplier?.value ?? null,
    productCategories: values.productCategories.trim() || null,
    monthlyCapacity: wholeNumber(values.monthlyCapacity),
    sewingLines: wholeNumber(values.sewingLines),
    workerCount: wholeNumber(values.workerCount),
    leadTimeDays: wholeNumber(values.leadTimeDays),
    minOrderQty: wholeNumber(values.minOrderQty),
    approvalStatus: values.approvalStatus || "PENDING",
    qualityRating: rating(values.qualityRating),
    deliveryRating: rating(values.deliveryRating),
    priceRating: rating(values.priceRating),
    communicationRating: rating(values.communicationRating),
    ratingNote: values.ratingNote.trim() || null,
    remarks: values.remarks.trim() || null,
    audits: values.audits
      .filter((audit) => !isBlankAudit(audit))
      .map((audit) => ({
        id: audit.id || null,
        auditType: audit.auditType,
        auditDate: audit.auditDate,
        auditorName: audit.auditorName.trim() || null,
        buyerId: audit.buyer?.value ?? null,
        grade: audit.grade.trim() || null,
        result: audit.result || "PASSED",
        validUntil: audit.validUntil || null,
        fileAttachmentId: audit.file?.id ?? null,
        remarks: audit.remarks.trim() || null,
      })),
    certificates: values.certificates
      .filter((certificate) => !isBlankCertificate(certificate))
      .map((certificate) => ({
        id: certificate.id || null,
        certificateName: certificate.certificateName.trim().replace(/\s+/g, " "),
        certificateNo: certificate.certificateNo.trim() || null,
        issuedBy: certificate.issuedBy.trim() || null,
        issueDate: certificate.issueDate || null,
        expiryDate: certificate.expiryDate || null,
        fileAttachmentId: certificate.file?.id ?? null,
        remarks: certificate.remarks.trim() || null,
      })),
  }
}

export const vendorLabel = (record?: Pick<VendorProfileRecord, "supplierName" | "supplierCode"> | null) =>
  [record?.supplierName, record?.supplierCode].filter(Boolean).join(" · ") || "This vendor profile"

/** "in 12 days", "today", "3 days ago": a row's days to expiry. */
export function daysText(days?: number | null) {
  if (days == null) return ""
  if (days === 0) return "today"
  if (days > 0) return `in ${days} day${days === 1 ? "" : "s"}`
  return `${-days} day${days === -1 ? "" : "s"} ago`
}
