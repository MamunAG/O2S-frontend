"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Loader2, Search, Trash2, Undo2 } from "lucide-react"
import { useRouter } from "@/lib/navigation"
import { toast } from "sonner"

import { commissionRateProblem, commissionRateValues } from "@/features/merchandising/commission/component/commission-rate-fields"

import { AppActionButton } from "@/components/app-action-button"
import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import { selectOptions } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import type { AppConfigurationPlacement } from "@/components/app-configuration-trigger"
import { DocumentNumberFormatPopover } from "@/components/app-document-number-format"
import { ModulePageHeader } from "@/components/module-page-header"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { fetchCompanies } from "@/features/app-config/company/company.service"
import { fetchEmployee, fetchEmployees } from "@/features/hr-payroll/employee/employee.service"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { fetchBuyers } from "@/features/merchandising/buyers/buyer.service"
import { createColor, fetchColor, fetchColors, updateColor } from "@/features/merchandising/colors/color.service"
import { createSize, fetchSize, fetchSizes, updateSize } from "@/features/merchandising/sizes/size.service"
import { createStyle, fetchStyle, fetchStyles, updateStyle } from "@/features/merchandising/styles/style.service"
import { EMPTY_FORM_VALUES as EMPTY_STYLE_FORM_VALUES, styleFormValuesFromRecord } from "@/features/merchandising/styles/style.types"
import { useRowReminders } from "@/features/reminders/use-row-reminders"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActiveJobsSection, EmptyState } from "./component/active-jobs-section"
import { DeletedJobsSection, type DeletedJobActionMode } from "./component/deleted-jobs-section"
import { JobAmendmentEditDialog, JobConfirmationCard, JobConfirmDialog } from "./component/job-confirmation-section"
import { JobFormDialog } from "./component/job-form-dialog"
import { JobPoSummaryDialog } from "./component/job-po-summary-dialog"
import { JobPoUploadDialog } from "./component/job-po-upload-dialog"
import {
  analyzeJobAiAssistFile,
  createJob,
  downloadJobPoDetailsUploadTemplate,
  downloadJobPoSummaryExport,
  downloadJobsExport,
  fetchJob,
  fetchJobPoSummary,
  fetchJobs,
  fetchNextJobNumber,
  JobPoUploadReportError,
  permanentlyDeleteJob,
  resolveJobAiAssistRow,
  restoreJob,
  softDeleteJob,
  updateJob,
  verifyJobPoDetailsUpload,
} from "./job.service"
import { fetchPriceQuotation } from "@/features/merchandising/price-quotations/price-quotation.api"
import {
  confirmJob,
  downloadAttachment,
  fetchJobAgreedPrice,
  loadJobQuotationOptions,
  saveBlob,
  unconfirmJob,
  updateJobAmendment,
  uploadFile,
  type ApiContext,
  type JobAmendmentEditValues,
  type JobConfirmationAnswer,
} from "./job.api"
import {
  EMPTY_AMENDMENT_FIELDS,
  EMPTY_FILTERS,
  jobLineKey,
  jobTrackedChanges,
  quickAddKey,
  type JobAccessRules,
  type JobAmendmentRecord,
  type JobFile,
  type JobAiAssistRow,
  type JobDetailFormValues,
  type JobDetailRecord,
  type JobFilterValues,
  type JobFormError,
  type JobFormValues,
  type JobPoSummaryResult,
  type JobPoUploadMissingGroup,
  type JobPoUploadMissingItem,
  type JobPoUploadQuickAdd,
  type JobPoUploadState,
  type JobRecord,
  type PaginationMeta,
} from "./job.types"

// "view": where a save lands (R32): the saved job read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

const MENU_NAME = "Job Entry"

const NO_ACCESS: JobAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: JobAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

const DEFAULT_FORM_VALUES: JobFormValues = {
  jobNo: "",
  companyId: "",
  buyerId: "",
  merchandiserId: "",
  ordertype: "",
  totalPoQty: "0",
  poReceiveDate: "",
  isActive: true,
  commissionType: "",
  commissionRate: "",
  commissionPaidBy: "BUYER",
  priceQuotationId: "",
  priceQuotationLabel: "",
  jobDetails: [],
  amendment: EMPTY_AMENDMENT_FIELDS,
}

const EMPTY_AMENDMENT_EDIT: JobAmendmentEditValues = {
  reason: "",
  date: "",
  buyerReference: "",
  file: null,
  buyerConfirmedDate: "",
  buyerConfirmedByName: "",
}

/** M-13: the amendment fields a save of a confirmed job needs, as errors in the Confirmation section. */
function amendmentErrors(values: JobFormValues): JobFormError[] {
  const a = values.amendment
  const errors: string[] = []
  if (!a.reason.trim()) {
    errors.push(
      a.entryType === "CORRECTION"
        ? "The order is confirmed: say what was wrong to save this as a correction."
        : "The order is confirmed: give the reason to save this change as an amendment (or save it as a correction).",
    )
  }
  if (a.entryType === "AMENDMENT") {
    const today = localDay()
    if (a.date && a.date > today) errors.push("The amendment date cannot be in the future.")
    if (a.buyerConfirmedDate && a.buyerConfirmedDate > today) errors.push("The buyer's confirmation date cannot be in the future.")
    if (a.buyerConfirmedDate && a.buyerConfirmedDate < (a.date || today)) errors.push("The buyer cannot confirm an amendment before its date.")
    if (a.buyerConfirmedByName.trim() && !a.buyerConfirmedDate) errors.push("Give the date the buyer confirmed the amendment.")
  }
  return errors.map((message) => ({ section: "confirmation" as const, message }))
}

/** A history row as the edit dialog's values. */
function amendmentEditValues(row: JobAmendmentRecord): JobAmendmentEditValues {
  return {
    reason: row.reason ?? "",
    date: row.amendmentDate ? String(row.amendmentDate).slice(0, 10) : "",
    buyerReference: row.buyerReference ?? "",
    file: row.fileAttachmentId ? { id: row.fileAttachmentId, name: row.fileName || "Buyer's file" } : null,
    buyerConfirmedDate: row.buyerConfirmedDate ? String(row.buyerConfirmedDate).slice(0, 10) : "",
    buyerConfirmedByName: row.buyerConfirmedByName ?? "",
  }
}

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

/** The API's document number format name for jobs (JobEndpoints.menuName): key "job-document-number-format". */
const JOB_DOCUMENT_NUMBER_FORMAT_PAGE = "Job"
/** The format the API uses while the organization has saved none (CONFIG_APP_PAGE_CONFIGURATION "Job"). */
const JOB_DEFAULT_DOCUMENT_NUMBER_FORMAT = "JOB-{{GrossSerial}}"

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

function getJobPoNumbers(job?: JobRecord | null) {
  const values = (job?.jobDetails ?? [])
    .map((detail) => detail.purchaseOrder?.pono?.trim())
    .filter((value): value is string => Boolean(value))
  return [...new Set(values)]
}

/** The name shown in dialogs and the recently-deleted banner. */
function getJobLabel(job?: JobRecord | null) {
  return job?.jobNo?.trim() || job?.jobDetails?.[0]?.purchaseOrder?.pono?.trim() || "this job"
}

function formatDetailNumberForInput(value: string | number | null | undefined) {
  if (value == null || value === "") return "0"
  const numericValue = Number(value)
  return Number.isFinite(numericValue) ? String(numericValue) : String(value)
}

function formatStyleLabel(styleNo?: string | null, styleName?: string | null) {
  const normalizedStyleNo = styleNo?.trim() ?? ""
  const normalizedStyleName = styleName?.trim() ?? ""
  if (normalizedStyleNo && normalizedStyleName) return `${normalizedStyleNo} - ${normalizedStyleName}`
  return normalizedStyleNo || normalizedStyleName
}

function detailToFormValue(detail: JobDetailRecord): JobDetailFormValues {
  return {
    id: detail.id || crypto.randomUUID(),
    pono: detail.purchaseOrder?.pono ?? "",
    styleId: detail.styleId ?? "",
    styleLabel: formatStyleLabel(detail.style?.styleNo, detail.style?.styleName) || "",
    sizeId: detail.sizeId == null ? "" : String(detail.sizeId),
    sizeLabel: detail.size?.sizeName ?? "",
    colorId: detail.colorId == null ? "" : String(detail.colorId),
    colorLabel: detail.color?.colorDisplayName?.trim() || detail.color?.colorName?.trim() || "",
    seasonId: detail.seasonId ?? "",
    seasonLabel: detail.seasonName ?? "",
    quantity: formatDetailNumberForInput(detail.quantity),
    fob: formatDetailNumberForInput(detail.fob),
    cm: formatDetailNumberForInput(detail.cm),
    deliveryDate: detail.deliveryDate ? String(detail.deliveryDate).slice(0, 10) : "",
    cuttingLimitPercentage: formatDetailNumberForInput(detail.cuttingLimitPercentage),
    remarks: detail.remarks ?? "",
  }
}

function totalQuantity(details: JobDetailFormValues[]) {
  return String(details.reduce((total, detail) => total + (Number(detail.quantity) || 0), 0))
}

/** Hands a downloaded file to the browser to save. */
function saveFile(blob: Blob, fileName: string) {
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

/** Today's date on this device, yyyy-MM-dd. */
function localDay() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
}

function normalizeJobFormErrors(values: JobFormValues): JobFormError[] {
  const errors: JobFormError[] = []
  if (!values.companyId.trim()) errors.push({ section: "basic-info", message: "Company is required." })
  if (!values.buyerId.trim()) errors.push({ section: "basic-info", message: "Buyer is required." })
  if (values.jobDetails.length === 0) errors.push({ section: "details", message: "At least one PO detail row is required." })
  const commissionProblem = commissionRateProblem(values)
  if (commissionProblem) errors.push({ section: "status", message: commissionProblem })
  values.jobDetails.forEach((detail, index) => {
    if (!detail.pono.trim()) errors.push({ section: "details", message: `Row ${index + 1}: PO number is required.` })
    if (!detail.styleId.trim()) errors.push({ section: "details", message: `Row ${index + 1}: Style is required.` })
    if (!detail.sizeId.trim()) errors.push({ section: "details", message: `Row ${index + 1}: Size is required.` })
    if (!detail.colorId.trim()) errors.push({ section: "details", message: `Row ${index + 1}: Color is required.` })
  })
  return errors
}

function getSuggestedJobNoFromMessage(message: string) {
  const match = message.match(/next available job number is\s+([^\s.]+)/i)
  return match?.[1] ?? ""
}

function isSuggestedJobNoError(error: JobFormError) {
  return error.message.includes("next available job number")
}

function DeleteConfirmDialog({
  open,
  job,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  job: JobRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete job</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-slate-900 dark:text-slate-100">{getJobLabel(job)}</span> মুছে ফেলা জবের তালিকায় যাবে। স্থায়ীভাবে
            মোছার আগে সেখান থেকে আবার ফিরিয়ে আনা যাবে।
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={working}>
            {working ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function DeletedActionDialog({
  open,
  action,
  job,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  action: DeletedJobActionMode
  job: JobRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{action === "restore" ? "Restore job" : "Delete job permanently"}</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-slate-900 dark:text-slate-100">{getJobLabel(job)}</span>{" "}
            {action === "restore"
              ? "আবার সক্রিয় জবের তালিকায় ফিরবে।"
              : "আর তার PO লাইন স্থায়ীভাবে মুছে যাবে; এটা আর ফেরানো যাবে না।"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant={action === "restore" ? "default" : "destructive"} onClick={onConfirm} disabled={working}>
            {working ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {action === "restore" ? "Restore" : "Delete permanently"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function PageSkeleton() {
  return (
    <>
      <Card className={CARD_CLASS}>
        <CardContent className="px-3 py-2 sm:px-4">
          <div className="space-y-2">
            <div className="h-6 w-56 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-full max-w-md rounded-full bg-slate-200 dark:bg-slate-800" />
          </div>
        </CardContent>
      </Card>
      <Card className={CARD_CLASS}>
        <CardContent className="p-6">
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
            <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-900" />
          </div>
        </CardContent>
      </Card>
      <Card className={CARD_CLASS}>
        <CardContent className="px-3 py-2 sm:px-4">
          <div className="h-5 w-44 rounded-full bg-slate-200 dark:bg-slate-800" />
        </CardContent>
      </Card>
    </>
  )
}

// What a merchandiser is usually reminded of on a job (offered while typing; any text is fine).
const JOB_REMINDER_SUGGESTIONS = [
  "Fabric dyeing approval",
  "Lab dip approval",
  "Fabric receive",
  "Accessories receive",
  "Trims approval",
  "PP sample approval",
  "Size set approval",
  "Cutting start",
  "Sewing start",
  "Final inspection",
  "Ex-factory",
  "Payment follow-up",
]

export function JobWorkspace({ apiUrl, fromQuotation }: { apiUrl: string; fromQuotation?: string }) {
  const router = useRouter()
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [jobs, setJobs] = useState<JobRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<JobFilterValues>(EMPTY_FILTERS)

  const [deletedJobs, setDeletedJobs] = useState<JobRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<JobFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorErrors, setEditorErrors] = useState<JobFormError[]>([])
  const [editorValues, setEditorValues] = useState<JobFormValues>(DEFAULT_FORM_VALUES)
  const [editorJobNo, setEditorJobNo] = useState("")
  const [editorSuggestedJobNo, setEditorSuggestedJobNo] = useState("")
  const [selectedCompany, setSelectedCompany] = useState<AppComboboxOption | null>(null)
  const [selectedBuyer, setSelectedBuyer] = useState<AppComboboxOption | null>(null)
  const [selectedMerchandiser, setSelectedMerchandiser] = useState<AppComboboxOption | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  // Goes up whenever the editor opens or closes, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  // The PO details upload of the open editor: the check's answer, then its lines added to the form.
  const [poUpload, setPoUpload] = useState<JobPoUploadState | null>(null)
  const [poTemplateDownloading, setPoTemplateDownloading] = useState(false)
  // Goes up for every file checked and when the dialog closes, so a slow answer for an earlier file is dropped.
  const uploadSessionRef = useRef(0)

  const [exporting, setExporting] = useState(false)

  const [poSummaryOpen, setPoSummaryOpen] = useState(false)
  const [poSummaryInitialPoNumbers, setPoSummaryInitialPoNumbers] = useState<string[]>([])

  const [deleteTarget, setDeleteTarget] = useState<JobRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<JobRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<JobRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedJobActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])

  // M-13: the job as stored (what the buyer confirmed is compared with the form), and the confirmation / history dialogs.
  const [editorRecord, setEditorRecord] = useState<JobRecord | null>(null)
  const [confirmStep, setConfirmStep] = useState<{ date: string; error: string } | null>(null)
  const [unconfirmOpen, setUnconfirmOpen] = useState(false)
  const [stepWorking, setStepWorking] = useState(false)
  const [amendmentEdit, setAmendmentEdit] = useState<{ row: JobAmendmentRecord; values: JobAmendmentEditValues; error: string } | null>(null)
  const [amendmentWorking, setAmendmentWorking] = useState(false)

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: JobAccessRules; error: string } | null>(null)
  const access = loadedAccess?.rules ?? null

  const requestKey = JSON.stringify([
    page, limit, activeFilters, deletedPage, deletedLimit, deletedFilters, organizationId, refreshVersion,
  ])
  const [loaded, setLoaded] = useState<{ key: string; organizationId: string | undefined; error: string } | null>(null)
  const loading = loaded?.key !== requestKey
  const error = !loading && loaded ? loaded.error : ""

  const handleAuthFailure = useCallback((message: string) => {
    if (!isAuthFailure(message)) return false
    endSession()
    return true
  }, [])

  /** The stored token, or null after sending the user to sign in. */
  const readToken = useCallback(() => {
    const token = window.localStorage.getItem("access_token")
    if (!token) handleAuthFailure("Your session expired. Please sign in again.")
    return token
  }, [handleAuthFailure])

  const closePoUpload = useCallback(() => {
    uploadSessionRef.current += 1
    setPoUpload(null)
  }, [])

  const closeEditor = useCallback(() => {
    editorSessionRef.current += 1
    closePoUpload()
    setEditorOpen(false)
    setEditorValues(DEFAULT_FORM_VALUES)
    setSelectedCompany(null)
    setSelectedBuyer(null)
    setSelectedMerchandiser(null)
    setEditorJobNo("")
    setEditorSuggestedJobNo("")
    setEditorErrors([])
    setEditorLoading(false)
    setEditorSubmitting(false)
    setEditingId(null)
    setEditorRecord(null)
    setConfirmStep(null)
    setUnconfirmOpen(false)
    setAmendmentEdit(null)
  }, [closePoUpload])

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = (event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()) || ""
      if (next === selectedOrganizationId) return
      setSelectedOrganizationId(next)
      // the filters, the pages and anything open belong to the organization just left
      setPage(1)
      setActiveFilters(EMPTY_FILTERS)
      setDeletedPage(1)
      setDeletedFilters(EMPTY_FILTERS)
      closeEditor()
      setPoSummaryOpen(false)
      setDeleteTarget(null)
      setRecentlyDeleted(null)
      setPendingTarget(null)
      setPendingMode(null)
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [closeEditor, selectedOrganizationId])

  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  // What the user may do here; a global admin skips the menu check.
  useEffect(() => {
    const token = readToken()
    if (!token) return

    let cancelled = false
    const isAdmin = parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin"
    const request: Promise<JobAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your Job Entry access right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoadedAccess({ key: accessKey, rules: NO_ACCESS, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [accessKey, apiUrl, handleAuthFailure, organizationId, readToken])

  const canLoad = loadedAccess?.key === accessKey && loadedAccess.rules.canView

  // Loads the active and the deleted page together; a newer request cancels the older one's result.
  useEffect(() => {
    if (!canLoad) return

    const token = readToken()
    if (!token) return

    let cancelled = false

    Promise.all([
      fetchJobs({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId }),
      fetchJobs({
        apiUrl,
        accessToken: token,
        page: deletedPage,
        limit: deletedLimit,
        filters: deletedFilters,
        deletedOnly: true,
        organizationId,
      }),
    ])
      .then(([active, deleted]) => {
        if (cancelled) return
        setJobs(active.items)
        setMeta(active.meta)
        setDeletedJobs(deleted.items)
        setDeletedMeta(deleted.meta)
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load jobs right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, apiUrl, canLoad, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // ---------- lookups ----------

  const loadCompanyOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }
      const response = await fetchCompanies({
        apiUrl, accessToken: token, page: lookupPage, limit: lookupLimit, filters: { name: query, isActive: "true" }, organizationId,
      })
      return {
        items: response.items.map((company) => ({ value: company.id, label: company.displayName?.trim() || company.name })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  const loadBuyerOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }
      const response = await fetchBuyers({
        apiUrl, accessToken: token, page: lookupPage, limit: lookupLimit, filters: { name: query, isActive: "true" }, organizationId,
      })
      return {
        items: response.items.map((buyer) => ({ value: buyer.id, label: buyer.displayName?.trim() || buyer.name })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  const loadEmployeeOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }
      const response = await fetchEmployees({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { employeeName: query, isActive: "true" },
        organizationId: selectedOrganizationId,
      })
      return {
        items: response.items.map((employee) => ({
          value: employee.id,
          label: [employee.employeeCode?.trim(), employee.employeeName?.trim()].filter(Boolean).join(" - ") || employee.id,
        })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, readToken, selectedOrganizationId],
  )

  const editorBuyerId = editorValues.buyerId.trim()

  const loadStyleOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams) => {
      if (!editorBuyerId) return { items: [], hasNextPage: false }
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }
      const response = await fetchStyles({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { styleNo: query, buyerId: editorBuyerId, isActive: "true" },
        organizationId,
      })
      return {
        items: response.items.map((style) => ({ value: style.id, label: formatStyleLabel(style.styleNo, style.styleName) || style.id })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, editorBuyerId, organizationId, readToken],
  )

  // "Add by style": the style's own sizes (a PO detail row each) and colors.
  const loadStyleSizes = useCallback(
    async (styleId: string) => {
      const token = readToken()
      if (!token) throw new Error("Your session has ended. Sign in again.")
      const style = await fetchStyle({ apiUrl, accessToken: token, id: styleId, organizationId })
      return {
        sizes: (style.styleToSizeMaps ?? []).map((map) => ({
          value: map.sizeId,
          label: map.size?.sizeName?.trim() || map.sizeId,
        })),
        colors: (style.styleToColorMaps ?? []).map((map) => ({
          value: map.colorId,
          label: map.color?.colorDisplayName?.trim() || map.color?.colorName?.trim() || map.colorId,
        })),
      }
    },
    [apiUrl, organizationId, readToken],
  )

  const loadSizeOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }
      const response = await fetchSizes({
        apiUrl, accessToken: token, page: lookupPage, limit: lookupLimit, filters: { sizeName: query }, organizationId,
      })
      return {
        items: response.items
          .filter((size) => size.deleted_at == null && size.isActive !== false)
          .map((size) => ({ value: String(size.id), label: size.sizeName })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  const loadColorOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }
      const response = await fetchColors({
        apiUrl, accessToken: token, page: lookupPage, limit: lookupLimit, filters: { colorName: query }, organizationId,
      })
      return {
        items: response.items
          .filter((color) => color.deleted_at == null && color.isActive !== false)
          .map((color) => ({ value: String(color.id), label: color.colorDisplayName?.trim() || color.colorName })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  // A line's Season picker: the organization's active seasons, newest first (select-options, no menu needed).
  const loadSeasonOptions = useCallback(
    (params: AppComboboxLoadParams) =>
      selectOptions({ apiUrl, organizationId: organizationId ?? "" }, "/merchandising/season", (r) => String(r.name ?? ""), {
        name: params.query,
        isActive: true,
        pageNumber: params.page,
        pageSize: params.limit,
      }),
    [apiUrl, organizationId],
  )

  // The list's Team filter (M-20): the organization's merchandiser teams (select-options, no menu needed).
  const loadTeamOptions = useCallback(
    (params: AppComboboxLoadParams) =>
      selectOptions({ apiUrl, organizationId: organizationId ?? "" }, "/merchandising/merchandiser-team", (r) => String(r.name ?? ""), {
        name: params.query,
        pageNumber: params.page,
        pageSize: params.limit,
      }),
    [apiUrl, organizationId],
  )

  // ---------- editor ----------

  const updateEditorValues = useCallback((values: JobFormValues) => {
    if (editorSuggestedJobNo && values.jobNo !== editorValues.jobNo) {
      setEditorSuggestedJobNo("")
      setEditorErrors((current) => current.filter((error) => !isSuggestedJobNoError(error)))
    }
    setEditorValues({ ...values, totalPoQty: totalQuantity(values.jobDetails) })
  }, [editorSuggestedJobNo, editorValues.jobNo])

  const openCreateDialog = useCallback(() => {
    const session = ++editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    closePoUpload()
    setEditorMode("create")
    setEditingId(null)
    setEditorRecord(null)
    setEditorValues(DEFAULT_FORM_VALUES)
    setSelectedCompany(null)
    setSelectedBuyer(null)
    setSelectedMerchandiser(null)
    setEditorJobNo("Loading...")
    setEditorSuggestedJobNo("")
    setEditorErrors([])
    setEditorLoading(false)
    setEditorOpen(true)

    const token = readToken()
    if (!token) return

    // The number a new job would get now (a preview; the save gives the real one).
    fetchNextJobNumber({ apiUrl, accessToken: token, organizationId })
      .then((next) => {
        if (!isCurrent()) return
        setEditorJobNo(next.jobNo)
        setEditorValues((current) => (current.jobNo.trim() ? current : { ...current, jobNo: next.jobNo }))
      })
      .catch((caught: unknown) => {
        if (!isCurrent()) return
        const message = errorMessage(caught, "Unable to load the next job number right now.")
        if (handleAuthFailure(message)) return
        setEditorJobNo("Unavailable")
        toast.error(message)
      })
  }, [apiUrl, closePoUpload, handleAuthFailure, organizationId, readToken])

  // ---------- M-04: the accepted price quotation ----------

  const loadPriceQuotationOptions = useCallback(
    (params: AppComboboxLoadParams) =>
      editorBuyerId ? loadJobQuotationOptions(ctx, params, editorBuyerId) : Promise.resolve({ items: [], hasNextPage: false }),
    [ctx, editorBuyerId],
  )

  /** A style just picked on lines: the latest accepted quotation's agreed price for the buyer + style becomes their FOB. */
  const fillAgreedFob = useCallback(
    (detailIds: string[], styleId: string) => {
      if (!editorBuyerId || detailIds.length === 0) return
      const session = editorSessionRef.current
      const ids = new Set(detailIds)
      fetchJobAgreedPrice(ctx, editorBuyerId, styleId)
        .then((agreed) => {
          if (!agreed || editorSessionRef.current !== session) return
          setEditorValues((current) => {
            if (current.buyerId !== editorBuyerId) return current
            return {
              ...current,
              jobDetails: current.jobDetails.map((detail) => {
                // Only while the line still has that style (the user may have picked another meanwhile).
                if (!ids.has(detail.id) || detail.styleId !== styleId) return detail
                return { ...detail, fob: String(agreed.agreedPrice) }
              }),
            }
          })
          toast(`FOB ${agreed.agreedPrice} from ${agreed.quotationNo} (the agreed price for this style).`)
        })
        .catch((caught: unknown) => {
          const message = errorMessage(caught, "Unable to read the agreed price for the style.")
          if (!handleAuthFailure(message)) toast.error(message)
        })
    },
    [ctx, editorBuyerId, handleAuthFailure],
  )

  // Price Quotations' "Create job" (?fromQuotation=<id>): a new job with the buyer, the quotation and a line per style
  // at the agreed price; PO, colour, size and delivery are filled in here.
  const fromQuotationHandled = useRef(false)
  const canCreateJobs = access?.canCreate
  useEffect(() => {
    if (!fromQuotation || canCreateJobs == null || fromQuotationHandled.current) return
    fromQuotationHandled.current = true
    // The link is used once: the address goes back to the plain page.
    router.replace("/merchandising/production/orders/purchase-order")
    if (!canCreateJobs) {
      toast.error("You do not have permission to create jobs.")
      return
    }
    fetchPriceQuotation(ctx, fromQuotation)
      .then((quotation) => {
        if (quotation.status !== "ACCEPTED") {
          toast.error(`Quotation ${quotation.quotationNo ?? ""} is not accepted, so no job can be made from it.`)
          return
        }
        openCreateDialog()
        setSelectedBuyer({ value: quotation.buyerId, label: quotation.buyerName || quotation.buyerId })
        setEditorValues((current) => {
          const jobDetails = (quotation.details ?? []).map((line) => ({
            id: crypto.randomUUID(),
            pono: "",
            styleId: line.styleId,
            styleLabel: line.styleNo || line.styleId,
            sizeId: "",
            sizeLabel: "",
            colorId: "",
            colorLabel: "",
            seasonId: "",
            seasonLabel: "",
            quantity: String(line.quantity ?? 0),
            fob: String(line.agreedPrice ?? line.quotedPrice ?? 0),
            cm: "0",
            deliveryDate: "",
            cuttingLimitPercentage: "0",
            remarks: "",
          }))
          return {
            ...current,
            buyerId: quotation.buyerId,
            priceQuotationId: quotation.id,
            priceQuotationLabel: quotation.quotationNo || quotation.id,
            jobDetails,
            totalPoQty: totalQuantity(jobDetails),
          }
        })
        toast.success(`A new job from ${quotation.quotationNo ?? "the quotation"}: add the PO, colour and size of each line, then save.`)
      })
      .catch((caught: unknown) => {
        const message = errorMessage(caught, "Unable to read the price quotation.")
        if (!handleAuthFailure(message)) toast.error(message)
      })
  }, [canCreateJobs, ctx, fromQuotation, handleAuthFailure, openCreateDialog, router])

  // After the organization's job number format is saved (Configuration): the preview number again, and the Job No field
  // too while it still holds the old preview (a number the user typed is kept).
  function refreshNextJobNumber() {
    if (editorMode !== "create") return
    const session = editorSessionRef.current
    const previous = editorJobNo
    const token = readToken()
    if (!token) return

    fetchNextJobNumber({ apiUrl, accessToken: token, organizationId })
      .then((next) => {
        if (editorSessionRef.current !== session) return
        setEditorJobNo(next.jobNo)
        setEditorValues((current) =>
          !current.jobNo.trim() || current.jobNo.trim() === previous.trim() ? { ...current, jobNo: next.jobNo } : current,
        )
      })
      .catch((caught: unknown) => {
        if (editorSessionRef.current !== session) return
        const message = errorMessage(caught, "Unable to load the next job number right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
      })
  }

  // R32: loads a job into the open dialog, as its edit form or (after a save) its read-only view
  const openRecord = useCallback(async (id: string, mode: EditorMode) => {
    const session = ++editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    closePoUpload()
    setEditorMode(mode)
    setEditingId(id)
    setEditorValues(DEFAULT_FORM_VALUES)
    setSelectedCompany(null)
    setSelectedBuyer(null)
    setSelectedMerchandiser(null)
    setEditorJobNo("")
    setEditorSuggestedJobNo("")
    setEditorErrors([])
    setEditorOpen(true)
    setEditorLoading(true)

    try {
      const token = readToken()
      if (!token) return

      const record = await fetchJob({ apiUrl, accessToken: token, id, organizationId })
      let merchandiser: AppComboboxOption | null = null
      if (record.merchandiserId) {
        try {
          const employee = await fetchEmployee({ apiUrl, accessToken: token, id: record.merchandiserId, organizationId: selectedOrganizationId })
          merchandiser = {
            value: employee.id,
            label: [employee.employeeCode?.trim(), employee.employeeName?.trim()].filter(Boolean).join(" - ") || employee.id,
          }
        } catch {
          merchandiser = {
            value: record.merchandiserId,
            label: record.merchandiser?.employeeName?.trim() || record.merchandiser?.employeeCode?.trim() || record.merchandiserId,
          }
        }
      }
      if (!isCurrent()) return

      setEditorValues({
        jobNo: record.jobNo ?? "",
        companyId: record.companyId ?? "",
        buyerId: record.buyerId ?? "",
        merchandiserId: record.merchandiserId == null ? "" : String(record.merchandiserId),
        ordertype: record.ordertype ?? "",
        totalPoQty: String(record.totalPoQty ?? 0),
        poReceiveDate: record.poReceiveDate ? String(record.poReceiveDate).slice(0, 10) : "",
        isActive: record.isActive !== false,
        ...commissionRateValues(record),
        priceQuotationId: record.priceQuotationId ?? "",
        priceQuotationLabel: record.priceQuotationNo || record.priceQuotationId || "",
        jobDetails: (record.jobDetails ?? []).map(detailToFormValue),
        amendment: EMPTY_AMENDMENT_FIELDS,
      })
      setEditorRecord(record)
      setEditorJobNo(record.jobNo ?? "")
      setSelectedCompany({ value: record.companyId, label: record.company?.displayName?.trim() || record.company?.name?.trim() || record.companyId })
      setSelectedBuyer({ value: record.buyerId, label: record.buyer?.displayName?.trim() || record.buyer?.name?.trim() || record.buyerId })
      setSelectedMerchandiser(merchandiser)
    } catch (caught) {
      if (!isCurrent()) return
      const message = errorMessage(caught, "Unable to load the job right now.")
      if (!handleAuthFailure(message)) {
        setEditorErrors([{ section: "basic-info", message }])
        toast.error(message)
      }
    } finally {
      if (isCurrent()) setEditorLoading(false)
    }
  }, [apiUrl, closePoUpload, handleAuthFailure, organizationId, readToken, selectedOrganizationId])

  const openEditDialog = useCallback((id: string) => openRecord(id, "edit"), [openRecord])

  async function submitEditor(values: JobFormValues) {
    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    const nextValues = { ...values, totalPoQty: totalQuantity(values.jobDetails) }
    // M-13: a confirmed job whose tracked values changed is saved as an amendment or a correction.
    const withAmendment = editorMode !== "create" && Boolean(editorRecord?.isConfirmed && jobTrackedChanges(editorRecord, nextValues))
    const validationErrors = [...normalizeJobFormErrors(nextValues), ...(withAmendment ? amendmentErrors(nextValues) : [])]
    if (validationErrors.length) {
      setEditorErrors(validationErrors)
      toast.error("Please complete the required job fields.")
      return
    }

    setEditorSubmitting(true)
    setEditorErrors([])
    try {
      const token = readToken()
      if (!token) return

      // R32: the dialog stays open on the saved job, read only (Close | Add New | Edit), read back from the API.
      let savedId: string | null = null
      if (editorMode === "create") {
        const created = await createJob({ apiUrl, accessToken: token, payload: nextValues, organizationId })
        savedId = created.id == null ? null : String(created.id)
        toast.success(`Job ${created.jobNo || "record"} has been created successfully.`)
      } else if (editingId) {
        await updateJob({ apiUrl, accessToken: token, id: editingId, payload: nextValues, withAmendment, organizationId })
        savedId = editingId
        toast.success(
          withAmendment
            ? nextValues.amendment.entryType === "CORRECTION"
              ? "Job updated; the correction is in its history."
              : "Job updated; the amendment is in its history."
            : "Job updated successfully.",
        )
      }
      triggerRefresh()
      if (isCurrent()) {
        setEditorSubmitting(false)
        if (savedId) void openRecord(savedId, "view")
        else closeEditor()
      }
    } catch (caught) {
      const message = errorMessage(caught, "Unable to save the job right now.")
      if (handleAuthFailure(message)) return
      if (isCurrent()) {
        setEditorSuggestedJobNo(getSuggestedJobNoFromMessage(message))
        setEditorErrors([{ section: "basic-info", message }])
      }
      toast.error(message)
    } finally {
      if (isCurrent()) setEditorSubmitting(false)
    }
  }

  // ---------- order confirmation and amendment history (M-13) ----------

  const editorChanges = useMemo(
    () => (editorMode !== "create" && editorRecord?.isConfirmed ? jobTrackedChanges(editorRecord, editorValues) : null),
    [editorMode, editorRecord, editorValues],
  )

  /** The confirmation and history the API answered, onto the stored job; the form keeps what was typed. */
  function applyConfirmation(answer: JobConfirmationAnswer | null | undefined) {
    if (!answer) return
    setEditorRecord((current) =>
      current
        ? {
            ...current,
            isConfirmed: answer.isConfirmed,
            confirmedDate: answer.confirmedDate,
            confirmedByName: answer.confirmedByName,
            amendmentNo: answer.amendmentNo,
            lastAmendmentDate: answer.lastAmendmentDate,
            amendments: answer.amendments ?? [],
          }
        : current,
    )
    triggerRefresh()
  }

  function reportError(caught: unknown, fallback: string) {
    const message = errorMessage(caught, fallback)
    if (!handleAuthFailure(message)) toast.error(message)
    return message
  }

  async function confirmOrder() {
    if (!editingId || !confirmStep) return
    const session = editorSessionRef.current
    setStepWorking(true)
    try {
      const answer = await confirmJob(ctx, editingId, confirmStep.date)
      if (editorSessionRef.current !== session) return
      applyConfirmation(answer)
      setConfirmStep(null)
      toast.success("Order confirmed. Later changes of its lines are saved as amendments or corrections.")
    } catch (caught) {
      const message = reportError(caught, "Unable to confirm the order.")
      if (editorSessionRef.current === session) setConfirmStep((current) => (current ? { ...current, error: message } : current))
    } finally {
      setStepWorking(false)
    }
  }

  async function unconfirmOrder() {
    if (!editingId) return
    const session = editorSessionRef.current
    setStepWorking(true)
    try {
      const answer = await unconfirmJob(ctx, editingId)
      if (editorSessionRef.current !== session) return
      applyConfirmation(answer)
      setEditorValues((current) => ({ ...current, amendment: EMPTY_AMENDMENT_FIELDS }))
      setUnconfirmOpen(false)
      toast.success("The order is no longer confirmed.")
    } catch (caught) {
      reportError(caught, "Unable to take the confirmation back.")
    } finally {
      setStepWorking(false)
    }
  }

  async function saveAmendmentEdit() {
    if (!editingId || !amendmentEdit) return
    const session = editorSessionRef.current
    setAmendmentWorking(true)
    try {
      const answer = await updateJobAmendment(ctx, editingId, amendmentEdit.row, amendmentEdit.values)
      if (editorSessionRef.current !== session) return
      applyConfirmation(answer)
      setAmendmentEdit(null)
      toast.success(amendmentEdit.row.entryType === "CORRECTION" ? "Correction updated successfully." : "Amendment updated successfully.")
    } catch (caught) {
      const message = reportError(caught, "Unable to save the amendment.")
      if (editorSessionRef.current === session) setAmendmentEdit((current) => (current ? { ...current, error: message } : current))
    } finally {
      setAmendmentWorking(false)
    }
  }

  async function uploadBuyerFile(file: File): Promise<JobFile> {
    const uploaded = await uploadFile(ctx, file)
    if (!uploaded?.id) throw new Error("The file was uploaded, but the API did not return it.")
    return { id: String(uploaded.id), name: uploaded.fileName || file.name }
  }

  async function downloadBuyerFile(file: JobFile) {
    try {
      saveBlob(await downloadAttachment(ctx, file.id), file.name || "buyer-file")
    } catch (caught) {
      reportError(caught, "The file could not be downloaded.")
    }
  }

  async function analyzeAiAssistFile(file: File): Promise<JobAiAssistRow[]> {
    const token = readToken()
    if (!token) return []

    try {
      const result = await analyzeJobAiAssistFile({ apiUrl, accessToken: token, file, organizationId })
      toast.success(`AI Assist extracted ${result.rows.length} row${result.rows.length === 1 ? "" : "s"}.`)
      return result.rows
    } catch (caught) {
      const message = errorMessage(caught, "Unable to analyze this file right now.")
      if (!handleAuthFailure(message)) toast.error(message)
      throw caught
    }
  }

  async function resolveAiAssistRowMasterData({ row, buyerId }: { row: JobAiAssistRow; buyerId?: string }) {
    const token = readToken()
    if (!token) return { styleOption: null, sizeOption: null, colorOption: null }

    try {
      const resolved = await resolveJobAiAssistRow({ apiUrl, accessToken: token, row, buyerId, organizationId })
      return { styleOption: resolved.styleOption, sizeOption: resolved.sizeOption, colorOption: resolved.colorOption }
    } catch (caught) {
      const message = errorMessage(caught, "Unable to resolve this AI Assist row right now.")
      if (!handleAuthFailure(message)) toast.error(message)
      throw caught
    }
  }

  // ---------- PO details upload ----------

  const downloadPoTemplate = useCallback(async () => {
    const token = readToken()
    if (!token) return

    setPoTemplateDownloading(true)
    try {
      const blob = await downloadJobPoDetailsUploadTemplate({ apiUrl, accessToken: token, organizationId })
      saveFile(blob, "job-po-details-upload-template.xlsx")
    } catch (caught) {
      const message = errorMessage(caught, "Unable to download the PO details template right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setPoTemplateDownloading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  /** The API checks the file and saves nothing; the dialog shows its answer. */
  const verifyPoUpload = useCallback(async (file: File) => {
    const session = ++uploadSessionRef.current
    const isCurrent = () => uploadSessionRef.current === session

    setPoUpload({ phase: "verifying", file })
    try {
      const token = readToken()
      if (!token) return

      const verified = await verifyJobPoDetailsUpload({ apiUrl, accessToken: token, file, buyerId: editorBuyerId, organizationId })
      if (isCurrent()) setPoUpload({ phase: "verified", file, verified })
    } catch (caught) {
      if (!isCurrent()) return
      if (caught instanceof JobPoUploadReportError) {
        setPoUpload({ phase: "report", file, report: caught.report, quickAdds: {} })
        return
      }
      const message = errorMessage(caught, "Unable to check the PO details file right now.")
      if (!handleAuthFailure(message)) setPoUpload({ phase: "failed", file, message })
    }
  }, [apiUrl, editorBuyerId, handleAuthFailure, organizationId, readToken])

  /** A picked file. Its bytes are copied, so editing it on disk does not break Verify again. */
  const pickPoUpload = useCallback(async (file: File) => {
    // The file's styles are checked against the job's buyer (and a new one is added for it).
    if (!editorBuyerId) {
      toast.error("Select the job's buyer first: the file's styles must be that buyer's.")
      return
    }
    try {
      await verifyPoUpload(new File([await file.arrayBuffer()], file.name, { type: file.type }))
    } catch {
      toast.error("The file could not be read. Pick it again.")
    }
  }, [editorBuyerId, verifyPoUpload])

  /** Adds (or activates) a record the file names, through that record's own service; Verify again then finds it. */
  const quickAddPoSetup = useCallback(async (group: JobPoUploadMissingGroup, item: JobPoUploadMissingItem) => {
    const session = uploadSessionRef.current
    const mark = (state: JobPoUploadQuickAdd) => {
      if (uploadSessionRef.current !== session) return
      setPoUpload((current) =>
        current?.phase === "report"
          ? { ...current, quickAdds: { ...current.quickAdds, [quickAddKey(group.kind, item.value)]: state } }
          : current,
      )
    }

    mark({ status: "saving" })
    try {
      const token = readToken()
      if (!token) return

      const call = { apiUrl, accessToken: token, organizationId }
      const id = item.existingId
      if (item.reason === "inactive" && id) {
        // The record keeps its own values; only its active flag changes.
        if (group.kind === "style") {
          const style = await fetchStyle({ ...call, id })
          await updateStyle({ ...call, id, payload: { ...styleFormValuesFromRecord(style), isActive: true } })
        } else if (group.kind === "color") {
          const color = await fetchColor({ ...call, id })
          await updateColor({
            ...call,
            id,
            payload: {
              colorName: color.colorName,
              colorDisplayName: color.colorDisplayName ?? "",
              colorDescription: color.colorDescription ?? "",
              colorHexCode: color.colorHexCode ?? "",
              isActive: true,
            },
          })
        } else {
          const size = await fetchSize({ ...call, id })
          await updateSize({
            ...call,
            id,
            payload: { sizeName: size.sizeName, serialNo: size.serialNo == null ? "" : String(size.serialNo), isActive: true },
          })
        }
      } else if (group.kind === "style") {
        // A new style belongs to the job's buyer and the organization's default currency.
        if (!editorBuyerId) throw new Error("Select the job's buyer first: a new style belongs to it.")
        const currencyId = item.fields?.currencyId
        if (!currencyId) throw new Error("This organization has no default currency; a new style needs one.")
        await createStyle({
          ...call,
          payload: {
            ...EMPTY_STYLE_FORM_VALUES,
            buyerId: editorBuyerId,
            styleNo: item.value,
            styleName: item.fields?.styleName ?? "",
            currencyId,
            isActive: true,
          },
        })
      } else if (group.kind === "color") {
        await createColor({
          ...call,
          payload: { colorName: item.value, colorDisplayName: item.value, colorDescription: "", colorHexCode: "", isActive: true },
        })
      } else {
        await createSize({ ...call, payload: { sizeName: item.value, isActive: true } })
      }
      mark({ status: "saved" })
    } catch (caught) {
      const message = errorMessage(caught, `Unable to save the ${group.label.toLowerCase()} right now.`)
      if (handleAuthFailure(message)) return
      mark({ status: "failed", message })
    }
  }, [apiUrl, editorBuyerId, handleAuthFailure, organizationId, readToken])

  // The checked lines the form already has (same PO, style, color and size): adding updates them.
  const existingUploadLineCount = useMemo(() => {
    if (poUpload?.phase !== "verified") return 0
    const keys = new Set(editorValues.jobDetails.map(jobLineKey))
    return poUpload.verified.rows.filter((row) => keys.has(jobLineKey(row))).length
  }, [editorValues.jobDetails, poUpload])

  /**
   * Puts the checked lines into the form; the job's own Save saves them. A line the form already has is updated in
   * place (keeping its id, so the save updates it), so uploading the same file again repeats nothing.
   */
  const addPoUploadLines = useCallback(() => {
    if (poUpload?.phase !== "verified") return
    const jobDetails = [...editorValues.jobDetails]
    const indexByKey = new Map<string, number>()
    jobDetails.forEach((line, index) => {
      const key = jobLineKey(line)
      if (!indexByKey.has(key)) indexByKey.set(key, index)
    })

    let added = 0
    let updated = 0
    for (const row of poUpload.verified.rows) {
      const key = jobLineKey(row)
      const index = indexByKey.get(key)
      if (index === undefined) {
        indexByKey.set(key, jobDetails.length)
        jobDetails.push({ ...row, id: crypto.randomUUID() })
        added += 1
      } else {
        jobDetails[index] = { ...row, id: jobDetails[index].id }
        updated += 1
      }
    }

    setEditorValues({ ...editorValues, jobDetails, totalPoQty: totalQuantity(jobDetails) })
    const parts = [
      added ? `${added} ${added === 1 ? "line" : "lines"} added` : "",
      updated ? `${updated} ${updated === 1 ? "line" : "lines"} updated` : "",
    ].filter(Boolean)
    toast.success(`${parts.join(", ")}. Save the job to keep them.`)
    closePoUpload()
  }, [closePoUpload, editorValues, poUpload])

  // ---------- export ----------

  /** The job open in the editor (edit mode), a row per job line as saved, as an .xlsx. */
  const exportJob = useCallback(async (jobId: string, jobNo: string) => {
    const token = readToken()
    if (!token) return

    setExporting(true)
    try {
      const blob = await downloadJobsExport({ apiUrl, accessToken: token, filters: {}, jobId, organizationId })
      const name = jobNo.trim().replace(/[^A-Za-z0-9._-]+/g, "-") || "job"
      saveFile(blob, `job-${name}-${localDay()}.xlsx`)
      toast.success("Job export downloaded.")
    } catch (caught) {
      const message = errorMessage(caught, "Unable to export the job right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setExporting(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  // ---------- PO summary ----------

  async function searchPoSummary(poNumber: string): Promise<JobPoSummaryResult> {
    const token = readToken()
    if (!token) throw new Error("Your session expired. Please sign in again.")

    try {
      return await fetchJobPoSummary({ apiUrl, accessToken: token, pono: poNumber, organizationId })
    } catch (caught) {
      handleAuthFailure(errorMessage(caught, "Unable to load PO summary right now."))
      throw caught
    }
  }

  /** The PO summary's search as an .xlsx (the dialog shows its spinner while this runs). */
  const exportPoSummary = useCallback(async (poNumber: string) => {
    const token = readToken()
    if (!token) return

    try {
      const blob = await downloadJobPoSummaryExport({ apiUrl, accessToken: token, pono: poNumber, organizationId })
      const name = poNumber.replace(/[^A-Za-z0-9_-]+/g, "-")
      saveFile(blob, `po-summary-${name}-${localDay()}.xlsx`)
      toast.success("PO summary export downloaded.")
    } catch (caught) {
      const message = errorMessage(caught, "Unable to export the PO summary right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  const loadRecentPoSummaryOptions = useCallback(
    async (optionLimit: number) => {
      const token = readToken()
      if (!token) throw new Error("Your session expired. Please sign in again.")

      try {
        const response = await fetchJobs({
          apiUrl,
          accessToken: token,
          page: 1,
          limit: Math.max(optionLimit * 5, 50),
          filters: {},
          organizationId,
        })

        const recentOptions = new Map<string, { label: string; value: string; jobIds: Set<string>; rowCount: number }>()
        for (const job of response.items) {
          for (const detail of job.jobDetails ?? []) {
            const poNumber = detail.purchaseOrder?.pono?.trim()
            if (!poNumber) continue
            const option = recentOptions.get(poNumber) ?? { label: poNumber, value: poNumber, jobIds: new Set<string>(), rowCount: 0 }
            option.jobIds.add(job.id)
            option.rowCount += 1
            recentOptions.set(poNumber, option)
          }
        }

        return Array.from(recentOptions.values())
          .slice(0, optionLimit)
          .map(({ jobIds, rowCount, ...option }) => ({ ...option, jobCount: jobIds.size, rowCount }))
      } catch (caught) {
        handleAuthFailure(errorMessage(caught, "Unable to load recent PO numbers right now."))
        throw caught
      }
    },
    [apiUrl, handleAuthFailure, organizationId, readToken],
  )

  // The signed-in user's own reminders on a job: the list's Reminders column and the row menu's "Set reminder".
  const jobIds = useMemo(() => jobs.map((job) => job.id), [jobs])
  const jobReminders = useRowReminders(ctx, "job", jobIds)
  const openJobReminders = jobReminders.open
  const openSetReminder = useCallback(
    (job: JobRecord) =>
      openJobReminders({
        entityType: "job",
        entityId: job.id,
        label: job.jobNo || "the job",
        pageName: "Job",
        otherPageId: job.id,
        link: "/merchandising/production/orders/purchase-order",
        suggestions: JOB_REMINDER_SUGGESTIONS,
      }),
    [openJobReminders],
  )

  const openPoSummaryDialog = useCallback((job?: JobRecord | null) => {
    setPoSummaryInitialPoNumbers(getJobPoNumbers(job))
    setPoSummaryOpen(true)
  }, [])

  // ---------- delete / restore ----------

  const confirmSoftDelete = useCallback(async () => {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)

    try {
      const token = readToken()
      if (!token) return

      await softDeleteJob({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
      setRecentlyDeleted(deleteTarget)
      setDeleteTarget(null)
      toast.success("Job moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the job right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const openPendingAction = useCallback((job: JobRecord, mode: DeletedJobActionMode) => {
    setPendingTarget(job)
    setPendingMode(mode)
  }, [])

  const confirmPendingAction = useCallback(async () => {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)

    try {
      const token = readToken()
      if (!token) return

      if (pendingMode === "restore") {
        await restoreJob({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Job restored successfully.")
      } else {
        await permanentlyDeleteJob({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Job deleted permanently.")
      }

      if (recentlyDeleted?.id === pendingTarget.id) setRecentlyDeleted(null)
      setPendingTarget(null)
      setPendingMode(null)
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to complete the delete action right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setPendingWorking(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, pendingMode, pendingTarget, pendingWorking, readToken, recentlyDeleted, triggerRefresh])

  const activeTotal = meta?.total ?? jobs.length
  const deletedTotal = deletedMeta?.total ?? deletedJobs.length
  const activeOnPage = jobs.filter((job) => job.isActive !== false).length

  // The state shown instead of the tables, if any.
  const problem =
    access && !access.canView
      ? {
          title: "Job Entry access unavailable",
          description: loadedAccess?.error || "You do not have permission to view the Job Entry menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load jobs", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising orders"
      title="Job Entry"
      description="বাছাই করা অর্গানাইজেশনের জব তৈরি, দেখা ও হালনাগাদ করুন।"
      badges={
        problem
          ? []
          : [
              { label: `Total ${activeTotal}`, variant: "secondary" },
              { label: `Active ${activeOnPage}` },
              { label: `Deleted ${deletedTotal}` },
              ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
            ]
      }
      onRefresh={triggerRefresh}
      actions={
        problem ? null : (
          <>
            <AppActionButton icon={<Search />} onClick={() => openPoSummaryDialog()}>
              PO Summary
            </AppActionButton>
          </>
        )
      }
      onCreate={!problem && access?.canCreate ? openCreateDialog : undefined}
      createLabel="New job"
    />
  )

  // R29: the job number format popover in the editor's footer (from sm up) and as an icon beside its title (mobile).
  const renderJobNumberFormat = (placement: AppConfigurationPlacement) =>
    selectedOrganizationId ? (
      <DocumentNumberFormatPopover
        placement={placement}
        ctx={{ apiUrl, organizationId: selectedOrganizationId }}
        pageName={JOB_DOCUMENT_NUMBER_FORMAT_PAGE}
        title="Job number format (for the whole organization)"
        defaultFormat={JOB_DEFAULT_DOCUMENT_NUMBER_FORMAT}
        onSaved={refreshNextJobNumber}
      />
    ) : null

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className={PAGE_CLASS}>
          {starting ? (
            <PageSkeleton />
          ) : problem ? (
            <>
              {header}
              <EmptyState
                title={problem.title}
                description={problem.description}
                actionLabel={problem.actionLabel}
                onAction={triggerRefresh}
              />
            </>
          ) : (
            <>
              {header}

              {recentlyDeleted ? (
                <Card className="border-amber-200 bg-amber-50/80 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted job</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                          {getJobLabel(recentlyDeleted)} was soft deleted and can still be restored.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {access?.canUpdate ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="rounded-xl border-amber-300 bg-white/70 text-amber-950 hover:bg-white dark:border-amber-400/40 dark:bg-transparent dark:text-amber-50"
                            onClick={() => openPendingAction(recentlyDeleted, "restore")}
                          >
                            <Undo2 className="size-3.5" />
                            Restore
                          </Button>
                        ) : null}
                        {access?.canDelete ? (
                          <Button
                            type="button"
                            variant="destructive"
                            className="rounded-xl"
                            onClick={() => openPendingAction(recentlyDeleted, "permanent")}
                          >
                            <Trash2 className="size-3.5" />
                            Delete permanently
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              <ActiveJobsSection
                data={jobs}
                meta={meta}
                loading={loading}
                page={page}
                limit={limit}
                filters={activeFilters}
                access={access ?? NO_ACCESS}
                loadCompanyOptions={loadCompanyOptions}
                loadBuyerOptions={loadBuyerOptions}
                loadEmployeeOptions={loadEmployeeOptions}
                loadSeasonOptions={loadSeasonOptions}
                loadTeamOptions={loadTeamOptions}
                onFilterChange={(next) => {
                  setActiveFilters(next)
                  setPage(1)
                }}
                onPageChange={setPage}
                onLimitChange={setLimit}
                onEdit={openEditDialog}
                onDelete={setDeleteTarget}
                onOpenPoSummary={openPoSummaryDialog}
                onSetReminder={openSetReminder}
                reminderCounts={jobReminders.counts}
              />

              <DeletedJobsSection
                data={deletedJobs}
                meta={deletedMeta}
                loading={loading}
                page={deletedPage}
                limit={deletedLimit}
                filters={deletedFilters}
                access={access ?? NO_ACCESS}
                loadCompanyOptions={loadCompanyOptions}
                loadBuyerOptions={loadBuyerOptions}
                loadEmployeeOptions={loadEmployeeOptions}
                loadSeasonOptions={loadSeasonOptions}
                loadTeamOptions={loadTeamOptions}
                onFilterChange={(next) => {
                  setDeletedFilters(next)
                  setDeletedPage(1)
                }}
                onPageChange={setDeletedPage}
                onLimitChange={setDeletedLimit}
                onOpenAction={openPendingAction}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <JobFormDialog
        key={`${editorOpen ? "open" : "closed"}-${editorMode}-${editingId ?? "new"}`}
        open={editorOpen}
        mode={editorMode}
        loading={editorLoading}
        submitting={editorSubmitting}
        values={editorValues}
        errors={editorErrors}
        jobNo={editorJobNo}
        suggestedJobNo={editorSuggestedJobNo}
        selectedCompany={selectedCompany}
        selectedBuyer={selectedBuyer}
        selectedMerchandiser={selectedMerchandiser}
        loadCompanyOptions={loadCompanyOptions}
        loadBuyerOptions={loadBuyerOptions}
        loadEmployeeOptions={loadEmployeeOptions}
        loadStyleOptions={loadStyleOptions}
        loadSizeOptions={loadSizeOptions}
        loadStyleSizes={loadStyleSizes}
        loadColorOptions={loadColorOptions}
        loadSeasonOptions={loadSeasonOptions}
        loadPriceQuotationOptions={loadPriceQuotationOptions}
        onDetailStylesPicked={fillAgreedFob}
        onCompanyOptionChange={setSelectedCompany}
        onBuyerOptionChange={setSelectedBuyer}
        onMerchandiserOptionChange={setSelectedMerchandiser}
        onValuesChange={updateEditorValues}
        onAiAssistFileAnalyze={analyzeAiAssistFile}
        onAiAssistRowResolve={({ row, buyerId }) => resolveAiAssistRowMasterData({ row, buyerId })}
        poTemplateDownloading={poTemplateDownloading}
        poUploadChecking={poUpload?.phase === "verifying"}
        onPoTemplateDownload={() => void downloadPoTemplate()}
        onPoUploadPick={(file) => void pickPoUpload(file)}
        poUploadDialog={
          <JobPoUploadDialog
            upload={poUpload}
            onQuickAdd={(group, item) => void quickAddPoSetup(group, item)}
            onPick={(file) => void pickPoUpload(file)}
            onVerify={() => {
              if (poUpload) void verifyPoUpload(poUpload.file)
            }}
            onAddLines={addPoUploadLines}
            existingLineCount={existingUploadLineCount}
            onClose={closePoUpload}
          />
        }
        loadRecentPoOptions={loadRecentPoSummaryOptions}
        onPoSummarySearch={searchPoSummary}
        onPoSummaryExport={exportPoSummary}
        onExport={editorMode !== "create" && editingId ? () => void exportJob(editingId, editorValues.jobNo || editorJobNo || "") : undefined}
        exporting={exporting}
        footerStart={renderJobNumberFormat("footer")}
        titleEnd={renderJobNumberFormat("header")}
        buyerLocked={editorMode !== "create" && Boolean(editorRecord?.isConfirmed)}
        renderConfirmation={
          editorMode !== "create" && editorRecord
            ? ({ ref, className }) => (
                <JobConfirmationCard
                  ref={ref}
                  className={className}
                  job={editorRecord}
                  changes={editorChanges}
                  amendment={editorValues.amendment}
                  canUpdate={Boolean(access?.canUpdate)}
                  working={stepWorking}
                  onAmendmentChange={(patch) =>
                    setEditorValues((current) => ({ ...current, amendment: { ...current.amendment, ...patch } }))
                  }
                  onConfirm={() => setConfirmStep({ date: localDay(), error: "" })}
                  onUnconfirm={() => setUnconfirmOpen(true)}
                  onEditAmendment={(row) => setAmendmentEdit({ row, values: amendmentEditValues(row), error: "" })}
                  onUploadFile={uploadBuyerFile}
                  onDownloadFile={(file) => void downloadBuyerFile(file)}
                />
              )
            : undefined
        }
        onUseSuggestedJobNo={(nextJobNo) => {
          setEditorValues((current) => ({ ...current, jobNo: nextJobNo }))
          setEditorSuggestedJobNo("")
          setEditorErrors((current) => current.filter((error) => !isSuggestedJobNoError(error)))
        }}
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={() => void submitEditor(editorValues)}
        onAddNew={access?.canCreate ? openCreateDialog : undefined}
        onEdit={() => {
          setEditorErrors([])
          setEditorMode("edit")
        }}
        editBlockedReason={access?.canUpdate === false ? "You do not have permission to update jobs." : ""}
      />

      <JobConfirmDialog
        open={confirmStep != null}
        date={confirmStep?.date ?? ""}
        working={stepWorking}
        error={confirmStep?.error ?? ""}
        onDateChange={(date) => setConfirmStep((current) => (current ? { ...current, date } : current))}
        onOpenChange={(open) => {
          if (!open) setConfirmStep(null)
        }}
        onConfirm={() => void confirmOrder()}
      />

      <AlertDialog open={unconfirmOpen} onOpenChange={(open) => !stepWorking && setUnconfirmOpen(open)}>
        <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Take the confirmation back?</AlertDialogTitle>
            <AlertDialogDescription>
              জবটি আবার কনফার্ম না করা অবস্থায় ফিরবে; এরপর লাইন বদলালে কোনো অ্যামেন্ডমেন্ট লাগবে না। ইতিহাসে কিছু থাকলে এটা করা যায় না।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={stepWorking} className="h-9 rounded-xl sm:h-7 sm:min-w-20">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={stepWorking}
              className="h-9 rounded-xl sm:h-7 sm:min-w-20"
              onClick={(event) => {
                event.preventDefault()
                void unconfirmOrder()
              }}
            >
              {stepWorking ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : null}
              Unconfirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <JobAmendmentEditDialog
        row={amendmentEdit?.row ?? null}
        values={amendmentEdit?.values ?? EMPTY_AMENDMENT_EDIT}
        working={amendmentWorking}
        error={amendmentEdit?.error ?? ""}
        onValuesChange={(values) => setAmendmentEdit((current) => (current ? { ...current, values } : current))}
        onOpenChange={(open) => {
          if (!open && !amendmentWorking) setAmendmentEdit(null)
        }}
        onConfirm={() => void saveAmendmentEdit()}
        onUploadFile={uploadBuyerFile}
        onDownloadFile={(file) => void downloadBuyerFile(file)}
      />

      {jobReminders.dialog}

      {poSummaryOpen ? (
        <JobPoSummaryDialog
          open={poSummaryOpen}
          onOpenChange={(open) => {
            setPoSummaryOpen(open)
            if (!open) setPoSummaryInitialPoNumbers([])
          }}
          loadRecentPoOptions={loadRecentPoSummaryOptions}
          initialPoNumbers={poSummaryInitialPoNumbers}
          onSearch={searchPoSummary}
          onExport={exportPoSummary}
        />
      ) : null}

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        job={deleteTarget}
        working={deleteWorking}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={confirmSoftDelete}
      />

      <DeletedActionDialog
        open={Boolean(pendingTarget && pendingMode)}
        action={pendingMode ?? "restore"}
        job={pendingTarget}
        working={pendingWorking}
        onOpenChange={(open) => {
          if (!open) {
            setPendingTarget(null)
            setPendingMode(null)
          }
        }}
        onConfirm={confirmPendingAction}
      />
    </div>
  )
}
