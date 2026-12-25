"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Loader2, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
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
import { fetchCurrencies, fetchCurrency, fetchCurrencyExchangeRateByDate } from "@/features/app-config/currencies/currency.service"
import { fetchSuppliers } from "@/features/app-config/suppliers/supplier.service"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { fetchBuyers } from "@/features/merchandising/buyers/buyer.service"
import { fetchJob, fetchJobNumbersByBuyer, fetchJobs } from "@/features/merchandising/jobs/job.service"
import type { JobDetailRecord } from "@/features/merchandising/jobs/job.types"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedCompanyId } from "@/lib/company-selection"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActiveOrderPlacementsSection, EmptyState } from "./component/active-order-placements-section"
import { DeletedOrderPlacementsSection, type DeletedOrderPlacementActionMode } from "./component/deleted-order-placements-section"
import { OrderPlacementFormDialog } from "./component/order-placement-form-dialog"
import { loadPlacementQuotationOptions, type ApiContext, type PlacementQuotationOption } from "./order-placement.api"
import {
  createOrderPlacement,
  fetchOrderPlacement,
  fetchOrderPlacements,
  permanentlyDeleteOrderPlacement,
  restoreOrderPlacement,
  softDeleteOrderPlacement,
  updateOrderPlacement,
} from "./order-placement.service"
import {
  EMPTY_FILTERS,
  type OrderPlacementAccessRules,
  type OrderPlacementDetailFormValues,
  type OrderPlacementDetailRecord,
  type OrderPlacementFilterValues,
  type OrderPlacementFormError,
  type OrderPlacementFormValues,
  type OrderPlacementRecord,
  type PaginationMeta,
} from "./order-placement.types"

// "view": where a save lands (R32): the saved placement read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"

const MENU_NAME = "Order Placement"

const NO_ACCESS: OrderPlacementAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: OrderPlacementAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

function today() {
  return new Date().toISOString().slice(0, 10)
}

function emptyFormValues(): OrderPlacementFormValues {
  return {
    buyerId: "",
    jobId: "",
    currencyId: "",
    placementDate: today(),
    exchangeRateBDT: "1",
    companyId: "",
    companyQuotationId: "",
    companyQuotationLabel: "",
    isPlaced: false,
    orderPlacementDetails: [],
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

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

function formatNumberForInput(value: string | number | null | undefined) {
  if (value == null || value === "") return "0"
  const numericValue = Number(value)
  return Number.isFinite(numericValue) ? String(numericValue) : String(value)
}

function formatPositiveNumberForInput(value: string | number | null | undefined, fallback = "1") {
  const numericValue = Number(value)
  return Number.isFinite(numericValue) && numericValue > 0 ? String(numericValue) : fallback
}

function formatStyleLabel(styleNo?: string | null, styleName?: string | null) {
  return [styleNo?.trim(), styleName?.trim()].filter(Boolean).join(" - ")
}

function getColorLabel(detail: Pick<JobDetailRecord, "color"> | Pick<OrderPlacementDetailRecord, "color">) {
  return detail.color?.colorDisplayName?.trim() || detail.color?.colorName?.trim() || ""
}

function formatTotal(total: number) {
  return Number.isInteger(total) ? String(total) : total.toFixed(2).replace(/\.?0+$/, "")
}

function calculateCompanyCm(quantity: string | number | null | undefined, companyCmPerDzn: string | number | null | undefined) {
  const quantityValue = Number(quantity)
  const cmValue = Number(companyCmPerDzn)
  if (!Number.isFinite(quantityValue) || !Number.isFinite(cmValue)) return "0"
  return formatTotal((quantityValue / 12) * cmValue)
}

function calculateCompanyFob(quantity: string | number | null | undefined, companyFob: string | number | null | undefined) {
  const quantityValue = Number(quantity)
  const fobValue = Number(companyFob)
  if (!Number.isFinite(quantityValue) || !Number.isFinite(fobValue)) return "0"
  return formatTotal(quantityValue * fobValue)
}

function jobDetailToFormValue(detail: JobDetailRecord): OrderPlacementDetailFormValues {
  const quantity = formatNumberForInput(detail.quantity)
  return {
    id: crypto.randomUUID(),
    jobDetailId: detail.id,
    jobId: detail.jobId,
    poId: detail.poId,
    poLabel: detail.purchaseOrder?.pono ?? "",
    styleId: detail.styleId,
    styleLabel: formatStyleLabel(detail.style?.styleNo, detail.style?.styleName) || detail.styleId,
    sizeId: String(detail.sizeId),
    sizeLabel: detail.size?.sizeName ?? String(detail.sizeId),
    colorId: String(detail.colorId),
    colorLabel: getColorLabel(detail) || String(detail.colorId),
    quantity,
    fob: formatNumberForInput(detail.fob),
    cm: formatNumberForInput(detail.cm),
    deliveryDate: detail.deliveryDate ? String(detail.deliveryDate).slice(0, 10) : "",
    cuttingLimitPercentage: formatNumberForInput(detail.cuttingLimitPercentage),
    remarks: detail.remarks ?? "",
    companyCmPerDzn: "0",
    companyFob: "0",
    companyShipmentDate: "",
    totalCompanyCm: calculateCompanyCm(quantity, "0"),
    totalCompanyFob: calculateCompanyFob(quantity, "0"),
  }
}

function placementDetailToFormValue(detail: OrderPlacementDetailRecord): OrderPlacementDetailFormValues {
  const quantity = formatNumberForInput(detail.quantity)
  const companyCmPerDzn = formatNumberForInput(detail.companyCmPerDzn)
  const companyFob = formatNumberForInput(detail.companyFob)
  return {
    id: detail.id || crypto.randomUUID(),
    jobDetailId: detail.jobDetailId ?? "",
    jobId: detail.jobId,
    poId: detail.poId,
    poLabel: detail.purchaseOrder?.pono ?? "",
    styleId: detail.styleId,
    styleLabel: formatStyleLabel(detail.style?.styleNo, detail.style?.styleName) || detail.styleId,
    sizeId: String(detail.sizeId),
    sizeLabel: detail.size?.sizeName ?? String(detail.sizeId),
    colorId: String(detail.colorId),
    colorLabel: getColorLabel(detail) || String(detail.colorId),
    quantity,
    fob: formatNumberForInput(detail.fob),
    cm: formatNumberForInput(detail.cm),
    deliveryDate: detail.deliveryDate ? String(detail.deliveryDate).slice(0, 10) : "",
    cuttingLimitPercentage: formatNumberForInput(detail.cuttingLimitPercentage),
    remarks: detail.remarks ?? "",
    companyCmPerDzn,
    companyFob,
    companyShipmentDate: detail.companyShipmentDate ? String(detail.companyShipmentDate).slice(0, 10) : "",
    totalCompanyCm: formatNumberForInput(detail.totalCompanyCm ?? calculateCompanyCm(quantity, companyCmPerDzn)),
    totalCompanyFob: formatNumberForInput(detail.totalCompanyFob ?? calculateCompanyFob(quantity, companyFob)),
  }
}

function normalizeFormErrors(values: OrderPlacementFormValues): OrderPlacementFormError[] {
  const errors: OrderPlacementFormError[] = []
  if (!values.buyerId.trim()) errors.push({ section: "basic-info", message: "Buyer is required." })
  if (!values.jobId.trim()) errors.push({ section: "basic-info", message: "Job is required." })
  if (!values.currencyId.trim()) errors.push({ section: "basic-info", message: "Currency is required." })
  if (!values.companyId.trim()) errors.push({ section: "basic-info", message: "Company is required." })
  if (!values.placementDate.trim()) errors.push({ section: "basic-info", message: "Placement date is required." })
  if (values.orderPlacementDetails.length === 0) errors.push({ section: "details", message: "At least one placement detail row is required." })
  values.orderPlacementDetails.forEach((detail, index) => {
    if (!detail.poId.trim()) errors.push({ section: "details", message: `Row ${index + 1}: PO is required.` })
    if (!detail.styleId.trim()) errors.push({ section: "details", message: `Row ${index + 1}: Style is required.` })
    if (!detail.sizeId.trim()) errors.push({ section: "details", message: `Row ${index + 1}: Size is required.` })
    if (!detail.colorId.trim()) errors.push({ section: "details", message: `Row ${index + 1}: Color is required.` })
  })
  return errors
}

function getPlacementLabel(record?: OrderPlacementRecord | null) {
  return record?.job?.jobNo?.trim() || record?.orderPlacementDetails?.[0]?.purchaseOrder?.pono?.trim() || "this order placement"
}

function DeleteConfirmDialog({
  open,
  record,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  record: OrderPlacementRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete order placement</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-slate-900 dark:text-slate-100">{getPlacementLabel(record)}</span> মুছে ফেলা হবে।
            স্থায়ীভাবে মোছার আগে ডিলিট হওয়া তালিকা থেকে এটি ফিরিয়ে আনা যাবে।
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
  record,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  action: DeletedOrderPlacementActionMode
  record: OrderPlacementRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{action === "restore" ? "Restore order placement" : "Delete order placement permanently"}</AlertDialogTitle>
          <AlertDialogDescription>
            {action === "restore"
              ? "এই অর্ডার প্লেসমেন্টটি আবার সক্রিয় তালিকায় ফিরে আসবে।"
              : "এই অর্ডার প্লেসমেন্টটি স্থায়ীভাবে মুছে যাবে, আর ফেরানো যাবে না।"}{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">{getPlacementLabel(record)}</span>.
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

export function OrderPlacementWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [records, setRecords] = useState<OrderPlacementRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<OrderPlacementFilterValues>(EMPTY_FILTERS)

  const [deletedRecords, setDeletedRecords] = useState<OrderPlacementRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<OrderPlacementFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorErrors, setEditorErrors] = useState<OrderPlacementFormError[]>([])
  const [editorValues, setEditorValues] = useState<OrderPlacementFormValues>(emptyFormValues)
  const [loadingJobDetails, setLoadingJobDetails] = useState(false)
  const [selectedBuyer, setSelectedBuyer] = useState<AppComboboxOption | null>(null)
  const [selectedJob, setSelectedJob] = useState<AppComboboxOption | null>(null)
  const [selectedCurrency, setSelectedCurrency] = useState<AppComboboxOption | null>(null)
  const [selectedSupplier, setSelectedSupplier] = useState<AppComboboxOption | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  // Goes up whenever the editor opens or closes, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [deleteTarget, setDeleteTarget] = useState<OrderPlacementRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<OrderPlacementRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<OrderPlacementRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedOrderPlacementActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)

  const organizationId = selectedOrganizationId || undefined

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: OrderPlacementAccessRules; error: string } | null>(null)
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

  const closeEditor = useCallback(() => {
    editorSessionRef.current += 1
    setEditorOpen(false)
    setEditorValues(emptyFormValues())
    setSelectedBuyer(null)
    setSelectedJob(null)
    setSelectedCurrency(null)
    setSelectedSupplier(null)
    setEditorErrors([])
    setEditorLoading(false)
    setEditorSubmitting(false)
    setLoadingJobDetails(false)
    setEditingId(null)
  }, [])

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
    const request: Promise<OrderPlacementAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your Order Placement access right now.")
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
      fetchOrderPlacements({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId }),
      fetchOrderPlacements({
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
        setRecords(active.items)
        setMeta(active.meta)
        setDeletedRecords(deleted.items)
        setDeletedMeta(deleted.meta)
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load order placements right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, apiUrl, canLoad, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // ---------- lookups ----------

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

  // The "Company" of a placement is the supplier it is placed with.
  const loadSupplierOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }
      const response = await fetchSuppliers({
        apiUrl, accessToken: token, page: lookupPage, limit: lookupLimit, filters: { name: query, isActive: "true" }, organizationId,
      })
      return {
        items: response.items.map((supplier) => ({
          value: supplier.id,
          label: [supplier.code?.trim(), supplier.name?.trim()].filter(Boolean).join(" - ") || supplier.name,
        })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  const loadCurrencyOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }
      const response = await fetchCurrencies({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { currencyName: query, currencyCode: query, symbol: query },
        organizationId,
      })
      return {
        items: response.items.map((currency) => ({
          value: String(currency.id),
          label: [currency.currencyCode, currency.currencyName].filter(Boolean).join(" - "),
        })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  // The list filters' jobs: the selected company's (the Job list is limited to it).
  const loadFilterJobOptions = useCallback(
    async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }
      const response = await fetchJobs({
        apiUrl, accessToken: token, page: lookupPage, limit: Math.max(lookupLimit, 50), filters: { isActive: "true" }, organizationId,
      })
      const normalizedQuery = query.trim().toLowerCase()
      const items = response.items
        .filter((job) => !normalizedQuery || job.jobNo?.toLowerCase().includes(normalizedQuery))
        .slice(0, lookupLimit)
        .map((job) => ({ value: job.id, label: job.jobNo?.trim() || job.id }))
      return { items, hasNextPage: response.meta.hasNextPage }
    },
    [apiUrl, organizationId, readToken],
  )

  // The form's jobs: the picked buyer's, in the company selected in the top bar (a placement is saved in it).
  const editorBuyerId = editorValues.buyerId
  const loadFormJobOptions = useCallback(
    async ({ query }: AppComboboxLoadParams) => {
      const token = readToken()
      if (!token || !editorBuyerId) return { items: [], hasNextPage: false }
      const jobs = await fetchJobNumbersByBuyer({
        apiUrl,
        accessToken: token,
        buyerId: editorBuyerId,
        companyId: readSelectedCompanyId(selectedOrganizationId) || undefined,
        organizationId,
      })
      const normalizedQuery = query.trim().toLowerCase()
      return {
        items: jobs
          .filter((job) => !normalizedQuery || job.jobNo?.toLowerCase().includes(normalizedQuery))
          .map((job) => ({ value: job.id, label: job.jobNo?.trim() || job.id })),
        hasNextPage: false,
      }
    },
    [apiUrl, editorBuyerId, organizationId, readToken, selectedOrganizationId],
  )

  // The job's SELECTED company quotations (M-09): picking one copies its company and prices onto the placement.
  const editorJobId = editorValues.jobId
  const loadCompanyQuotationOptions = useCallback(
    async (params: AppComboboxLoadParams) => {
      if (!editorJobId || !selectedOrganizationId) return { items: [] as PlacementQuotationOption[], hasNextPage: false }
      const ctx: ApiContext = { apiUrl, organizationId: selectedOrganizationId }
      return loadPlacementQuotationOptions(ctx, params, editorJobId)
    },
    [apiUrl, editorJobId, selectedOrganizationId],
  )

  const loadJobDetails = useCallback(
    async (jobId: string) => {
      const session = editorSessionRef.current
      setLoadingJobDetails(true)
      try {
        const token = readToken()
        if (!token) throw new Error("Your session expired. Please sign in again.")
        const job = await fetchJob({ apiUrl, accessToken: token, id: jobId, organizationId })
        return (job.jobDetails ?? []).map(jobDetailToFormValue)
      } finally {
        if (editorSessionRef.current === session) setLoadingJobDetails(false)
      }
    },
    [apiUrl, organizationId, readToken],
  )

  // The currency's rate to BDT on the placement date; 1 when there is none.
  const refreshExchangeRate = useCallback(
    async (currencyId: string, placementDate: string) => {
      const token = readToken()
      if (!token) return

      async function resolveExchangeRate(accessToken: string) {
        if (!currencyId.trim() || !placementDate.trim()) return "1"
        const currency = await fetchCurrency({ apiUrl, accessToken, id: currencyId, organizationId })
        const currencyCode = currency.currencyCode?.trim()
        if (!currencyCode) return "1"
        const rate = await fetchCurrencyExchangeRateByDate({
          apiUrl, accessToken, currencyCode, currencyDate: placementDate, organizationId,
        })
        return formatPositiveNumberForInput(rate?.rate_in_bdt)
      }

      let exchangeRateBDT = "1"
      try {
        exchangeRateBDT = await resolveExchangeRate(token)
      } catch (caught) {
        if (handleAuthFailure(errorMessage(caught, ""))) return
      }
      // Only while the form still has that currency and date.
      setEditorValues((current) =>
        current.currencyId !== currencyId || current.placementDate !== placementDate ? current : { ...current, exchangeRateBDT },
      )
    },
    [apiUrl, handleAuthFailure, organizationId, readToken],
  )

  // ---------- editor ----------

  function openCreateDialog() {
    if (!access?.canCreate) {
      toast.error("You do not have permission to create order placements.")
      return
    }
    closeEditor()
    editorSessionRef.current += 1
    setEditorMode("create")
    setEditorOpen(true)
  }

  // Fills the editor from the stored placement: Edit uses it, and so does every save (R32), so the form shows what the
  // server kept.
  const loadEditor = useCallback(async (id: string) => {
    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session
    setEditorLoading(true)

    const token = readToken()
    if (!token) return

    try {
      const record = await fetchOrderPlacement({ apiUrl, accessToken: token, id, organizationId })
      if (!isCurrent()) return
      setEditorValues({
        buyerId: record.buyerId,
        jobId: record.jobId,
        currencyId: String(record.currencyId),
        placementDate: record.placementDate ? String(record.placementDate).slice(0, 10) : "",
        exchangeRateBDT: formatPositiveNumberForInput(record.exchangeRateBDT),
        companyId: record.companyId,
        companyQuotationId: record.companyQuotationId ?? "",
        companyQuotationLabel: record.companyQuotationNo?.trim() || record.companyQuotationId || "",
        isPlaced: Boolean(record.isPlaced),
        orderPlacementDetails: (record.orderPlacementDetails ?? []).map(placementDetailToFormValue),
      })
      setSelectedBuyer({ value: record.buyerId, label: record.buyer?.displayName?.trim() || record.buyer?.name?.trim() || record.buyerId })
      setSelectedJob({ value: record.jobId, label: record.job?.jobNo?.trim() || record.jobId })
      setSelectedCurrency({
        value: String(record.currencyId),
        label: [record.currency?.currencyCode?.trim(), record.currency?.currencyName?.trim()].filter(Boolean).join(" - ") || String(record.currencyId),
      })
      setSelectedSupplier({
        value: record.companyId,
        label: [record.company?.code?.trim(), record.company?.name?.trim()].filter(Boolean).join(" - ") || record.companyId,
      })
    } catch (caught) {
      if (!isCurrent()) return
      const message = errorMessage(caught, "Unable to load order placement right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      if (isCurrent()) setEditorLoading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  const openEditDialog = useCallback(async (id: string) => {
    editorSessionRef.current += 1
    if (!access?.canUpdate) {
      toast.error("You do not have permission to update order placements.")
      return
    }
    setEditorMode("edit")
    setEditingId(id)
    setEditorErrors([])
    setEditorOpen(true)
    await loadEditor(id)
  }, [access?.canUpdate, loadEditor])

  async function submitEditor(values: OrderPlacementFormValues) {
    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session
    const validationErrors = normalizeFormErrors(values)
    if (validationErrors.length) {
      setEditorErrors(validationErrors)
      toast.error("Please complete the required order placement fields.")
      return
    }

    const token = readToken()
    if (!token) return

    setEditorSubmitting(true)
    setEditorErrors([])
    try {
      // R32: the editor stays open on the saved placement, read only (Close | Add New | Edit), read back from the API.
      let savedId = editingId
      if (editorMode === "create") {
        const created = await createOrderPlacement({ apiUrl, accessToken: token, payload: values, organizationId })
        toast.success("Order placement created successfully.")
        savedId = String(created.id)
      } else if (editingId) {
        await updateOrderPlacement({ apiUrl, accessToken: token, id: editingId, payload: values, organizationId })
        toast.success("Order placement updated successfully.")
      }
      triggerRefresh()
      if (!isCurrent() || !savedId) return
      setEditorMode("view")
      setEditingId(savedId)
      void loadEditor(savedId)
    } catch (caught) {
      if (!isCurrent()) return
      const message = errorMessage(caught, "Unable to save order placement right now.")
      if (handleAuthFailure(message)) return
      setEditorErrors([{ section: "basic-info", message }])
      toast.error(message)
    } finally {
      if (isCurrent()) setEditorSubmitting(false)
    }
  }

  // ---------- delete / restore ----------

  const requestSoftDelete = useCallback((record: OrderPlacementRecord) => {
    if (!access?.canDelete) {
      toast.error("You do not have permission to delete order placements.")
      return
    }
    setDeleteTarget(record)
  }, [access?.canDelete])

  const confirmSoftDelete = useCallback(async () => {
    if (!deleteTarget || deleteWorking) return
    const token = readToken()
    if (!token) return

    setDeleteWorking(true)
    try {
      await softDeleteOrderPlacement({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
      setRecentlyDeleted(deleteTarget)
      setDeleteTarget(null)
      toast.success("Order placement moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete order placement right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const openPendingAction = useCallback((record: OrderPlacementRecord, mode: DeletedOrderPlacementActionMode) => {
    setPendingTarget(record)
    setPendingMode(mode)
  }, [])

  const confirmPendingAction = useCallback(async () => {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    const token = readToken()
    if (!token) return

    setPendingWorking(true)
    try {
      if (pendingMode === "restore") {
        await restoreOrderPlacement({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Order placement restored successfully.")
      } else {
        await permanentlyDeleteOrderPlacement({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Order placement deleted permanently.")
      }
      const doneId = pendingTarget.id
      setRecentlyDeleted((current) => (current?.id === doneId ? null : current))
      setPendingTarget(null)
      setPendingMode(null)
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to complete this action right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setPendingWorking(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, pendingMode, pendingTarget, pendingWorking, readToken, triggerRefresh])

  // ---------- render ----------

  const activeTotal = meta?.total ?? records.length
  const deletedTotal = deletedMeta?.total ?? deletedRecords.length
  const placedCount = useMemo(() => records.filter((record) => record.isPlaced).length, [records])

  const problem =
    loadedAccess?.key === accessKey && !loadedAccess.rules.canView
      ? {
          title: loadedAccess.error ? "Unable to load access" : "Access denied",
          description: loadedAccess.error || "You do not have permission to view the Order Placement menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load order placements", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising orders"
      title="Order Placement"
      description="জবের PO লাইন সাপ্লায়ার কোম্পানিতে প্লেস করুন: কোম্পানির CM, FOB ও শিপমেন্টের তারিখসহ।"
      badges={
        problem
          ? []
          : [
              { label: `Total ${activeTotal}`, variant: "secondary" },
              { label: `Placed ${placedCount}` },
              { label: `Deleted ${deletedTotal}` },
              ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
            ]
      }
      onRefresh={triggerRefresh}
      onCreate={!problem && access?.canCreate ? openCreateDialog : undefined}
      createLabel="New placement"
    />
  )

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

              {recentlyDeleted && access?.canDelete ? (
                <Card className="border-amber-200 bg-amber-50/80 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted order placement</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                          {getPlacementLabel(recentlyDeleted)} was soft deleted and can still be restored.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="rounded-xl border-amber-300 bg-white/70 text-amber-950 hover:bg-white dark:border-amber-400/40 dark:bg-transparent dark:text-amber-50"
                          onClick={() => openPendingAction(recentlyDeleted, "restore")}
                        >
                          <Undo2 className="size-3.5" />
                          Restore
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          className="rounded-xl"
                          onClick={() => openPendingAction(recentlyDeleted, "permanent")}
                        >
                          <Trash2 className="size-3.5" />
                          Delete permanently
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              <ActiveOrderPlacementsSection
                data={records}
                meta={meta}
                loading={loading}
                page={page}
                limit={limit}
                filters={activeFilters}
                access={access ?? NO_ACCESS}
                loadBuyerOptions={loadBuyerOptions}
                loadJobOptions={loadFilterJobOptions}
                loadCurrencyOptions={loadCurrencyOptions}
                loadSupplierOptions={loadSupplierOptions}
                onFilterChange={(next) => {
                  setActiveFilters(next)
                  setPage(1)
                }}
                onPageChange={setPage}
                onLimitChange={setLimit}
                onEdit={openEditDialog}
                onDelete={requestSoftDelete}
              />

              <DeletedOrderPlacementsSection
                data={deletedRecords}
                meta={deletedMeta}
                loading={loading}
                page={deletedPage}
                limit={deletedLimit}
                filters={deletedFilters}
                access={access ?? NO_ACCESS}
                loadBuyerOptions={loadBuyerOptions}
                loadJobOptions={loadFilterJobOptions}
                loadCurrencyOptions={loadCurrencyOptions}
                loadSupplierOptions={loadSupplierOptions}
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

      <OrderPlacementFormDialog
        key={`${editorOpen ? "open" : "closed"}-${editorMode}-${editingId ?? "new"}`}
        open={editorOpen}
        mode={editorMode}
        loading={editorLoading}
        submitting={editorSubmitting}
        loadingJobDetails={loadingJobDetails}
        values={editorValues}
        errors={editorErrors}
        selectedBuyer={selectedBuyer}
        selectedJob={selectedJob}
        selectedCurrency={selectedCurrency}
        selectedSupplier={selectedSupplier}
        loadBuyerOptions={loadBuyerOptions}
        loadJobOptions={loadFormJobOptions}
        loadCurrencyOptions={loadCurrencyOptions}
        loadSupplierOptions={loadSupplierOptions}
        loadCompanyQuotationOptions={loadCompanyQuotationOptions}
        onBuyerOptionChange={setSelectedBuyer}
        onJobOptionChange={setSelectedJob}
        onCurrencyOptionChange={setSelectedCurrency}
        onSupplierOptionChange={setSelectedSupplier}
        onValuesChange={setEditorValues}
        onExchangeRateRefresh={refreshExchangeRate}
        onJobDetailsLoad={loadJobDetails}
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={() => void submitEditor(editorValues)}
        onAddNew={access?.canCreate ? openCreateDialog : undefined}
        onEdit={() => {
          setEditorErrors([])
          setEditorMode("edit")
        }}
      />

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        record={deleteTarget}
        working={deleteWorking}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={() => void confirmSoftDelete()}
      />

      <DeletedActionDialog
        open={Boolean(pendingTarget && pendingMode)}
        action={pendingMode ?? "restore"}
        record={pendingTarget}
        working={pendingWorking}
        onOpenChange={(open) => {
          if (!open) {
            setPendingTarget(null)
            setPendingMode(null)
          }
        }}
        onConfirm={() => void confirmPendingAction()}
      />
    </div>
  )
}
