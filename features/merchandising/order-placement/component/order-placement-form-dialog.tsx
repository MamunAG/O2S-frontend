"use client"

import type { KeyboardEvent } from "react"
import { useCallback, useRef, useState } from "react"
import { ArrowDownToLine, FileText, Info, Loader2, PackageCheck, Settings } from "lucide-react"

import {
  APP_FORM_SECTION_BUTTON_CLASS,
  APP_FORM_SECTION_CARD_CLASS,
  APP_FORM_SECTION_HEADER_BORDERED_CLASS,
  APP_FORM_SECTION_HEADER_CLASS,
} from "@/components/app-form-section"
import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { appGridCell, handleAppGridKeyDown } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

import type { PlacementQuotationOption } from "../order-placement.api"
import type { OrderPlacementDetailFormValues, OrderPlacementDialogSectionId, OrderPlacementFormError, OrderPlacementFormValues } from "../order-placement.types"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"

// R28: every column resizes (checkbox and row actions excepted); default widths in px.
const PLACEMENT_LINE_COLUMNS: AppGridColumn[] = [
  { id: "po", width: 140 },
  { id: "style", width: 150 },
  { id: "size", width: 90 },
  { id: "color", width: 110 },
  { id: "qty", width: 80 },
  { id: "fob", width: 80 },
  { id: "cm", width: 80 },
  { id: "delivery", width: 110 },
  { id: "companyCm", width: 110 },
  { id: "companyFob", width: 110 },
  { id: "shipment", width: 140 },
  { id: "totalCm", width: 100 },
  { id: "totalFob", width: 100 },
]

type SelectOption = AppComboboxOption
type CompanyEditableField = "companyCmPerDzn" | "companyFob" | "companyShipmentDate"

type OrderPlacementFormDialogProps = {
  open: boolean
  /** "view": the saved placement read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  loading: boolean
  submitting: boolean
  loadingJobDetails: boolean
  values: OrderPlacementFormValues
  errors: OrderPlacementFormError[]
  selectedBuyer: SelectOption | null
  selectedJob: SelectOption | null
  selectedCurrency: SelectOption | null
  selectedSupplier: SelectOption | null
  loadBuyerOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<SelectOption>>
  loadJobOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<SelectOption>>
  loadCurrencyOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<SelectOption>>
  loadSupplierOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<SelectOption>>
  loadCompanyQuotationOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<PlacementQuotationOption>>
  onBuyerOptionChange: (option: SelectOption | null) => void
  onJobOptionChange: (option: SelectOption | null) => void
  onCurrencyOptionChange: (option: SelectOption | null) => void
  onSupplierOptionChange: (option: SelectOption | null) => void
  onValuesChange: (values: OrderPlacementFormValues) => void
  onExchangeRateRefresh: (currencyId: string, placementDate: string) => Promise<void>
  onJobDetailsLoad: (jobId: string) => Promise<OrderPlacementDetailFormValues[]>
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}

const INPUT_CLASS = "h-7 rounded-sm px-1.5 text-xs"
const NO_QUOTATION = { companyQuotationId: "", companyQuotationLabel: "" }
// Basic Info: label right on its input, every input h-7 (R22).
const FIELD_INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const TABLE_CELL_CLASS = "px-2 py-2 align-top text-xs text-slate-700 dark:text-slate-200"
const FIELD_CLASS = "min-w-0 space-y-0.5"
// The company columns are a keyboard grid (R24): Enter / Shift+Enter move down / up, Tab / Shift+Tab across.
const GRID_ID = "order-placement-details"
const GRID_COLUMNS: Record<CompanyEditableField, number> = { companyCmPerDzn: 0, companyFob: 1, companyShipmentDate: 2 }
const SECTIONS: Array<{ id: OrderPlacementDialogSectionId; label: string; icon: typeof Info }> = [
  { id: "basic-info", label: "Basic Info", icon: Info },
  { id: "details", label: "Placement Details", icon: PackageCheck },
  { id: "status", label: "Status", icon: Settings },
]

function FieldLabel({ children, required = false }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

function RailItem({
  section,
  active,
  count,
  hasError,
  onClick,
}: {
  section: (typeof SECTIONS)[number]
  active: boolean
  count?: number
  hasError: boolean
  onClick: () => void
}) {
  const Icon = section.icon
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium text-slate-600 transition-colors outline-none dark:text-slate-300",
        active ? "border-l-2 border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300" : "hover:bg-slate-900/5 dark:hover:bg-white/[0.04]",
        hasError && !active ? "text-red-600 dark:text-red-300" : "",
      )}
    >
      <Icon className="size-4" />
      <span className="min-w-0 flex-1 truncate">{section.label}</span>
      {hasError ? <span className="size-2 rounded-full bg-red-500" /> : null}
      {typeof count === "number" ? <Badge className="rounded-md bg-blue-600/15 px-2 py-0 text-xs text-blue-700 hover:bg-blue-600/15 dark:text-blue-200">{count}</Badge> : null}
    </button>
  )
}

function hideZeroValue(value: string | number | null | undefined) {
  const stringValue = value == null ? "" : String(value)
  return /^0(?:\.0+)?$/.test(stringValue.trim()) ? "" : stringValue
}

function calculateCompanyCm(quantity: string | number | null | undefined, companyCmPerDzn: string | number | null | undefined) {
  const quantityValue = Number(quantity)
  const cmValue = Number(companyCmPerDzn)
  if (!Number.isFinite(quantityValue) || !Number.isFinite(cmValue)) return "0"
  const total = (quantityValue / 12) * cmValue
  return formatNumber(total)
}

function calculateCompanyFob(quantity: string | number | null | undefined, companyFob: string | number | null | undefined) {
  const quantityValue = Number(quantity)
  const fobValue = Number(companyFob)
  if (!Number.isFinite(quantityValue) || !Number.isFinite(fobValue)) return "0"
  return formatNumber(quantityValue * fobValue)
}

function formatNumber(value: number) {
  if (!Number.isFinite(value)) return "0"
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "")
}

function normalizeExchangeRateInput(value: string) {
  return /^-?\d*\.?\d*$/.test(value) ? value : null
}

function normalizeExchangeRateOnBlur(value: string) {
  const numericValue = Number(value)
  return Number.isFinite(numericValue) && numericValue > 0 ? value : "1"
}

function sumDetails(details: OrderPlacementDetailFormValues[], key: "quantity" | "totalCompanyCm" | "totalCompanyFob") {
  return details.reduce((total, detail) => {
    const value = Number(detail[key])
    return Number.isFinite(value) ? total + value : total
  }, 0)
}

function sumProfitValue(details: OrderPlacementDetailFormValues[]) {
  return details.reduce((total, detail) => {
    const quantityValue = Number(detail.quantity)
    const jobFobValue = Number(detail.fob)
    const companyFobValue = Number(detail.companyFob)
    if (!Number.isFinite(quantityValue) || !Number.isFinite(jobFobValue)) return total

    const jobValue = quantityValue * jobFobValue
    const companyValue = Number.isFinite(companyFobValue) ? quantityValue * companyFobValue : 0
    return total + jobValue - companyValue
  }, 0)
}

function isFillDownShortcut(event: KeyboardEvent<HTMLElement>) {
  return (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d"
}

export function OrderPlacementFormDialog({
  open,
  mode,
  onAddNew,
  onEdit,
  loading,
  submitting,
  loadingJobDetails,
  values,
  errors,
  selectedBuyer,
  selectedJob,
  selectedCurrency,
  selectedSupplier,
  loadBuyerOptions,
  loadJobOptions,
  loadCurrencyOptions,
  loadSupplierOptions,
  loadCompanyQuotationOptions,
  onBuyerOptionChange,
  onJobOptionChange,
  onCurrencyOptionChange,
  onSupplierOptionChange,
  onValuesChange,
  onExchangeRateRefresh,
  onJobDetailsLoad,
  onOpenChange,
  onSubmit,
}: OrderPlacementFormDialogProps) {
  const [activeSection, setActiveSection] = useState<OrderPlacementDialogSectionId>("basic-info")
  const [activeFillDownRowIndex, setActiveFillDownRowIndex] = useState<number | null>(null)
  const [activeFillDownField, setActiveFillDownField] = useState<CompanyEditableField | null>(null)
  const [jobDetailsError, setJobDetailsError] = useState("")
  const sectionRefs = useRef<Record<OrderPlacementDialogSectionId, HTMLDivElement | null>>({ "basic-info": null, details: null, status: null })
  const isEditMode = mode !== "create"
  // R32: view mode is read only.
  const viewing = mode === "view"
  // The linked quotation as the combobox shows it; only its id and label are kept in the form.
  const selectedQuotation: PlacementQuotationOption | null = values.companyQuotationId
    ? { value: values.companyQuotationId, label: values.companyQuotationLabel || values.companyQuotationId, styleId: "", styleNo: "", supplierId: "", supplierName: "", fobPrice: null, cmPerDzn: null }
    : null
  const totalQuantity = formatNumber(sumDetails(values.orderPlacementDetails, "quantity"))
  const totalCompanyCm = formatNumber(sumDetails(values.orderPlacementDetails, "totalCompanyCm"))
  const totalCompanyFob = formatNumber(sumDetails(values.orderPlacementDetails, "totalCompanyFob"))
  const totalProfit = formatNumber(sumProfitValue(values.orderPlacementDetails))

  const spyPause = useRef<ReturnType<typeof setTimeout> | null>(null)

  /**
   * R33 scroll spy: the left nav follows the scroll. The selected section is the last one whose top has reached the
   * scroll area's top (a 48px line under it); at the very bottom it is the last one rendered. A ref callback with a
   * cleanup (React 19), so it attaches whenever the scroll area mounts.
   */
  const trackSections = useCallback((viewport: HTMLDivElement | null) => {
    if (!viewport) return
    const onScroll = () => {
      if (spyPause.current) return
      const rendered = SECTIONS.map((section) => section.id).filter((id) => sectionRefs.current[id])
      if (!rendered.length) return
      let current = rendered[0]
      if (viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - 2) {
        current = rendered[rendered.length - 1]
      } else {
        const line = viewport.getBoundingClientRect().top + 48
        for (const id of rendered) {
          if ((sectionRefs.current[id]?.getBoundingClientRect().top ?? Infinity) <= line) current = id
        }
      }
      setActiveSection(current)
    }
    viewport.addEventListener("scroll", onScroll, { passive: true })
    return () => viewport.removeEventListener("scroll", onScroll)
  }, [])

  /** A section card, outlined in the nav's blue while selected (R33). */
  function sectionClass(id: OrderPlacementDialogSectionId) {
    return cn(
      APP_FORM_SECTION_CARD_CLASS,
      "transition-[border-color,box-shadow]",
      activeSection === id && "border-blue-500/70 ring-2 ring-blue-500/30 dark:border-blue-400/60 dark:ring-blue-400/25",
    )
  }

  function scrollToSection(sectionId: OrderPlacementDialogSectionId) {
    setActiveSection(sectionId)
    // the spy waits while the smooth scroll passes the sections in between
    if (spyPause.current) clearTimeout(spyPause.current)
    spyPause.current = setTimeout(() => {
      spyPause.current = null
    }, 1000)
    sectionRefs.current[sectionId]?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  function update<K extends keyof OrderPlacementFormValues>(key: K, value: OrderPlacementFormValues[K]) {
    onValuesChange({ ...values, [key]: value })
  }

  function updateDetail(detailId: string, patch: Partial<OrderPlacementDetailFormValues>) {
    onValuesChange({
      ...values,
      orderPlacementDetails: values.orderPlacementDetails.map((detail) => {
        if (detail.id !== detailId) return detail
        const nextDetail = { ...detail, ...patch }
        nextDetail.totalCompanyCm = calculateCompanyCm(nextDetail.quantity, nextDetail.companyCmPerDzn)
        nextDetail.totalCompanyFob = calculateCompanyFob(nextDetail.quantity, nextDetail.companyFob)
        return nextDetail
      }),
    })
  }

  function handleCompanyInputFocus(rowIndex: number, field: CompanyEditableField) {
    setActiveFillDownRowIndex(rowIndex)
    setActiveFillDownField(field)
  }

  function fillDownFromRow(rowIndex: number, field: CompanyEditableField | null) {
    if (rowIndex < 0 || rowIndex >= values.orderPlacementDetails.length - 1) return
    if (!field) return

    const source = values.orderPlacementDetails[rowIndex]
    const nextOrderPlacementDetails = values.orderPlacementDetails.map((detail, index) => {
      if (index <= rowIndex) return detail

      const nextDetail = {
        ...detail,
        [field]: source[field],
      }
      if (field === "companyCmPerDzn") nextDetail.totalCompanyCm = calculateCompanyCm(nextDetail.quantity, nextDetail.companyCmPerDzn)
      if (field === "companyFob") nextDetail.totalCompanyFob = calculateCompanyFob(nextDetail.quantity, nextDetail.companyFob)
      return nextDetail
    })

    onValuesChange({ ...values, orderPlacementDetails: nextOrderPlacementDetails })
  }

  // A company cell: the keyboard grid's attributes, Ctrl / Cmd+D fills its value down, and its focus marks the
  // row and column Fill Down copies from.
  function companyCell(rowIndex: number, field: CompanyEditableField) {
    return {
      ...appGridCell(GRID_ID, rowIndex, GRID_COLUMNS[field]),
      onFocus: () => handleCompanyInputFocus(rowIndex, field),
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (isFillDownShortcut(event)) {
          event.preventDefault()
          fillDownFromRow(rowIndex, field)
          return
        }
        handleAppGridKeyDown(event)
      },
    }
  }

  async function handleJobChange(option: SelectOption | null) {
    onJobOptionChange(option)
    setJobDetailsError("")
    setActiveFillDownRowIndex(null)
    setActiveFillDownField(null)
    if (!option) {
      onValuesChange({ ...values, jobId: "", ...NO_QUOTATION, orderPlacementDetails: [] })
      return
    }

    try {
      const details = await onJobDetailsLoad(option.value)
      onValuesChange({ ...values, jobId: option.value, ...NO_QUOTATION, orderPlacementDetails: details })
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : "Unable to load job details right now."
      setJobDetailsError(message)
      onValuesChange({ ...values, jobId: option.value, ...NO_QUOTATION, orderPlacementDetails: [] })
    }
  }

  // A SELECTED company quotation (M-09): its company becomes the placement's, and its FOB / CM per dozen go onto the
  // lines of its style (totals worked out again). Clearing it only unlinks; the prices stay as they are.
  function handleQuotationChange(option: PlacementQuotationOption | null) {
    if (!option) {
      onValuesChange({ ...values, ...NO_QUOTATION })
      return
    }
    if (option.supplierId) onSupplierOptionChange({ value: option.supplierId, label: option.supplierName || option.supplierId })
    const orderPlacementDetails = values.orderPlacementDetails.map((detail) => {
      if (!option.styleId || detail.styleId !== option.styleId) return detail
      const next = { ...detail }
      if (option.fobPrice != null && option.fobPrice > 0) {
        next.companyFob = String(option.fobPrice)
        next.totalCompanyFob = calculateCompanyFob(next.quantity, next.companyFob)
      }
      if (option.cmPerDzn != null && option.cmPerDzn > 0) {
        next.companyCmPerDzn = String(option.cmPerDzn)
        next.totalCompanyCm = calculateCompanyCm(next.quantity, next.companyCmPerDzn)
      }
      return next
    })
    onValuesChange({
      ...values,
      companyQuotationId: option.value,
      companyQuotationLabel: option.label,
      companyId: option.supplierId || values.companyId,
      orderPlacementDetails,
    })
  }

  function handleCurrencyChange(option: SelectOption | null) {
    onCurrencyOptionChange(option)
    const currencyId = option?.value ?? ""
    onValuesChange({ ...values, currencyId })
    if (currencyId) void onExchangeRateRefresh(currencyId, values.placementDate)
  }

  function handlePlacementDateChange(placementDate: string) {
    onValuesChange({ ...values, placementDate })
    if (values.currencyId) void onExchangeRateRefresh(values.currencyId, placementDate)
  }

  const errorBySection = new Set(errors.map((error) => error.section))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-xl border-slate-200/70 bg-slate-50 p-0 shadow-2xl sm:left-1/2 sm:top-1/2 sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg 2xl:w-[min(1400px,calc(100vw-4rem))] 2xl:max-w-[min(1400px,calc(100vw-4rem))] dark:border-white/10 dark:bg-[#080a14]">
        <form
          className="grid h-full max-h-[95dvh] min-h-0 w-full max-w-full min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-h-[calc(100vh-2rem)]"
          onSubmit={(event) => {
            event.preventDefault()
            if (!viewing) onSubmit()
          }}
        >
          {/* Header bar: stays put while the body scrolls (R16). */}
          <div className="border-b border-slate-200/70 bg-white/80 py-1 pr-10 pl-6 dark:border-white/10 dark:bg-[#0a0d19]/95">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{mode === "create" ? "New order placement" : mode === "edit" ? "Edit order placement" : "Order placement"}</DialogTitle>
              <DialogDescription>{viewing ? APP_RECORD_VIEW_DESCRIPTION : "জবের PO লাইনে সাপ্লায়ার কোম্পানির দাম ও শিপমেন্টের তারিখ দিন।"}</DialogDescription>
            </DialogHeader>
            {errors.length > 0 ? (
              <div className="mt-2 mb-1 max-h-28 overflow-y-auto rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                <p className="font-medium">Please fix the following:</p>
                <ul className="mt-1 space-y-1">
                  {errors.map((error) => (
                    <li key={`${error.section}-${error.message}`}>{error.message}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="grid min-h-0 min-w-0 grid-cols-1 overflow-hidden md:grid-cols-[220px_minmax(0,1fr)]">
            <aside className="hidden border-r border-slate-200/70 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03] md:block">
              <div className="space-y-1">
                {SECTIONS.map((section) => (
                  <RailItem key={section.id} section={section} active={activeSection === section.id} count={section.id === "details" ? values.orderPlacementDetails.length : undefined} hasError={errorBySection.has(section.id)} onClick={() => scrollToSection(section.id)} />
                ))}
              </div>
            </aside>

            {/* R32: view mode disables every control in the body (the section list beside it still scrolls). */}
            <fieldset disabled={viewing} className="contents">
            <div className="min-h-0 min-w-0 overflow-hidden">
              <ScrollArea
                className="h-full min-h-0 min-w-0 max-w-full overflow-hidden"
                viewportRef={trackSections}
                viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
              >
                <div className="w-full max-w-full min-w-0 space-y-2.5 overflow-x-hidden p-2 sm:p-3">
                  {loading ? (
                    <div className="space-y-3">
                      <Skeleton className="h-36 rounded-lg" />
                      <Skeleton className="h-80 rounded-lg" />
                    </div>
                  ) : (
                    <>
                      <Card ref={(element) => { sectionRefs.current["basic-info"] = element }} id="basic-info" className={sectionClass("basic-info")}>
                        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                          <CardTitle className="text-sm">Basic Info</CardTitle>
                        </CardHeader>
                        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:px-4 md:grid-cols-2 xl:grid-cols-3">
                          <div className={FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel required>Buyer</FieldLabel>
                              <AppListPageLink href="/merchandising/masters/buyers" label="buyer" className="size-3.5 [&>svg]:size-3" />
                            </div>
                            <AppCombobox value={selectedBuyer} onValueChange={(option) => { setActiveFillDownRowIndex(null); setActiveFillDownField(null); onBuyerOptionChange(option); onJobOptionChange(null); onValuesChange({ ...values, buyerId: option?.value ?? "", jobId: "", ...NO_QUOTATION, orderPlacementDetails: [] }) }} loadItems={loadBuyerOptions} placeholder="Search buyer" disabled={isEditMode} showClear={Boolean(values.buyerId) && !isEditMode} inputClassName={FIELD_INPUT_CLASS} />
                          </div>
                          <div className={FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel required>Job</FieldLabel>
                              <AppListPageLink href="/merchandising/production/orders/purchase-order" label="job" className="size-3.5 [&>svg]:size-3" />
                            </div>
                            <AppCombobox value={selectedJob} onValueChange={(option) => void handleJobChange(option)} loadItems={loadJobOptions} placeholder={values.buyerId ? "Search job" : "Select buyer first"} disabled={isEditMode || !values.buyerId || loadingJobDetails} loading={loadingJobDetails} showClear={Boolean(values.jobId) && !isEditMode} emptyMessage="No job of this buyer in the selected company." inputClassName={FIELD_INPUT_CLASS} />
                          </div>
                          <div className={FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel>Company Quotation</FieldLabel>
                              <AppListPageLink href="/merchandising/production/sourcing/company-quotations" label="company quotation" className="size-3.5 [&>svg]:size-3" />
                            </div>
                            <AppCombobox<PlacementQuotationOption>
                              key={values.jobId || "no-job"}
                              value={selectedQuotation}
                              onValueChange={handleQuotationChange}
                              loadItems={loadCompanyQuotationOptions}
                              placeholder={values.jobId ? "Search quotation no." : "Select job first"}
                              disabled={!values.jobId}
                              showClear={Boolean(values.companyQuotationId)}
                              emptyMessage="No selected company quotation for this job."
                              inputClassName={FIELD_INPUT_CLASS}
                            />
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title="বাছাই করা কোম্পানি কোটেশন দিলে তার কোম্পানি ও স্টাইলের লাইনে FOB / CM বসে যায়।">
                              বাছাই করা কোম্পানি কোটেশন দিলে তার কোম্পানি ও স্টাইলের লাইনে FOB / CM বসে যায়।
                            </p>
                          </div>
                          <div className={FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel required>Currency</FieldLabel>
                              <AppListPageLink href="/app-config/data/currencies" label="currency" className="size-3.5 [&>svg]:size-3" />
                            </div>
                            <AppCombobox value={selectedCurrency} onValueChange={handleCurrencyChange} loadItems={loadCurrencyOptions} placeholder="Search currency" showClear={Boolean(values.currencyId)} inputClassName={FIELD_INPUT_CLASS} />
                          </div>
                          <div className={FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel required>Company</FieldLabel>
                              <AppListPageLink href="/app-config/data/suppliers" label="supplier" className="size-3.5 [&>svg]:size-3" />
                            </div>
                            <AppCombobox value={selectedSupplier} onValueChange={(option) => { onSupplierOptionChange(option); update("companyId", option?.value ?? "") }} loadItems={loadSupplierOptions} placeholder="Search supplier company" showClear={Boolean(values.companyId)} inputClassName={FIELD_INPUT_CLASS} />
                          </div>
                          <div className={FIELD_CLASS}>
                            <FieldLabel required>Placement Date</FieldLabel>
                            <AppDatePicker value={values.placementDate} onValueChange={(value) => handlePlacementDateChange(value)} required className={FIELD_INPUT_CLASS} />
                          </div>
                          <div className={FIELD_CLASS}>
                            <FieldLabel>Exchange Rate BDT</FieldLabel>
                            <Input
                              value={values.exchangeRateBDT}
                              onChange={(event) => {
                                const nextValue = normalizeExchangeRateInput(event.target.value)
                                if (nextValue == null) return
                                update("exchangeRateBDT", nextValue)
                              }}
                              onBlur={(event) => update("exchangeRateBDT", normalizeExchangeRateOnBlur(event.target.value))}
                              inputMode="decimal"
                              className={FIELD_INPUT_CLASS}
                            />
                          </div>
                        </CardContent>
                      </Card>

                      <Card ref={(element) => { sectionRefs.current.details = element }} id="details" className={sectionClass("details")}>
                        <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                          <div className="flex items-center gap-3">
                            <CardTitle className="text-sm">Placement Details</CardTitle>
                            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{values.orderPlacementDetails.length} rows</Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs text-slate-500 dark:text-slate-400">Enter দিলে নিচের সারিতে, Tab দিলে পাশের ঘরে যায়; Ctrl/Cmd+D চলতি ঘরের মান নিচে ভরে দেয়।</p>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={APP_FORM_SECTION_BUTTON_CLASS}
                              disabled={activeFillDownRowIndex == null || activeFillDownField == null || activeFillDownRowIndex >= values.orderPlacementDetails.length - 1}
                              onClick={() => {
                                if (activeFillDownRowIndex == null) return
                                fillDownFromRow(activeFillDownRowIndex, activeFillDownField)
                              }}
                            >
                              <ArrowDownToLine className="size-3" />
                              Fill Down
                            </Button>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-3 px-3 py-3 sm:px-4">
                          {jobDetailsError ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">{jobDetailsError}</div> : null}
                          {loadingJobDetails ? (
                            <Skeleton className="h-48 rounded-lg" />
                          ) : values.orderPlacementDetails.length === 0 ? (
                            <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">Select a buyer and job to load PO detail rows.</div>
                          ) : (
                            <>
                              <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                                <AppGridTable gridId="order-placement-lines" columns={PLACEMENT_LINE_COLUMNS} className="table-fixed text-left text-xs">
                                  <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                                    <tr>
                                      <AppGridTh column="po" className="px-2 py-2">PO</AppGridTh>
                                      <AppGridTh column="style" className="px-2 py-2">Style</AppGridTh>
                                      <AppGridTh column="size" className="px-2 py-2">Size</AppGridTh>
                                      <AppGridTh column="color" className="px-2 py-2">Color</AppGridTh>
                                      <AppGridTh column="qty" className="px-2 py-2">Qty</AppGridTh>
                                      <AppGridTh column="fob" className="px-2 py-2">FOB</AppGridTh>
                                      <AppGridTh column="cm" className="px-2 py-2">CM/Dzn</AppGridTh>
                                      <AppGridTh column="delivery" className="px-2 py-2">Delivery</AppGridTh>
                                      <AppGridTh column="companyCm" className="px-2 py-2">Company CM/Dzn</AppGridTh>
                                      <AppGridTh column="companyFob" className="px-2 py-2">Company FOB</AppGridTh>
                                      <AppGridTh column="shipment" className="px-2 py-2">Shipment</AppGridTh>
                                      <AppGridTh column="totalCm" className="px-2 py-2">Total CM</AppGridTh>
                                      <AppGridTh column="totalFob" className="px-2 py-2">Total FOB</AppGridTh>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                                    {values.orderPlacementDetails.map((detail, index) => (
                                      <tr key={detail.id} className="bg-white dark:bg-transparent">
                                        <td className={TABLE_CELL_CLASS}><span className="block min-w-0 truncate">{detail.poLabel}</span></td>
                                        <td className={TABLE_CELL_CLASS}><span className="block min-w-0 truncate">{detail.styleLabel}</span></td>
                                        <td className={TABLE_CELL_CLASS}><span className="block min-w-0 truncate">{detail.sizeLabel}</span></td>
                                        <td className={TABLE_CELL_CLASS}><span className="block min-w-0 truncate">{detail.colorLabel}</span></td>
                                        <td className={TABLE_CELL_CLASS}><span className="block min-w-0 truncate">{hideZeroValue(detail.quantity)}</span></td>
                                        <td className={TABLE_CELL_CLASS}><span className="block min-w-0 truncate">{hideZeroValue(detail.fob)}</span></td>
                                        <td className={TABLE_CELL_CLASS}><span className="block min-w-0 truncate">{hideZeroValue(detail.cm)}</span></td>
                                        <td className={TABLE_CELL_CLASS}><span className="block min-w-0 truncate">{detail.deliveryDate}</span></td>
                                        <td className="px-1.5 py-2 align-top"><Input value={hideZeroValue(detail.companyCmPerDzn)} {...companyCell(index, "companyCmPerDzn")} onChange={(event) => updateDetail(detail.id, { companyCmPerDzn: event.target.value })} inputMode="decimal" className={INPUT_CLASS} /></td>
                                        <td className="px-1.5 py-2 align-top"><Input value={hideZeroValue(detail.companyFob)} {...companyCell(index, "companyFob")} onChange={(event) => updateDetail(detail.id, { companyFob: event.target.value })} inputMode="decimal" className={INPUT_CLASS} /></td>
                                        <td className="px-1.5 py-2 align-top"><AppDatePicker value={detail.companyShipmentDate} {...companyCell(index, "companyShipmentDate")} onValueChange={(value) => updateDetail(detail.id, { companyShipmentDate: value })} className={INPUT_CLASS} /></td>
                                        <td className={TABLE_CELL_CLASS}><span className="block min-w-0 truncate">{hideZeroValue(detail.totalCompanyCm)}</span></td>
                                        <td className={TABLE_CELL_CLASS}><span className="block min-w-0 truncate">{hideZeroValue(detail.totalCompanyFob)}</span></td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </AppGridTable>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 rounded-md border border-slate-200/70 bg-slate-50/80 px-3 py-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200">
                                <Label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Quantity:</Label>
                                <span className="font-medium text-slate-900 dark:text-white">{totalQuantity}</span>
                                <Label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Company CM:</Label>
                                <span className="font-medium text-slate-900 dark:text-white">{totalCompanyCm}</span>
                                <Label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Company FOB:</Label>
                                <span className="font-medium text-slate-900 dark:text-white">{totalCompanyFob}</span>
                                <Label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Profit:</Label>
                                <span className="font-medium text-slate-900 dark:text-white">{totalProfit}</span>
                              </div>
                            </>
                          )}
                        </CardContent>
                      </Card>

                      <Card ref={(element) => { sectionRefs.current.status = element }} id="status" className={sectionClass("status")}>
                        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                          <CardTitle className="text-sm">Status</CardTitle>
                        </CardHeader>
                        <CardContent className="px-3 pb-3 sm:px-4">
                          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                            <div className="flex items-center justify-between gap-4">
                              <div>
                                <p className="text-sm font-medium">Placed</p>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Placed দিলে প্লেসমেন্টটি কোম্পানির সাথে নিশ্চিত বলে ধরা হয়।</p>
                              </div>
                              <Switch checked={values.isPlaced} onCheckedChange={(checked) => update("isPlaced", checked)} />
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </>
                  )}
                </div>
              </ScrollArea>
            </div>
            </fieldset>
          </div>

          <div className="border-t border-slate-200/70 bg-white/80 px-6 py-2 dark:border-white/10 dark:bg-[#0a0d19]/95">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:w-32 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
              >
                {viewing ? "Close" : "Cancel"}
              </Button>
              {viewing && onEdit ? (
                <AppRecordViewActions onAddNew={onAddNew} onEdit={onEdit} disabled={loading} addNewClassName="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:w-32 sm:min-w-0 sm:px-2 sm:text-xs/relaxed" editClassName="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:w-32 sm:min-w-0 sm:px-2 sm:text-xs/relaxed" />
              ) : (
                <Button
                  type="submit"
                  disabled={loading || submitting || loadingJobDetails}
                  className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:w-32 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
                >
                  {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                  {mode === "create" ? "Save placement" : "Save changes"}
                </Button>
              )}
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
