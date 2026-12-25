"use client"

import { useCallback, useRef, useState, type DragEvent, type ReactNode } from "react"
import {
  BadgeCheck,
  CalendarDays,
  Copy,
  GripVertical,
  Hash,
  Layers,
  X,
  Info,
  Loader2,
  PackageCheck,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  FileText,
  Download,
} from "lucide-react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxOption,
} from "@/components/app-combobox"
import {
  APP_FORM_SECTION_BUTTON_CLASS,
  APP_FORM_SECTION_CARD_CLASS,
  APP_FORM_SECTION_HEADER_BORDERED_CLASS,
  APP_FORM_SECTION_HEADER_CLASS,
} from "@/components/app-form-section"
import { AppBulkUploadMenu } from "@/components/app-bulk-upload-menu"
import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

import type {
  JobAiAssistRow,
  JobDetailFormValues,
  JobDialogSectionId,
  JobFormError,
  JobFormValues,
  JobPoSummaryResult,
} from "../job.types"
import { JobAiAssistDialog } from "./job-ai-assist-dialog"
import {
  type AiAssistFocusColumn,
  type AiAssistMasterDataMatches,
  getAiAssistRowKey,
  useJobAiAssistStore,
} from "./job-ai-assist.store"
import { JobPoSummaryDialog } from "./job-po-summary-dialog"
import {
  fillDownJobDetails,
  JobFillDownMenu,
  jobFillDownModeLabel,
  type JobFillDownColumn,
} from "./job-fill-down"
import {
  JobStyleSizesDialog,
  type JobStyleSizesSelection,
  type JobStyleSizesSource,
} from "./job-style-sizes-dialog"
import { AppDatePicker } from "@/components/app-date-picker"
import { CommissionRateFields } from "@/features/merchandising/commission/component/commission-rate-fields"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"

// R28: every column resizes (checkbox and row actions excepted); default widths in px.
const JOB_DETAIL_COLUMNS: AppGridColumn[] = [
  { id: "select", width: 32, resizable: false },
  { id: "sl", width: 48 },
  { id: "po", width: 176 },
  { id: "style", width: 192 },
  { id: "size", width: 112 },
  { id: "color", width: 128 },
  { id: "season", width: 120 },
  { id: "qty", width: 72 },
  { id: "fob", width: 72 },
  { id: "totalFob", width: 96 },
  { id: "cm", width: 80 },
  { id: "delivery", width: 136 },
  { id: "cutting", width: 112 },
  { id: "remarks", width: 224 },
  { id: "actions", width: 80, resizable: false },
]

type SelectOption = AppComboboxOption
type JobFormDialogProps = {
  open: boolean
  /** "view": the saved job read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  loading: boolean
  submitting: boolean
  values: JobFormValues
  errors: JobFormError[]
  jobNo?: string
  suggestedJobNo?: string
  selectedCompany: SelectOption | null
  selectedBuyer: SelectOption | null
  selectedMerchandiser: SelectOption | null
  loadCompanyOptions: (
    params: AppComboboxLoadParams
  ) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  loadBuyerOptions: (
    params: AppComboboxLoadParams
  ) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  loadEmployeeOptions: (
    params: AppComboboxLoadParams
  ) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  loadStyleOptions: (
    params: AppComboboxLoadParams
  ) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  loadSizeOptions: (
    params: AppComboboxLoadParams
  ) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  loadColorOptions: (
    params: AppComboboxLoadParams
  ) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  /** A line's Season picker (M-19). */
  loadSeasonOptions: (
    params: AppComboboxLoadParams
  ) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  /** A style's sizes and colors, for PO Details' "Add by style". */
  loadStyleSizes: (styleId: string) => Promise<JobStyleSizesSource>
  /** M-04: the job's buyer's accepted price quotations (an empty list without a buyer). */
  loadPriceQuotationOptions: (
    params: AppComboboxLoadParams
  ) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  /** M-04: lines whose style was just picked; the workspace fills a blank FOB with the agreed price. */
  onDetailStylesPicked: (detailIds: string[], styleId: string) => void
  onCompanyOptionChange: (option: SelectOption | null) => void
  onBuyerOptionChange: (option: SelectOption | null) => void
  onMerchandiserOptionChange: (option: SelectOption | null) => void
  onValuesChange: (values: JobFormValues) => void
  onAiAssistFileAnalyze: (file: File) => Promise<JobAiAssistRow[]>
  onAiAssistRowResolve: (params: {
    row: JobAiAssistRow
    buyerId?: string
  }) => Promise<AiAssistMasterDataMatches>
  /** The PO details template download / upload ("Upload PO details" checks a file; the workspace shows the report). */
  poTemplateDownloading: boolean
  poUploadChecking: boolean
  onPoTemplateDownload: () => void
  onPoUploadPick: (file: File) => void
  /** The PO upload report dialog, kept inside this dialog so it stacks above it. */
  poUploadDialog: ReactNode
  loadRecentPoOptions: (
    limit: number
  ) => Promise<Array<AppComboboxOption & { jobCount: number; rowCount: number }>>
  onPoSummarySearch: (poNumber: string) => Promise<JobPoSummaryResult>
  onPoSummaryExport: (poNumber: string) => Promise<void>
  /** Edit mode: this job's lines as an .xlsx (as saved). Not offered while creating. */
  onExport?: () => void
  exporting?: boolean
  onUseSuggestedJobNo?: (jobNo: string) => void
  /** The footer's left side (R29): the Configuration popover with the job number format. */
  footerStart?: ReactNode
  /** Beside the title on mobile: the footer's Configuration popover as an icon (R29, `placement="header"`). */
  titleEnd?: ReactNode
  /**
   * Edit mode (M-13): the "Confirmation & Amendments" section, given the ref the nav scrolls to and the class that
   * outlines it while selected (R33).
   */
  renderConfirmation?: (section: { ref: (element: HTMLDivElement | null) => void; className: string }) => ReactNode
  /** The buyer confirmed the order: the job stays with its buyer. */
  buyerLocked?: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}

const ORDER_TYPE_OPTIONS = [
  { value: "none", label: "Select order type" },
  { value: "Retail", label: "Retail" },
  { value: "Promotional", label: "Promotional" },
]

const JOB_DIALOG_INPUT_CLASS = "w-full min-w-0"
const JOB_DIALOG_FIELD_CLASS = "min-w-0 space-y-2"
/** Basic Info's fields: label and input close together, to keep the section compact. */
const JOB_BASIC_FIELD_CLASS = "min-w-0 space-y-0.5"
/** The buttons in a section header: GMT costing's size (outline, size="sm", APP_FORM_SECTION_BUTTON_CLASS), in blue. */
const JOB_HEADER_BUTTON_COLOR_CLASS = "border-blue-500/60 text-blue-600 dark:text-blue-300"
const JOB_HEADER_BUTTON_CLASS = `${APP_FORM_SECTION_BUTTON_CLASS} ${JOB_HEADER_BUTTON_COLOR_CLASS}`
const JOB_DIALOG_TABLE_INPUT_CLASS = "h-7 rounded-sm px-1.5 text-xs"

/** The PO Details grid's cells (desktop table and mobile cards): Enter / Shift+Enter / Tab / Shift+Tab (R24). */
const JOB_DETAILS_GRID = "job-details"
const JOB_DIALOG_SECTIONS: Array<{
  id: JobDialogSectionId
  label: string
  icon: typeof Info
}> = [
  { id: "basic-info", label: "Basic Info", icon: Info },
  { id: "details", label: "PO Details", icon: PackageCheck },
  { id: "confirmation", label: "Confirmation", icon: BadgeCheck },
  { id: "status", label: "Status", icon: Settings },
]

function FieldLabel({
  children,
  required = false,
}: {
  children: React.ReactNode
  required?: boolean
}) {
  return (
    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

function newDetailRow(
  previousDetail?: Partial<JobDetailFormValues>
): JobDetailFormValues {
  return {
    id: crypto.randomUUID(),
    pono: previousDetail?.pono ?? "",
    styleId: "",
    styleLabel: "",
    sizeId: "",
    sizeLabel: "",
    colorId: "",
    colorLabel: "",
    // The season carries over from the line above, as the PO number does.
    seasonId: previousDetail?.seasonId ?? "",
    seasonLabel: previousDetail?.seasonLabel ?? "",
    quantity: "0",
    fob: previousDetail?.fob ?? "0",
    cm: previousDetail?.cm ?? "0",
    deliveryDate: previousDetail?.deliveryDate ?? "",
    cuttingLimitPercentage: previousDetail?.cuttingLimitPercentage ?? "0",
    remarks: "",
  }
}

function calculateTotalFob(
  quantity: string | number | null | undefined,
  fob: string | number | null | undefined
) {
  const quantityValue = Number(quantity)
  const fobValue = Number(fob)

  if (!Number.isFinite(quantityValue) || !Number.isFinite(fobValue)) {
    return "0"
  }

  const total = quantityValue * fobValue

  if (Number.isInteger(total)) {
    return String(total)
  }

  return total.toFixed(2).replace(/\.?0+$/, "")
}

function hideZeroValue(value: string | number | null | undefined) {
  const stringValue = value == null ? "" : String(value)
  return /^0(?:\.0+)?$/.test(stringValue.trim()) ? "" : stringValue
}

function sumJobDetails<
  T extends {
    quantity?: string | number | null
    fob?: string | number | null
    cm?: string | number | null
  },
>(details: T[], valueKey: "fob" | "cm") {
  return details.reduce((total, detail) => {
    const quantityValue = Number(detail.quantity)
    const unitValue = Number(detail[valueKey])

    if (!Number.isFinite(quantityValue) || !Number.isFinite(unitValue)) {
      return total
    }

    return total + quantityValue * unitValue
  }, 0)
}

function sumJobCmPerDzn<
  T extends { quantity?: string | number | null; cm?: string | number | null },
>(details: T[]) {
  return details.reduce((total, detail) => {
    const quantityValue = Number(detail.quantity)
    const cmPerDznValue = Number(detail.cm)

    if (!Number.isFinite(quantityValue) || !Number.isFinite(cmPerDznValue)) {
      return total
    }

    return total + quantityValue * (cmPerDznValue / 12)
  }, 0)
}

function sumJobQuantities<T extends { quantity?: string | number | null }>(
  details: T[]
) {
  return details.reduce((total, detail) => {
    const quantityValue = Number(detail.quantity)

    if (!Number.isFinite(quantityValue)) {
      return total
    }

    return total + quantityValue
  }, 0)
}

function formatSummaryValue(value: number) {
  if (!Number.isFinite(value)) {
    return "0"
  }

  if (Number.isInteger(value)) {
    return String(value)
  }

  return value.toFixed(2).replace(/\.?0+$/, "")
}

function formatAiAssistDateForInput(value: string | null | undefined) {
  const normalizedValue = value?.trim()

  if (!normalizedValue) {
    return ""
  }

  const isoMatch = normalizedValue.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`
  }

  const monthMap: Record<string, string> = {
    jan: "01",
    january: "01",
    feb: "02",
    february: "02",
    mar: "03",
    march: "03",
    apr: "04",
    april: "04",
    may: "05",
    jun: "06",
    june: "06",
    jul: "07",
    july: "07",
    aug: "08",
    august: "08",
    sep: "09",
    sept: "09",
    september: "09",
    oct: "10",
    october: "10",
    nov: "11",
    november: "11",
    dec: "12",
    december: "12",
  }
  const parts = normalizedValue
    .toLowerCase()
    .split(/[\s\-/.]+/)
    .filter(Boolean)

  if (parts.length >= 3) {
    const [dayPart, monthPart, yearPart] = parts
    const day = Number(dayPart)
    const month =
      monthMap[monthPart] ??
      (Number(monthPart) >= 1 && Number(monthPart) <= 12
        ? String(Number(monthPart)).padStart(2, "0")
        : "")
    const year = Number(yearPart)

    if (day >= 1 && day <= 31 && month && year >= 1900) {
      return `${year}-${month}-${String(day).padStart(2, "0")}`
    }
  }

  return ""
}

function RailItem({
  section,
  active,
  count,
  hasError,
  onClick,
}: {
  section: (typeof JOB_DIALOG_SECTIONS)[number]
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
        active
          ? "border-l-2 border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300"
          : "hover:bg-slate-900/5 dark:hover:bg-white/[0.04]",
        hasError && !active ? "text-red-600 dark:text-red-300" : ""
      )}
    >
      <Icon className="size-4" />
      <span className="min-w-0 flex-1 truncate">{section.label}</span>
      {hasError ? <span className="size-2 rounded-full bg-red-500" /> : null}
      {typeof count === "number" ? (
        <Badge className="rounded-md bg-blue-600/15 px-2 py-0 text-xs text-blue-700 hover:bg-blue-600/15 dark:text-blue-200">
          {count}
        </Badge>
      ) : null}
    </button>
  )
}

export function JobFormDialog({
  open,
  mode,
  onAddNew,
  onEdit,
  editBlockedReason,
  loading,
  submitting,
  values,
  errors,
  jobNo,
  suggestedJobNo,
  selectedCompany,
  selectedBuyer,
  selectedMerchandiser,
  loadCompanyOptions,
  loadBuyerOptions,
  loadEmployeeOptions,
  loadStyleOptions,
  loadSizeOptions,
  loadColorOptions,
  loadSeasonOptions,
  loadStyleSizes,
  loadPriceQuotationOptions,
  onDetailStylesPicked,
  onCompanyOptionChange,
  onBuyerOptionChange,
  onMerchandiserOptionChange,
  onValuesChange,
  onAiAssistFileAnalyze,
  onAiAssistRowResolve,
  poTemplateDownloading,
  poUploadChecking,
  onPoTemplateDownload,
  onPoUploadPick,
  poUploadDialog,
  loadRecentPoOptions,
  onPoSummarySearch,
  onPoSummaryExport,
  onExport,
  exporting = false,
  onUseSuggestedJobNo,
  footerStart,
  titleEnd,
  renderConfirmation,
  buyerLocked = false,
  onOpenChange,
  onSubmit,
}: JobFormDialogProps) {
  const [companyOpen, setCompanyOpen] = useState(false)
  const [buyerOpen, setBuyerOpen] = useState(false)
  const [employeeOpen, setEmployeeOpen] = useState(false)
  const [activeSection, setActiveSection] =
    useState<JobDialogSectionId>("basic-info")
  const [poSummaryOpen, setPoSummaryOpen] = useState(false)
  const [openRowControl, setOpenRowControl] = useState("")
  const [draggingDetailId, setDraggingDetailId] = useState("")
  const [selectedDetailIds, setSelectedDetailIds] = useState<string[]>([])
  const [bulkEdit, setBulkEdit] = useState<"pono" | "deliveryDate" | null>(null)
  const [bulkValue, setBulkValue] = useState("")
  const [styleSizesOpen, setStyleSizesOpen] = useState(false)
  // A new key per open, so the "Add by style" dialog starts empty each time.
  const [styleSizesKey, setStyleSizesKey] = useState(0)
  const aiAssistFile = useJobAiAssistStore((state) => state.file)
  const aiAssistRows = useJobAiAssistStore((state) => state.rows)
  const aiAssistWorking = useJobAiAssistStore((state) => state.working)
  const addingAiAssistRowIndex = useJobAiAssistStore(
    (state) => state.addingRowIndex
  )
  const focusedAiAssistCell = useJobAiAssistStore((state) => state.focusedCell)
  const setAiAssistOpen = useJobAiAssistStore((state) => state.setOpen)
  const selectAiAssistFile = useJobAiAssistStore((state) => state.selectFile)
  const setAiAssistError = useJobAiAssistStore((state) => state.setError)
  const setAiAssistWorking = useJobAiAssistStore((state) => state.setWorking)
  const setAddingAiAssistRowIndex = useJobAiAssistStore(
    (state) => state.setAddingRowIndex
  )
  const setAddingAiAssistAll = useJobAiAssistStore(
    (state) => state.setAddingAll
  )
  const fillAiAssistColumnDownInStore = useJobAiAssistStore(
    (state) => state.fillColumnDown
  )
  const markAiAssistRowAdded = useJobAiAssistStore(
    (state) => state.markRowAdded
  )
  const resetAiAssistRowsForAnalyze = useJobAiAssistStore(
    (state) => state.resetRowsForAnalyze
  )
  const completeAiAssistAnalyze = useJobAiAssistStore(
    (state) => state.completeAnalyze
  )
  const sectionRefs = useRef<Record<JobDialogSectionId, HTMLElement | null>>({
    "basic-info": null,
    details: null,
    confirmation: null,
    status: null,
  })
  const spyPause = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sections = JOB_DIALOG_SECTIONS.filter((section) => section.id !== "confirmation" || renderConfirmation)

  /**
   * R33 scroll spy: the left nav follows the scroll. The selected section is the last one whose top has reached the
   * scroll area's top (a 48px line under it); at the very bottom it is the last one rendered. A ref callback with a
   * cleanup (React 19), so it attaches whenever the scroll area mounts.
   */
  const trackSections = useCallback((viewport: HTMLDivElement | null) => {
    if (!viewport) return
    const onScroll = () => {
      if (spyPause.current) return
      const rendered = JOB_DIALOG_SECTIONS.map((section) => section.id).filter((id) => sectionRefs.current[id])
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
  function sectionClass(id: JobDialogSectionId) {
    return cn(
      APP_FORM_SECTION_CARD_CLASS,
      "transition-[border-color,box-shadow]",
      activeSection === id && "border-blue-500/70 ring-2 ring-blue-500/30 dark:border-blue-400/60 dark:ring-blue-400/25",
    )
  }
  const errorSectionSet = new Set(errors.map((error) => error.section))

  function update<K extends keyof JobFormValues>(
    field: K,
    value: JobFormValues[K]
  ) {
    onValuesChange({ ...values, [field]: value })
  }

  function updateDetail(id: string, patch: Partial<JobDetailFormValues>) {
    update(
      "jobDetails",
      values.jobDetails.map((detail) =>
        detail.id === id ? { ...detail, ...patch } : detail
      )
    )
  }

  function updateDetailFromRow(
    index: number,
    patch: Partial<JobDetailFormValues>
  ) {
    update(
      "jobDetails",
      values.jobDetails.map((detail, detailIndex) =>
        detailIndex >= index ? { ...detail, ...patch } : detail
      )
    )
  }

  function addDetail() {
    const previousDetail = values.jobDetails[values.jobDetails.length - 1]
    update("jobDetails", [...values.jobDetails, newDetailRow(previousDetail)])
  }

  function openAiAssistDialog() {
    setAiAssistOpen(true)
  }

  function handleAiAssistFileChange(file: File | null) {
    selectAiAssistFile(file)

    if (file) {
      void analyzeAiAssistFile(file)
    }
  }

  async function analyzeAiAssistFile(fileToAnalyze = aiAssistFile) {
    if (!fileToAnalyze || aiAssistWorking) {
      return
    }

    setAiAssistWorking(true)
    setAiAssistError("")
    try {
      const rows = await onAiAssistFileAnalyze(fileToAnalyze)
      completeAiAssistAnalyze(rows)
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to analyze this file right now."
      resetAiAssistRowsForAnalyze()
      setAiAssistError(message)
    } finally {
      setAiAssistWorking(false)
    }
  }

  function getAiAssistCellValue(
    row: JobAiAssistRow,
    column: AiAssistFocusColumn
  ) {
    if (column === "deliveryDate") {
      return formatAiAssistDateForInput(row.deliveryDate)
    }

    return row[column]
  }

  function fillAiAssistColumnDown(cell = focusedAiAssistCell) {
    if (!cell || cell.rowIndex >= aiAssistRows.length - 1) {
      return
    }

    const sourceRow = aiAssistRows[cell.rowIndex]
    if (!sourceRow) {
      return
    }

    const value = getAiAssistCellValue(sourceRow, cell.column)
    fillAiAssistColumnDownInStore(cell, value)
    focusAiAssistField(cell.rowIndex, cell.column)
  }

  function buildAiAssistDetail(
    row: JobAiAssistRow,
    matches: AiAssistMasterDataMatches,
    previousDetail: JobDetailFormValues | undefined
  ): JobDetailFormValues {
    return {
      ...newDetailRow(previousDetail),
      pono: row.poNumber.trim(),
      styleId: matches.styleOption?.value ?? "",
      styleLabel: matches.styleOption?.label ?? "",
      sizeId: matches.sizeOption?.value ?? "",
      sizeLabel: matches.sizeOption?.label ?? "",
      colorId: matches.colorOption?.value ?? "",
      colorLabel: matches.colorOption?.label ?? "",
      quantity: String(row.quantity || 0),
      fob: row.fob == null ? "0" : String(row.fob),
      deliveryDate: formatAiAssistDateForInput(row.deliveryDate),
      cuttingLimitPercentage: previousDetail?.cuttingLimitPercentage ?? "0",
    }
  }

  function appendAiAssistRowToDetails(
    row: JobAiAssistRow,
    index: number,
    matches: AiAssistMasterDataMatches
  ) {
    const previousDetail = values.jobDetails[values.jobDetails.length - 1]
    update("jobDetails", [
      ...values.jobDetails,
      buildAiAssistDetail(row, matches, previousDetail),
    ])
    markAiAssistRowAdded(row, index)
  }

  /**
   * Adds every row not added yet, in order. One row at a time: resolving a row can create its
   * style / color / size, so two rows of the same style must not race. The new lines go in with
   * one update (update() replaces the whole form values). A failed row stops the run: the rows
   * before it are kept and marked added, the error names the failed row.
   */
  async function addAllAiAssistRowsToDetails() {
    if (addingAiAssistRowIndex !== null) {
      return
    }

    const { rows, addedRowKeys } = useJobAiAssistStore.getState()
    const pending = rows
      .map((row, index) => ({ row, index }))
      .filter(({ row, index }) => !addedRowKeys.includes(getAiAssistRowKey(row, index)))
    if (!pending.length) {
      return
    }

    setAddingAiAssistAll(true)
    setAiAssistError("")
    const buyerId = values.buyerId.trim() || undefined
    const details = [...values.jobDetails]
    const added: typeof pending = []

    try {
      for (const item of pending) {
        setAddingAiAssistRowIndex(item.index)
        const matches = await onAiAssistRowResolve({ row: item.row, buyerId })
        details.push(buildAiAssistDetail(item.row, matches, details[details.length - 1]))
        added.push(item)
      }
    } catch (caughtError) {
      const failedIndex = pending[added.length]?.index ?? 0
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to add this AI Assist row to PO Details."
      setAiAssistError(`Row ${failedIndex + 1}: ${message}`)
    } finally {
      if (added.length) {
        update("jobDetails", details)
        added.forEach(({ row, index }) => markAiAssistRowAdded(row, index))
      }
      setAddingAiAssistRowIndex(null)
      setAddingAiAssistAll(false)
    }
  }

  async function addAiAssistRowToDetails(row: JobAiAssistRow, index: number) {
    if (addingAiAssistRowIndex !== null) {
      return
    }

    setAddingAiAssistRowIndex(index)
    setAiAssistError("")

    try {
      const matches = await onAiAssistRowResolve({
        row,
        buyerId: values.buyerId.trim() || undefined,
      })
      appendAiAssistRowToDetails(row, index, matches)
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to add this AI Assist row to PO Details."
      setAiAssistError(message)
    } finally {
      setAddingAiAssistRowIndex(null)
    }
  }

  function removeDetail(id: string) {
    update(
      "jobDetails",
      values.jobDetails.filter((detail) => detail.id !== id)
    )
  }

  /** A copy of the row (a new line: no saved id), right below it. */
  function duplicateDetail(id: string) {
    const index = values.jobDetails.findIndex((detail) => detail.id === id)
    if (index < 0) return
    const nextDetails = [...values.jobDetails]
    nextDetails.splice(index + 1, 0, {
      ...values.jobDetails[index],
      id: crypto.randomUUID(),
    })
    update("jobDetails", nextDetails)
  }

  /** Fill down (the cell's menu): the row's value of `column` onto the rows below that match it by the mode's keys. */
  function fillDownDetail(index: number, column: JobFillDownColumn, modeId: string) {
    const result = fillDownJobDetails(values.jobDetails, index, column, modeId)
    if (result.filledIds.length === 0) return
    update("jobDetails", result.details)
    const styleId = values.jobDetails[index]?.styleId
    // A style filled down takes its agreed price, as a style picked by hand does.
    if (column === "style" && styleId) onDetailStylesPicked(result.filledIds, styleId)
    toast.success(
      `${jobFillDownModeLabel(modeId)}: ${result.filledIds.length} ${result.filledIds.length === 1 ? "row" : "rows"} filled from row ${index + 1}.`
    )
  }

  // Selection: only ids still in the grid count (a removed row drops out by itself).
  const detailIdSet = new Set(values.jobDetails.map((detail) => detail.id))
  const selectedIds = selectedDetailIds.filter((id) => detailIdSet.has(id))
  const selectedIdSet = new Set(selectedIds)
  const allDetailsSelected =
    values.jobDetails.length > 0 &&
    selectedIds.length === values.jobDetails.length

  function toggleDetailSelected(id: string, checked: boolean) {
    setSelectedDetailIds((current) =>
      checked
        ? [...current.filter((value) => value !== id), id]
        : current.filter((value) => value !== id)
    )
  }

  function toggleAllDetailsSelected(checked: boolean) {
    setSelectedDetailIds(
      checked ? values.jobDetails.map((detail) => detail.id) : []
    )
  }

  function duplicateSelectedDetails() {
    const nextDetails: JobDetailFormValues[] = []
    for (const detail of values.jobDetails) {
      nextDetails.push(detail)
      if (selectedIdSet.has(detail.id)) {
        nextDetails.push({ ...detail, id: crypto.randomUUID() })
      }
    }
    update("jobDetails", nextDetails)
  }

  function removeSelectedDetails() {
    update(
      "jobDetails",
      values.jobDetails.filter((detail) => !selectedIdSet.has(detail.id))
    )
    setSelectedDetailIds([])
  }

  function openBulkEdit(field: "pono" | "deliveryDate") {
    const first = values.jobDetails.find((detail) =>
      selectedIdSet.has(detail.id)
    )
    setBulkValue(first?.[field] ?? "")
    setBulkEdit(field)
  }

  function applyBulkEdit() {
    if (!bulkEdit) return
    const value = bulkEdit === "pono" ? bulkValue.trim() : bulkValue
    if (bulkEdit === "pono" && !value) return
    update(
      "jobDetails",
      values.jobDetails.map((detail) =>
        selectedIdSet.has(detail.id) ? { ...detail, [bulkEdit]: value } : detail
      )
    )
    setBulkEdit(null)
  }

  function openStyleSizes() {
    if (!values.buyerId.trim()) {
      toast.error("Select the job's buyer first: the styles are that buyer's.")
      return
    }
    setStyleSizesKey((current) => current + 1)
    setStyleSizesOpen(true)
  }

  /** A row per size; a size already in the grid for that PO, style and color is left out (a job line is unique). */
  function addStyleSizes(selection: JobStyleSizesSelection) {
    const lineKey = (pono: string, styleId: string, colorId: string, sizeId: string) =>
      [pono.trim().toLowerCase(), styleId, colorId, sizeId].join("|")
    const existing = new Set(
      values.jobDetails.map((detail) =>
        lineKey(detail.pono, detail.styleId, detail.colorId, detail.sizeId)
      )
    )
    const previousDetail = values.jobDetails[values.jobDetails.length - 1]
    const colorId = selection.color?.value ?? ""
    const added: JobDetailFormValues[] = []
    let skipped = 0
    for (const line of selection.sizes) {
      const key = lineKey(selection.pono, selection.style.value, colorId, line.size.value)
      if (existing.has(key)) {
        skipped += 1
        continue
      }
      existing.add(key)
      added.push({
        ...newDetailRow(previousDetail),
        pono: selection.pono,
        deliveryDate: selection.deliveryDate,
        styleId: selection.style.value,
        styleLabel: selection.style.label,
        colorId,
        colorLabel: selection.color?.label ?? "",
        sizeId: line.size.value,
        sizeLabel: line.size.label,
        quantity: line.quantity,
      })
    }
    if (added.length > 0) {
      update("jobDetails", [...values.jobDetails, ...added])
      onDetailStylesPicked(added.map((detail) => detail.id), selection.style.value)
    }
    setStyleSizesOpen(false)
    if (skipped > 0) {
      toast.warning(
        `${skipped} size${skipped === 1 ? " is" : "s are"} already in PO Details for this PO, style and color, so ${skipped === 1 ? "it was" : "they were"} left out.`
      )
    }
  }

  function reorderDetail(sourceId: string, targetId: string) {
    if (!sourceId || sourceId === targetId) {
      return
    }

    const sourceIndex = values.jobDetails.findIndex(
      (detail) => detail.id === sourceId
    )
    const targetIndex = values.jobDetails.findIndex(
      (detail) => detail.id === targetId
    )

    if (sourceIndex < 0 || targetIndex < 0) {
      return
    }

    const nextDetails = [...values.jobDetails]
    const [movedDetail] = nextDetails.splice(sourceIndex, 1)
    nextDetails.splice(targetIndex, 0, movedDetail)
    update("jobDetails", nextDetails)
  }

  function handleDetailDragStart(
    event: DragEvent<HTMLElement>,
    detailId: string
  ) {
    event.dataTransfer.effectAllowed = "move"
    event.dataTransfer.setData("text/plain", detailId)
    setDraggingDetailId(detailId)
  }

  function handleDetailDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    event.dataTransfer.dropEffect = "move"
  }

  function handleDetailDrop(event: DragEvent<HTMLElement>, targetId: string) {
    event.preventDefault()
    reorderDetail(
      event.dataTransfer.getData("text/plain") || draggingDetailId,
      targetId
    )
    setDraggingDetailId("")
  }

  function getAiAssistFocusAttribute(column: AiAssistFocusColumn) {
    const attributes: Record<AiAssistFocusColumn, string> = {
      poNumber: "data-ai-assist-po-number",
      styleNo: "data-ai-assist-style-no",
      styleName: "data-ai-assist-style-name",
      color: "data-ai-assist-color",
      size: "data-ai-assist-size",
      quantity: "data-ai-assist-quantity",
      fob: "data-ai-assist-fob",
      deliveryDate: "data-ai-assist-delivery-date",
    }

    return attributes[column]
  }

  function focusAiAssistField(rowIndex: number, column: AiAssistFocusColumn) {
    const row = aiAssistRows[rowIndex]

    if (!row) {
      return
    }

    window.requestAnimationFrame(() => {
      const attribute = getAiAssistFocusAttribute(column)
      const input = Array.from(
        document.querySelectorAll<HTMLElement>(
          `[${attribute}="${rowIndex}"]`
        )
      ).find((field) => field.offsetParent !== null)
      input?.focus()
      if (input instanceof HTMLInputElement) input.select()
    })
  }

  function handleAiAssistFieldKeyDown(
    event: React.KeyboardEvent<HTMLElement>,
    currentIndex: number,
    column: AiAssistFocusColumn
  ) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d") {
      event.preventDefault()
      fillAiAssistColumnDown({ rowIndex: currentIndex, column })
      return
    }

    if (event.key !== "Enter") {
      return
    }

    event.preventDefault()
    focusAiAssistField(
      event.ctrlKey ? currentIndex - 1 : currentIndex + 1,
      column
    )
  }

  function scrollToSection(sectionId: JobDialogSectionId) {
    setActiveSection(sectionId)
    // the spy waits while the smooth scroll passes the sections in between
    if (spyPause.current) clearTimeout(spyPause.current)
    spyPause.current = setTimeout(() => {
      spyPause.current = null
    }, 1000)
    sectionRefs.current[sectionId]?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const totalFobSummary = formatSummaryValue(
    sumJobDetails(values.jobDetails, "fob")
  )
  const totalCmSummary = formatSummaryValue(sumJobCmPerDzn(values.jobDetails))
  const totalQuantitySummary = formatSummaryValue(
    sumJobQuantities(values.jobDetails)
  )
  // R32: view mode is read only.
  const viewing = mode === "view"
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-xl border-slate-200/70 bg-slate-50 p-0 shadow-2xl sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg 2xl:w-[min(1600px,calc(100vw-2rem))] 2xl:max-w-[min(1600px,calc(100vw-2rem))] dark:border-white/10 dark:bg-[#080a14]">
        <form
          className="grid h-full max-h-[95dvh] min-h-0 w-full max-w-full min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-h-[calc(100vh-2rem)] sm:min-h-[78vh]"
          onSubmit={(event) => {
            event.preventDefault()
            if (!viewing) onSubmit()
          }}
        >
          {/* Header bar: stays put while the body scrolls (R16). */}
          <div className="border-b border-slate-200/70 bg-white/80 py-1 pr-10 pl-6 dark:border-white/10 dark:bg-[#0a0d19]/95">
            <DialogHeader className="gap-0.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <DialogTitle className="min-w-0">{mode === "create" ? "Create job entry" : mode === "edit" ? "Edit job entry" : `Job ${values.jobNo}`.trim()}</DialogTitle>
                {titleEnd}
              </div>
              <DialogDescription>
                {viewing ? APP_RECORD_VIEW_DESCRIPTION : "অর্ডারের মূল তথ্য আর PO-র লাইনগুলো এখানে লিখুন। PO নম্বর সার্ভার নিজেই মিলিয়ে নেয়।"}
              </DialogDescription>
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

          <div className="flex min-h-0 w-full max-w-full min-w-0 overflow-hidden">
            <aside className="hidden w-[230px] shrink-0 border-r border-slate-200/70 bg-white/55 p-3 lg:block dark:border-white/10 dark:bg-[#0a0d19]/90">
              <nav className="space-y-2">
                {sections.map((section) => (
                  <RailItem
                    key={section.id}
                    section={section}
                    active={activeSection === section.id}
                    count={
                      section.id === "details"
                        ? values.jobDetails.length
                        : undefined
                    }
                    hasError={errorSectionSet.has(section.id)}
                    onClick={() => scrollToSection(section.id)}
                  />
                ))}
              </nav>
            </aside>

            {/* R32: view mode disables every control in the body (the section list beside it still scrolls). */}
            <fieldset disabled={viewing} className="contents">
            <div className="min-h-0 w-full max-w-full min-w-0 overflow-hidden">
              <ScrollArea
                className="h-full min-h-0 w-full max-w-full min-w-0 overflow-hidden"
                viewportRef={trackSections}
                viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
              >
                <div className="w-full max-w-full min-w-0 space-y-2.5 overflow-x-hidden p-2 sm:p-3">
                  {loading ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      {Array.from({ length: 12 }).map((_, index) => (
                        <Skeleton key={index} className="h-10 rounded-xl" />
                      ))}
                    </div>
                  ) : (
                    <>
                      <Card
                        ref={(element) => {
                          sectionRefs.current["basic-info"] = element
                        }}
                        id="basic-info"
                        className={sectionClass("basic-info")}
                      >
                        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                          <CardTitle className="text-sm">Basic Info</CardTitle>
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <AppBulkUploadMenu
                              recordsLabel="PO details"
                              downloadLabel="Download PO details template"
                              actions={
                                mode !== "create" && onExport
                                  ? [
                                      {
                                        key: "export",
                                        label: "Export",
                                        busyLabel: "Exporting...",
                                        icon: <Download className="size-3.5" />,
                                        busy: exporting,
                                        title: "This job's lines as saved, as an Excel file",
                                        onSelect: onExport,
                                      },
                                    ]
                                  : []
                              }
                              downloading={poTemplateDownloading}
                              uploading={poUploadChecking}
                              onDownload={onPoTemplateDownload}
                              onUpload={onPoUploadPick}
                              compact
                              triggerClassName={JOB_HEADER_BUTTON_COLOR_CLASS}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={JOB_HEADER_BUTTON_CLASS}
                              onClick={() => setPoSummaryOpen(true)}
                            >
                              <Search className="size-3" />
                              PO Summary
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={JOB_HEADER_BUTTON_CLASS}
                              onClick={openAiAssistDialog}
                            >
                              <Sparkles className="size-3" />
                              Upload By AI Assist
                            </Button>
                          </div>
                        </CardHeader>
                        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:px-4 md:grid-cols-2 xl:grid-cols-3">
                          <div className={JOB_BASIC_FIELD_CLASS}>
                            <FieldLabel>Job No</FieldLabel>
                            <Input
                              className={JOB_DIALOG_INPUT_CLASS}
                              value={values.jobNo}
                              onChange={(event) =>
                                update("jobNo", event.target.value)
                              }
                              maxLength={50}
                              placeholder={
                                mode === "create"
                                  ? jobNo || "Auto generated"
                                  : "Clear to keep current number"
                              }
                            />
                            {suggestedJobNo ? (
                              <div className="flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                                <span>
                                  Use next available job number {suggestedJobNo}
                                  , or enter another job number.
                                </span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-7 w-full rounded-md px-2 text-xs sm:w-auto"
                                  onClick={() =>
                                    onUseSuggestedJobNo?.(suggestedJobNo)
                                  }
                                >
                                  Use {suggestedJobNo}
                                </Button>
                              </div>
                            ) : null}
                          </div>
                          <div className={JOB_BASIC_FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel required>Company</FieldLabel>
                              <AppListPageLink href="/app-config/core/company" label="company" className="size-3.5 [&>svg]:size-3" />
                            </div>
                            <AppCombobox
                              open={companyOpen}
                              onOpenChange={setCompanyOpen}
                              value={selectedCompany}
                              onValueChange={(option) => {
                                onCompanyOptionChange(option)
                                update("companyId", option?.value ?? "")
                                setCompanyOpen(false)
                              }}
                              loadItems={loadCompanyOptions}
                              initialLimit={10}
                              searchLimit={10}
                              placeholder="Search company"
                              showClear={Boolean(values.companyId)}
                              inputClassName={JOB_DIALOG_INPUT_CLASS}
                            />
                          </div>
                          <div className={JOB_BASIC_FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel required>Buyer</FieldLabel>
                              <AppListPageLink href="/merchandising/masters/buyers" label="buyer" className="size-3.5 [&>svg]:size-3" />
                            </div>
                            <AppCombobox
                              open={buyerOpen}
                              onOpenChange={setBuyerOpen}
                              value={selectedBuyer}
                              onValueChange={(option) => {
                                onBuyerOptionChange(option)
                                // Another buyer's quotation does not belong to the job: it is cleared.
                                const buyerId = option?.value ?? ""
                                onValuesChange(
                                  buyerId === values.buyerId
                                    ? { ...values, buyerId }
                                    : { ...values, buyerId, priceQuotationId: "", priceQuotationLabel: "" }
                                )
                                setBuyerOpen(false)
                              }}
                              loadItems={loadBuyerOptions}
                              initialLimit={10}
                              searchLimit={10}
                              placeholder="Search buyer"
                              disabled={buyerLocked}
                              showClear={Boolean(values.buyerId) && !buyerLocked}
                              inputClassName={JOB_DIALOG_INPUT_CLASS}
                            />
                            {buyerLocked ? (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">অর্ডার কনফার্ম হয়েছে: বায়ার আর বদলানো যাবে না।</p>
                            ) : null}
                          </div>
                          <div className={JOB_BASIC_FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel>Price Quotation</FieldLabel>
                              <AppListPageLink href="/merchandising/production/orders/quotations" label="price quotation" className="size-3.5 [&>svg]:size-3" />
                            </div>
                            <AppCombobox
                              key={values.buyerId || "no-buyer"}
                              value={values.priceQuotationId ? { value: values.priceQuotationId, label: values.priceQuotationLabel || values.priceQuotationId } : null}
                              onValueChange={(option) =>
                                onValuesChange({ ...values, priceQuotationId: option?.value ?? "", priceQuotationLabel: option?.label ?? "" })
                              }
                              loadItems={loadPriceQuotationOptions}
                              initialLimit={10}
                              searchLimit={10}
                              placeholder={values.buyerId ? "Accepted quotation" : "Select the buyer first"}
                              showClear={Boolean(values.priceQuotationId)}
                              inputClassName={JOB_DIALOG_INPUT_CLASS}
                            />
                          </div>
                          <div className={JOB_BASIC_FIELD_CLASS}>
                            <FieldLabel>Order Type</FieldLabel>
                            <AppSelect
                              value={values.ordertype || "none"}
                              onValueChange={(value) =>
                                update(
                                  "ordertype",
                                  value === "none" ? "" : value
                                )
                              }
                              options={ORDER_TYPE_OPTIONS}
                              triggerClassName={JOB_DIALOG_INPUT_CLASS}
                            />
                          </div>
                          <div className={JOB_BASIC_FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel>Merchandiser</FieldLabel>
                              <AppListPageLink href="/hr-payroll/employee" label="employee" className="size-3.5 [&>svg]:size-3" />
                            </div>
                            <AppCombobox
                              open={employeeOpen}
                              onOpenChange={setEmployeeOpen}
                              value={selectedMerchandiser}
                              onValueChange={(option) => {
                                onMerchandiserOptionChange(option)
                                update("merchandiserId", option?.value ?? "")
                                setEmployeeOpen(false)
                              }}
                              loadItems={loadEmployeeOptions}
                              initialLimit={10}
                              searchLimit={10}
                              placeholder="Search employee"
                              showClear={Boolean(values.merchandiserId)}
                              inputClassName={JOB_DIALOG_INPUT_CLASS}
                            />
                          </div>
                          <div className={JOB_BASIC_FIELD_CLASS}>
                            <FieldLabel>PO Receive Date</FieldLabel>
                            <AppDatePicker
                              className={JOB_DIALOG_INPUT_CLASS}
                              value={values.poReceiveDate}
                              onValueChange={(value) =>
                                update("poReceiveDate", value)
                              }
                            />
                          </div>
                          <div className={JOB_BASIC_FIELD_CLASS}>
                            <FieldLabel>Total PO Qty</FieldLabel>
                            <Input
                              value={values.totalPoQty}
                              readOnly
                              className={cn(JOB_DIALOG_INPUT_CLASS, "bg-slate-100 dark:bg-white/[0.04]")}
                            />
                          </div>
                        </CardContent>
                      </Card>

                      <Card
                        ref={(element) => {
                          sectionRefs.current.details = element
                        }}
                        id="details"
                        className={sectionClass("details")}
                      >
                        <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                          <CardTitle className="text-sm">PO Details</CardTitle>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={JOB_HEADER_BUTTON_CLASS}
                              onClick={openStyleSizes}
                            >
                              <Layers className="size-3" />
                              Add by style
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={JOB_HEADER_BUTTON_CLASS}
                              onClick={addDetail}
                            >
                              <Plus className="size-3" />
                              Add row
                            </Button>
                          </div>
                        </CardHeader>
                        <CardContent className="max-w-full min-w-0 space-y-3 p-3">
                          {selectedIds.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-2 rounded-md border border-blue-500/30 bg-blue-500/5 px-3 py-1.5 text-xs">
                              <span className="font-medium text-blue-700 dark:text-blue-300">
                                {selectedIds.length} row{selectedIds.length === 1 ? "" : "s"} selected
                              </span>
                              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className={JOB_HEADER_BUTTON_CLASS}
                                  onClick={() => openBulkEdit("pono")}
                                >
                                  <Hash className="size-3" />
                                  Change PO number
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className={JOB_HEADER_BUTTON_CLASS}
                                  onClick={() => openBulkEdit("deliveryDate")}
                                >
                                  <CalendarDays className="size-3" />
                                  Change delivery date
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className={JOB_HEADER_BUTTON_CLASS}
                                  onClick={duplicateSelectedDetails}
                                >
                                  <Copy className="size-3" />
                                  Duplicate
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-red-500/50 text-red-600 dark:text-red-300")}
                                  onClick={removeSelectedDetails}
                                >
                                  <Trash2 className="size-3" />
                                  Remove
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className={APP_FORM_SECTION_BUTTON_CLASS}
                                  onClick={() => setSelectedDetailIds([])}
                                >
                                  <X className="size-3" />
                                  Clear
                                </Button>
                              </div>
                            </div>
                          ) : null}
                          {values.jobDetails.length === 0 ? (
                            <div className="rounded-md border border-dashed border-slate-200/70 px-3 py-8 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                              No PO detail rows added yet.
                            </div>
                          ) : (
                            <>
                              <div className="space-y-3 lg:hidden">
                                {values.jobDetails.map((detail, index) => (
                                  <div
                                    key={detail.id}
                                    onDragOver={handleDetailDragOver}
                                    onDrop={(event) =>
                                      handleDetailDrop(event, detail.id)
                                    }
                                    className={cn(
                                      "rounded-md border border-slate-200/70 bg-white/60 p-3 transition-opacity dark:border-white/10 dark:bg-slate-950/40",
                                      draggingDetailId === detail.id
                                        ? "opacity-60"
                                        : ""
                                    )}
                                  >
                                    <div className="mb-3 flex items-center justify-between gap-3">
                                      <div className="flex items-center gap-2">
                                        <Checkbox
                                          aria-label={`Select row ${index + 1}`}
                                          checked={selectedIdSet.has(detail.id)}
                                          onCheckedChange={(checked) =>
                                            toggleDetailSelected(
                                              detail.id,
                                              checked === true
                                            )
                                          }
                                        />
                                        <button
                                          type="button"
                                          draggable
                                          onDragStart={(event) =>
                                            handleDetailDragStart(
                                              event,
                                              detail.id
                                            )
                                          }
                                          onDragEnd={() =>
                                            setDraggingDetailId("")
                                          }
                                          className="flex size-7 cursor-grab items-center justify-center rounded-md text-slate-400 hover:bg-slate-900/5 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-white/[0.04] dark:hover:text-slate-200"
                                          aria-label={`Drag row ${index + 1}`}
                                        >
                                          <GripVertical className="size-4" />
                                        </button>
                                        <Badge
                                          variant="secondary"
                                          className="rounded-md"
                                        >
                                          Row {index + 1}
                                        </Badge>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon"
                                          className="size-7 rounded-md text-blue-600 hover:text-blue-700 dark:text-blue-300"
                                          onClick={() =>
                                            duplicateDetail(detail.id)
                                          }
                                          aria-label={`Duplicate row ${index + 1}`}
                                          title="Duplicate row"
                                        >
                                          <Copy className="size-3.5" />
                                        </Button>
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon"
                                          className="size-7 rounded-md text-red-500 hover:text-red-600"
                                          onClick={() => removeDetail(detail.id)}
                                          aria-label={`Remove row ${index + 1}`}
                                        >
                                          <Trash2 className="size-3.5" />
                                        </Button>
                                      </div>
                                    </div>
                                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                                      <div className={cn(JOB_DIALOG_FIELD_CLASS, "group/cell relative")}>
                                        <FieldLabel required>
                                          PO Number
                                        </FieldLabel>
                                        <Input
                                          className={JOB_DIALOG_INPUT_CLASS}
                                          value={detail.pono}
                                          onChange={(event) =>
                                            updateDetail(detail.id, {
                                              pono: event.target.value,
                                            })
                                          }
                                          placeholder="Input PO number"
                                          {...appGridCell(JOB_DETAILS_GRID, index, 0)}
                                        />
                                        <JobFillDownMenu
                                          details={values.jobDetails}
                                          index={index}
                                          column="pono"
                                          columnLabel="PO Number"
                                          onFill={(mode) => fillDownDetail(index, "pono", mode)}
                                          className="-right-1.5 -bottom-1.5"
                                        />
                                      </div>
                                      <div className={cn(JOB_DIALOG_FIELD_CLASS, "group/cell relative")}>
                                        <div className="flex items-center gap-1">
                                          <FieldLabel required>Style</FieldLabel>
                                          <AppListPageLink href="/merchandising/masters/styles" label="style" className="size-3.5 [&>svg]:size-3" />
                                        </div>
                                        <AppCombobox
                                          open={
                                            openRowControl ===
                                            `${detail.id}:style`
                                          }
                                          onOpenChange={(open) =>
                                            setOpenRowControl(
                                              open ? `${detail.id}:style` : ""
                                            )
                                          }
                                          value={
                                            detail.styleId
                                              ? {
                                                  value: detail.styleId,
                                                  label:
                                                    detail.styleLabel ||
                                                    detail.styleId,
                                                }
                                              : null
                                          }
                                          onValueChange={(option) => {
                                            updateDetail(detail.id, {
                                              styleId: option?.value ?? "",
                                              styleLabel: option?.label ?? "",
                                            })
                                            if (option?.value && option.value !== detail.styleId) onDetailStylesPicked([detail.id], option.value)
                                            setOpenRowControl("")
                                          }}
                                          loadItems={loadStyleOptions}
                                          inputProps={appGridCell(JOB_DETAILS_GRID, index, 1)}
                                          placeholder="Search style"
                                          showClear={Boolean(detail.styleId)}
                                          inputClassName={
                                            JOB_DIALOG_INPUT_CLASS
                                          }
                                        />
                                        <JobFillDownMenu
                                          details={values.jobDetails}
                                          index={index}
                                          column="style"
                                          columnLabel="Style"
                                          onFill={(mode) => fillDownDetail(index, "style", mode)}
                                          className="-right-1.5 -bottom-1.5"
                                        />
                                      </div>
                                      <div className={cn(JOB_DIALOG_FIELD_CLASS, "group/cell relative")}>
                                        <div className="flex items-center gap-1">
                                          <FieldLabel required>Size</FieldLabel>
                                          <AppListPageLink href="/merchandising/masters/sizes" label="size" className="size-3.5 [&>svg]:size-3" />
                                        </div>
                                        <AppCombobox
                                          open={
                                            openRowControl ===
                                            `${detail.id}:size`
                                          }
                                          onOpenChange={(open) =>
                                            setOpenRowControl(
                                              open ? `${detail.id}:size` : ""
                                            )
                                          }
                                          value={
                                            detail.sizeId
                                              ? {
                                                  value: detail.sizeId,
                                                  label: detail.sizeLabel,
                                                }
                                              : null
                                          }
                                          onValueChange={(option) => {
                                            updateDetail(detail.id, {
                                              sizeId: option?.value ?? "",
                                              sizeLabel: option?.label ?? "",
                                            })
                                            setOpenRowControl("")
                                          }}
                                          loadItems={loadSizeOptions}
                                          inputProps={appGridCell(JOB_DETAILS_GRID, index, 2)}
                                          placeholder="Search size"
                                          showClear={Boolean(detail.sizeId)}
                                          inputClassName={
                                            JOB_DIALOG_INPUT_CLASS
                                          }
                                        />
                                        <JobFillDownMenu
                                          details={values.jobDetails}
                                          index={index}
                                          column="size"
                                          columnLabel="Size"
                                          onFill={(mode) => fillDownDetail(index, "size", mode)}
                                          className="-right-1.5 -bottom-1.5"
                                        />
                                      </div>
                                      <div className={cn(JOB_DIALOG_FIELD_CLASS, "group/cell relative")}>
                                        <div className="flex items-center gap-1">
                                          <FieldLabel required>Color</FieldLabel>
                                          <AppListPageLink href="/merchandising/masters/colors" label="color" className="size-3.5 [&>svg]:size-3" />
                                        </div>
                                        <AppCombobox
                                          open={
                                            openRowControl ===
                                            `${detail.id}:color`
                                          }
                                          onOpenChange={(open) =>
                                            setOpenRowControl(
                                              open ? `${detail.id}:color` : ""
                                            )
                                          }
                                          value={
                                            detail.colorId
                                              ? {
                                                  value: detail.colorId,
                                                  label: detail.colorLabel,
                                                }
                                              : null
                                          }
                                          onValueChange={(option) => {
                                            updateDetail(detail.id, {
                                              colorId: option?.value ?? "",
                                              colorLabel: option?.label ?? "",
                                            })
                                            setOpenRowControl("")
                                          }}
                                          loadItems={loadColorOptions}
                                          inputProps={appGridCell(JOB_DETAILS_GRID, index, 3)}
                                          placeholder="Search color"
                                          showClear={Boolean(detail.colorId)}
                                          inputClassName={
                                            JOB_DIALOG_INPUT_CLASS
                                          }
                                        />
                                        <JobFillDownMenu
                                          details={values.jobDetails}
                                          index={index}
                                          column="color"
                                          columnLabel="Color"
                                          onFill={(mode) => fillDownDetail(index, "color", mode)}
                                          className="-right-1.5 -bottom-1.5"
                                        />
                                      </div>
                                      <div className={cn(JOB_DIALOG_FIELD_CLASS, "group/cell relative")}>
                                        <div className="flex items-center gap-1">
                                          <FieldLabel>Season</FieldLabel>
                                          <AppListPageLink href="/merchandising/masters/seasons" label="season" className="size-3.5 [&>svg]:size-3" />
                                        </div>
                                        <AppCombobox
                                          open={
                                            openRowControl ===
                                            `${detail.id}:season`
                                          }
                                          onOpenChange={(open) =>
                                            setOpenRowControl(
                                              open ? `${detail.id}:season` : ""
                                            )
                                          }
                                          value={
                                            detail.seasonId
                                              ? {
                                                  value: detail.seasonId,
                                                  label: detail.seasonLabel,
                                                }
                                              : null
                                          }
                                          onValueChange={(option) => {
                                            updateDetail(detail.id, {
                                              seasonId: option?.value ?? "",
                                              seasonLabel: option?.label ?? "",
                                            })
                                            setOpenRowControl("")
                                          }}
                                          loadItems={loadSeasonOptions}
                                          inputProps={appGridCell(JOB_DETAILS_GRID, index, 4)}
                                          placeholder="Search season"
                                          showClear={Boolean(detail.seasonId)}
                                          inputClassName={
                                            JOB_DIALOG_INPUT_CLASS
                                          }
                                        />
                                        <JobFillDownMenu
                                          details={values.jobDetails}
                                          index={index}
                                          column="season"
                                          columnLabel="Season"
                                          onFill={(mode) => fillDownDetail(index, "season", mode)}
                                          className="-right-1.5 -bottom-1.5"
                                        />
                                      </div>
                                      <div className="group/cell relative min-w-0">
                                        <Input
                                          className={JOB_DIALOG_INPUT_CLASS}
                                          value={hideZeroValue(detail.quantity)}
                                          onChange={(event) =>
                                            updateDetail(detail.id, {
                                              quantity: event.target.value,
                                            })
                                          }
                                          {...appGridCell(JOB_DETAILS_GRID, index, 5)}
                                          inputMode="decimal"
                                          placeholder="Quantity"
                                        />
                                        <JobFillDownMenu
                                          details={values.jobDetails}
                                          index={index}
                                          column="quantity"
                                          columnLabel="Quantity"
                                          onFill={(mode) => fillDownDetail(index, "quantity", mode)}
                                          className="-right-1.5 -bottom-1.5"
                                        />
                                      </div>
                                      <div className="group/cell relative min-w-0">
                                        <Input
                                          className={JOB_DIALOG_INPUT_CLASS}
                                          value={hideZeroValue(detail.fob)}
                                          onChange={(event) =>
                                            updateDetailFromRow(index, {
                                              fob: event.target.value,
                                            })
                                          }
                                          {...appGridCell(JOB_DETAILS_GRID, index, 6)}
                                          inputMode="decimal"
                                          placeholder="FOB"
                                        />
                                        <JobFillDownMenu
                                          details={values.jobDetails}
                                          index={index}
                                          column="fob"
                                          columnLabel="FOB"
                                          onFill={(mode) => fillDownDetail(index, "fob", mode)}
                                          className="-right-1.5 -bottom-1.5"
                                        />
                                      </div>
                                      <div className="flex h-7 min-w-0 items-center justify-between gap-2 rounded-md border border-dashed border-slate-200 px-2 text-xs dark:border-white/10">
                                        <span className="text-xs text-slate-500 dark:text-slate-400">Total FOB</span>
                                        <span className="truncate tabular-nums">
                                          {hideZeroValue(calculateTotalFob(detail.quantity, detail.fob)) || "-"}
                                        </span>
                                      </div>
                                      <div className="group/cell relative min-w-0">
                                        <Input
                                          className={JOB_DIALOG_INPUT_CLASS}
                                          value={hideZeroValue(detail.cm)}
                                          onChange={(event) =>
                                            updateDetailFromRow(index, {
                                              cm: event.target.value,
                                            })
                                          }
                                          {...appGridCell(JOB_DETAILS_GRID, index, 7)}
                                          inputMode="decimal"
                                          placeholder="CM/Dzn"
                                        />
                                        <JobFillDownMenu
                                          details={values.jobDetails}
                                          index={index}
                                          column="cm"
                                          columnLabel="CM/Dzn"
                                          onFill={(mode) => fillDownDetail(index, "cm", mode)}
                                          className="-right-1.5 -bottom-1.5"
                                        />
                                      </div>
                                      <div className="group/cell relative min-w-0">
                                        <AppDatePicker
                                          className={JOB_DIALOG_INPUT_CLASS}
                                          value={detail.deliveryDate}
                                          onValueChange={(value) =>
                                            updateDetailFromRow(index, {
                                              deliveryDate: value,
                                            })
                                          }
                                          {...appGridCell(JOB_DETAILS_GRID, index, 8)}
                                        />
                                        <JobFillDownMenu
                                          details={values.jobDetails}
                                          index={index}
                                          column="deliveryDate"
                                          columnLabel="Delivery Date"
                                          onFill={(mode) => fillDownDetail(index, "deliveryDate", mode)}
                                          className="-right-1.5 -bottom-1.5"
                                        />
                                      </div>
                                      <div className="group/cell relative min-w-0">
                                        <Input
                                          className={JOB_DIALOG_INPUT_CLASS}
                                          value={hideZeroValue(
                                            detail.cuttingLimitPercentage
                                          )}
                                          onChange={(event) =>
                                            updateDetailFromRow(index, {
                                              cuttingLimitPercentage:
                                                event.target.value,
                                            })
                                          }
                                          {...appGridCell(JOB_DETAILS_GRID, index, 9)}
                                          inputMode="decimal"
                                          placeholder="Cutting Limit %"
                                        />
                                        <JobFillDownMenu
                                          details={values.jobDetails}
                                          index={index}
                                          column="cuttingLimitPercentage"
                                          columnLabel="Cutting Limit %"
                                          onFill={(mode) => fillDownDetail(index, "cuttingLimitPercentage", mode)}
                                          className="-right-1.5 -bottom-1.5"
                                        />
                                      </div>
                                      <div className="group/cell relative min-w-0 md:col-span-2 xl:col-span-4">
                                        <Textarea
                                          className="w-full min-w-0 rounded-md text-sm"
                                          value={detail.remarks}
                                          onChange={(event) =>
                                            updateDetail(detail.id, {
                                              remarks: event.target.value,
                                            })
                                          }
                                          {...appGridCell(JOB_DETAILS_GRID, index, 10)}
                                          placeholder="Remarks"
                                          rows={2}
                                        />
                                        <JobFillDownMenu
                                          details={values.jobDetails}
                                          index={index}
                                          column="remarks"
                                          columnLabel="Remarks"
                                          onFill={(mode) => fillDownDetail(index, "remarks", mode)}
                                          className="-right-1.5 -bottom-1.5"
                                        />
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>

                              <div className="hidden w-full max-w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-md border border-slate-200/70 pb-2 [scrollbar-gutter:stable] lg:block dark:border-white/10">
                                <AppGridTable gridId="job-details" columns={JOB_DETAIL_COLUMNS} className="border-collapse text-xs">
                                  <thead>
                                    <tr className="h-9 border-b hover:bg-transparent">
                                      <AppGridTh column="select" className="px-1.5 py-2 text-left">
                                        <Checkbox
                                          aria-label="Select every row"
                                          checked={
                                            allDetailsSelected
                                              ? true
                                              : selectedIds.length > 0
                                                ? "indeterminate"
                                                : false
                                          }
                                          onCheckedChange={(checked) =>
                                            toggleAllDetailsSelected(
                                              checked === true
                                            )
                                          }
                                        />
                                      </AppGridTh>
                                      <AppGridTh column="sl" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        #
                                      </AppGridTh>
                                      <AppGridTh column="po" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        PO Number
                                      </AppGridTh>
                                      <AppGridTh column="style" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        Style
                                      </AppGridTh>
                                      <AppGridTh column="size" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        Size
                                      </AppGridTh>
                                      <AppGridTh column="color" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        Color
                                      </AppGridTh>
                                      <AppGridTh column="season" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        <span className="inline-flex items-center gap-1">
                                          Season
                                          <AppListPageLink href="/merchandising/masters/seasons" label="season" className="size-3.5 [&>svg]:size-3" />
                                        </span>
                                      </AppGridTh>
                                      <AppGridTh column="qty" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        Qty
                                      </AppGridTh>
                                      <AppGridTh column="fob" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        FOB
                                      </AppGridTh>
                                      <AppGridTh column="totalFob" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        Total FOB
                                      </AppGridTh>
                                      <AppGridTh column="cm" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        CM/Dzn
                                      </AppGridTh>
                                      <AppGridTh column="delivery" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        Delivery
                                      </AppGridTh>
                                      <AppGridTh column="cutting" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        Cutting Limit %
                                      </AppGridTh>
                                      <AppGridTh column="remarks" className="px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground">
                                        Remarks
                                      </AppGridTh>
                                      <AppGridTh column="actions" className="px-1.5 py-2 text-right font-medium whitespace-nowrap text-foreground">
                                        Action
                                      </AppGridTh>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {values.jobDetails.map((detail, index) => (
                                      <tr
                                        key={detail.id}
                                        onDragOver={handleDetailDragOver}
                                        onDrop={(event) =>
                                          handleDetailDrop(event, detail.id)
                                        }
                                        className={cn(
                                          "border-b align-top transition-colors hover:bg-muted/50",
                                          draggingDetailId === detail.id
                                            ? "opacity-60"
                                            : ""
                                        )}
                                      >
                                        <td className="px-1.5 py-2 align-top">
                                          <div className="flex h-7 items-center">
                                            <Checkbox
                                              aria-label={`Select row ${index + 1}`}
                                              checked={selectedIdSet.has(
                                                detail.id
                                              )}
                                              onCheckedChange={(checked) =>
                                                toggleDetailSelected(
                                                  detail.id,
                                                  checked === true
                                                )
                                              }
                                            />
                                          </div>
                                        </td>
                                        <td className="px-1.5 py-2 align-top text-xs whitespace-nowrap">
                                          <div className="flex items-center gap-1.5">
                                            <button
                                              type="button"
                                              draggable
                                              onDragStart={(event) =>
                                                handleDetailDragStart(
                                                  event,
                                                  detail.id
                                                )
                                              }
                                              onDragEnd={() =>
                                                setDraggingDetailId("")
                                              }
                                              className="flex size-6 cursor-grab items-center justify-center rounded-md text-slate-400 hover:bg-slate-900/5 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-white/[0.04] dark:hover:text-slate-200"
                                              aria-label={`Drag row ${index + 1}`}
                                            >
                                              <GripVertical className="size-3.5" />
                                            </button>
                                            <span>{index + 1}</span>
                                          </div>
                                        </td>
                                        <td className="group/cell relative px-1.5 py-2 align-top">
                                          <Input
                                            value={detail.pono}
                                            onChange={(event) =>
                                              updateDetail(detail.id, {
                                                pono: event.target.value,
                                              })
                                            }
                                            placeholder="Input PO number"
                                            {...appGridCell(JOB_DETAILS_GRID, index, 0)}
                                            className={
                                              JOB_DIALOG_TABLE_INPUT_CLASS
                                            }
                                          />
                                          <JobFillDownMenu
                                            details={values.jobDetails}
                                            index={index}
                                            column="pono"
                                            columnLabel="PO Number"
                                            onFill={(mode) => fillDownDetail(index, "pono", mode)}
                                          />
                                        </td>
                                        <td className="group/cell relative px-1.5 py-2 align-top">
                                          <AppCombobox
                                            open={
                                              openRowControl ===
                                              `${detail.id}:style`
                                            }
                                            onOpenChange={(open) =>
                                              setOpenRowControl(
                                                open ? `${detail.id}:style` : ""
                                              )
                                            }
                                            value={
                                              detail.styleId
                                                ? {
                                                    value: detail.styleId,
                                                    label:
                                                      detail.styleLabel ||
                                                      detail.styleId,
                                                  }
                                                : null
                                            }
                                            onValueChange={(option) => {
                                              updateDetail(detail.id, {
                                                styleId: option?.value ?? "",
                                                styleLabel: option?.label ?? "",
                                              })
                                              if (option?.value && option.value !== detail.styleId) onDetailStylesPicked([detail.id], option.value)
                                              setOpenRowControl("")
                                            }}
                                            loadItems={loadStyleOptions}
                                            inputProps={appGridCell(JOB_DETAILS_GRID, index, 1)}
                                            placeholder="Search style"
                                            showClear={Boolean(detail.styleId)}
                                            inputClassName={
                                              JOB_DIALOG_TABLE_INPUT_CLASS
                                            }
                                          />
                                          <JobFillDownMenu
                                            details={values.jobDetails}
                                            index={index}
                                            column="style"
                                            columnLabel="Style"
                                            onFill={(mode) => fillDownDetail(index, "style", mode)}
                                          />
                                        </td>
                                        <td className="group/cell relative px-1.5 py-2 align-top">
                                          <AppCombobox
                                            open={
                                              openRowControl ===
                                              `${detail.id}:size`
                                            }
                                            onOpenChange={(open) =>
                                              setOpenRowControl(
                                                open ? `${detail.id}:size` : ""
                                              )
                                            }
                                            value={
                                              detail.sizeId
                                                ? {
                                                    value: detail.sizeId,
                                                    label: detail.sizeLabel,
                                                  }
                                                : null
                                            }
                                            onValueChange={(option) => {
                                              updateDetail(detail.id, {
                                                sizeId: option?.value ?? "",
                                                sizeLabel: option?.label ?? "",
                                              })
                                              setOpenRowControl("")
                                            }}
                                            loadItems={loadSizeOptions}
                                            inputProps={appGridCell(JOB_DETAILS_GRID, index, 2)}
                                            placeholder="Search size"
                                            showClear={Boolean(detail.sizeId)}
                                            inputClassName={
                                              JOB_DIALOG_TABLE_INPUT_CLASS
                                            }
                                          />
                                          <JobFillDownMenu
                                            details={values.jobDetails}
                                            index={index}
                                            column="size"
                                            columnLabel="Size"
                                            onFill={(mode) => fillDownDetail(index, "size", mode)}
                                          />
                                        </td>
                                        <td className="group/cell relative px-1.5 py-2 align-top">
                                          <AppCombobox
                                            open={
                                              openRowControl ===
                                              `${detail.id}:color`
                                            }
                                            onOpenChange={(open) =>
                                              setOpenRowControl(
                                                open ? `${detail.id}:color` : ""
                                              )
                                            }
                                            value={
                                              detail.colorId
                                                ? {
                                                    value: detail.colorId,
                                                    label: detail.colorLabel,
                                                  }
                                                : null
                                            }
                                            onValueChange={(option) => {
                                              updateDetail(detail.id, {
                                                colorId: option?.value ?? "",
                                                colorLabel: option?.label ?? "",
                                              })
                                              setOpenRowControl("")
                                            }}
                                            loadItems={loadColorOptions}
                                            inputProps={appGridCell(JOB_DETAILS_GRID, index, 3)}
                                            placeholder="Search color"
                                            showClear={Boolean(detail.colorId)}
                                            inputClassName={
                                              JOB_DIALOG_TABLE_INPUT_CLASS
                                            }
                                          />
                                          <JobFillDownMenu
                                            details={values.jobDetails}
                                            index={index}
                                            column="color"
                                            columnLabel="Color"
                                            onFill={(mode) => fillDownDetail(index, "color", mode)}
                                          />
                                        </td>
                                        <td className="group/cell relative px-1.5 py-2 align-top">
                                          <AppCombobox
                                            open={
                                              openRowControl ===
                                              `${detail.id}:season`
                                            }
                                            onOpenChange={(open) =>
                                              setOpenRowControl(
                                                open ? `${detail.id}:season` : ""
                                              )
                                            }
                                            value={
                                              detail.seasonId
                                                ? {
                                                    value: detail.seasonId,
                                                    label: detail.seasonLabel,
                                                  }
                                                : null
                                            }
                                            onValueChange={(option) => {
                                              updateDetail(detail.id, {
                                                seasonId: option?.value ?? "",
                                                seasonLabel: option?.label ?? "",
                                              })
                                              setOpenRowControl("")
                                            }}
                                            loadItems={loadSeasonOptions}
                                            inputProps={appGridCell(JOB_DETAILS_GRID, index, 4)}
                                            placeholder="Season"
                                            showClear={Boolean(detail.seasonId)}
                                            inputClassName={
                                              JOB_DIALOG_TABLE_INPUT_CLASS
                                            }
                                          />
                                          <JobFillDownMenu
                                            details={values.jobDetails}
                                            index={index}
                                            column="season"
                                            columnLabel="Season"
                                            onFill={(mode) => fillDownDetail(index, "season", mode)}
                                          />
                                        </td>
                                        <td className="group/cell relative w-16 min-w-16 px-1.5 py-2 align-top">
                                          <Input
                                            value={hideZeroValue(
                                              detail.quantity
                                            )}
                                            onChange={(event) =>
                                              updateDetail(detail.id, {
                                                quantity: event.target.value,
                                              })
                                            }
                                            {...appGridCell(JOB_DETAILS_GRID, index, 5)}
                                            inputMode="decimal"
                                            placeholder="Quantity"
                                            className={cn(
                                              JOB_DIALOG_TABLE_INPUT_CLASS,
                                              "min-w-16"
                                            )}
                                          />
                                          <JobFillDownMenu
                                            details={values.jobDetails}
                                            index={index}
                                            column="quantity"
                                            columnLabel="Quantity"
                                            onFill={(mode) => fillDownDetail(index, "quantity", mode)}
                                          />
                                        </td>
                                        <td className="group/cell relative w-16 min-w-16 px-1.5 py-2 align-top">
                                          <Input
                                            value={hideZeroValue(detail.fob)}
                                            onChange={(event) =>
                                              updateDetailFromRow(index, {
                                                fob: event.target.value,
                                              })
                                            }
                                            {...appGridCell(JOB_DETAILS_GRID, index, 6)}
                                            inputMode="decimal"
                                            placeholder="FOB"
                                            className={cn(
                                              JOB_DIALOG_TABLE_INPUT_CLASS,
                                              "min-w-16"
                                            )}
                                          />
                                          <JobFillDownMenu
                                            details={values.jobDetails}
                                            index={index}
                                            column="fob"
                                            columnLabel="FOB"
                                            onFill={(mode) => fillDownDetail(index, "fob", mode)}
                                          />
                                        </td>
                                        <td className="px-1.5 py-2 align-top text-xs">
                                          <div className="flex h-7 items-center justify-end px-1.5 tabular-nums">
                                            {hideZeroValue(calculateTotalFob(detail.quantity, detail.fob)) || "-"}
                                          </div>
                                        </td>
                                        <td className="group/cell relative px-1.5 py-2 align-top">
                                          <Input
                                            value={hideZeroValue(detail.cm)}
                                            onChange={(event) =>
                                              updateDetailFromRow(index, {
                                                cm: event.target.value,
                                              })
                                            }
                                            {...appGridCell(JOB_DETAILS_GRID, index, 7)}
                                            inputMode="decimal"
                                            placeholder="CM/Dzn"
                                            className={
                                              JOB_DIALOG_TABLE_INPUT_CLASS
                                            }
                                          />
                                          <JobFillDownMenu
                                            details={values.jobDetails}
                                            index={index}
                                            column="cm"
                                            columnLabel="CM/Dzn"
                                            onFill={(mode) => fillDownDetail(index, "cm", mode)}
                                          />
                                        </td>
                                        <td className="group/cell relative px-1.5 py-2 align-top">
                                          <AppDatePicker
                                            value={detail.deliveryDate}
                                            onValueChange={(value) =>
                                              updateDetailFromRow(index, {
                                                deliveryDate:
                                                  value,
                                              })
                                            }
                                            {...appGridCell(JOB_DETAILS_GRID, index, 8)}
                                            className={
                                              JOB_DIALOG_TABLE_INPUT_CLASS
                                            }
                                          />
                                          <JobFillDownMenu
                                            details={values.jobDetails}
                                            index={index}
                                            column="deliveryDate"
                                            columnLabel="Delivery Date"
                                            onFill={(mode) => fillDownDetail(index, "deliveryDate", mode)}
                                          />
                                        </td>
                                        <td className="group/cell relative px-1.5 py-2 align-top">
                                          <Input
                                            value={
                                              hideZeroValue(
                                                detail.cuttingLimitPercentage
                                              )
                                            }
                                            onChange={(event) =>
                                              updateDetailFromRow(index, {
                                                cuttingLimitPercentage:
                                                  event.target.value,
                                              })
                                            }
                                            {...appGridCell(JOB_DETAILS_GRID, index, 9)}
                                            inputMode="decimal"
                                            placeholder="Cutting Limit %"
                                            className={
                                              JOB_DIALOG_TABLE_INPUT_CLASS
                                            }
                                          />
                                          <JobFillDownMenu
                                            details={values.jobDetails}
                                            index={index}
                                            column="cuttingLimitPercentage"
                                            columnLabel="Cutting Limit %"
                                            onFill={(mode) => fillDownDetail(index, "cuttingLimitPercentage", mode)}
                                          />
                                        </td>
                                        <td className="group/cell relative px-1.5 py-2 align-top">
                                          <Input
                                            type="text"
                                            value={detail.remarks}
                                            onChange={(event) =>
                                              updateDetail(detail.id, {
                                                remarks: event.target.value,
                                              })
                                            }
                                            {...appGridCell(JOB_DETAILS_GRID, index, 10)}
                                            placeholder="Remarks"
                                            className={
                                              JOB_DIALOG_TABLE_INPUT_CLASS
                                            }
                                          />
                                          <JobFillDownMenu
                                            details={values.jobDetails}
                                            index={index}
                                            column="remarks"
                                            columnLabel="Remarks"
                                            onFill={(mode) => fillDownDetail(index, "remarks", mode)}
                                          />
                                        </td>
                                        <td className="px-1.5 py-2 text-right align-top">
                                          <div className="flex items-center justify-end gap-0.5">
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="icon"
                                              className="size-7 rounded-md text-blue-600 hover:text-blue-700 dark:text-blue-300"
                                              onClick={() =>
                                                duplicateDetail(detail.id)
                                              }
                                              aria-label={`Duplicate row ${index + 1}`}
                                              title="Duplicate row"
                                            >
                                              <Copy className="size-3.5" />
                                            </Button>
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="icon"
                                              className="size-7 rounded-md text-red-500 hover:text-red-600"
                                              onClick={() =>
                                                removeDetail(detail.id)
                                              }
                                              aria-label={`Remove row ${index + 1}`}
                                            >
                                              <Trash2 className="size-3.5" />
                                            </Button>
                                          </div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </AppGridTable>
                              </div>

                              <div className="flex flex-wrap items-center gap-3 rounded-md border border-slate-200/70 bg-slate-50/80 px-3 py-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200">
                                <Label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                  Total Quantity:
                                </Label>
                                <span className="font-medium text-slate-900 dark:text-white">
                                  {totalQuantitySummary}
                                </span>
                                <Label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                  Total FOB:
                                </Label>
                                <span className="font-medium text-slate-900 dark:text-white">
                                  {totalFobSummary}
                                </span>
                                <Label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                  Total CM:
                                </Label>
                                <span className="font-medium text-slate-900 dark:text-white">
                                  {totalCmSummary}
                                </span>
                              </div>
                            </>
                          )}
                        </CardContent>
                      </Card>

                      {renderConfirmation?.({
                        ref: (element) => {
                          sectionRefs.current.confirmation = element
                        },
                        className: sectionClass("confirmation"),
                      })}

                      <Card
                        ref={(element) => {
                          sectionRefs.current.status = element
                        }}
                        id="status"
                        className={sectionClass("status")}
                      >
                        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                          <CardTitle className="text-sm">Status</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3 px-3 pb-3 sm:px-4">
                          <div className="space-y-1">
                            <CommissionRateFields
                              idPrefix="job-field-"
                              forJob
                              values={{ commissionType: values.commissionType, commissionRate: values.commissionRate, commissionPaidBy: values.commissionPaidBy }}
                              onChange={(next) => onValuesChange({ ...values, ...next })}
                              controlClassName={JOB_DIALOG_INPUT_CLASS}
                            />
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              কমিশন: সাধারণত বায়ারের রেট লাগে; এই জবে আলাদা রেট বা কমিশন নেই (No commission) দিতে চাইলে এখানে বদলান।
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                            <div className="flex items-center justify-between gap-4">
                              <div>
                                <p className="text-sm font-medium">Active</p>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                  Active থাকলে এই PO-গুলো মার্চেন্ডাইজিংয়ের অন্য স্ক্রিনে পাওয়া যাবে।
                                </p>
                              </div>
                              <Switch
                                checked={values.isActive}
                                onCheckedChange={(checked) =>
                                  update("isActive", checked)
                                }
                              />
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
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-2">
              {footerStart ? (
                <div className="order-last flex min-w-0 flex-wrap items-center gap-2 sm:order-none sm:mr-auto [&>button]:w-full sm:[&>button]:w-auto">
                  {footerStart}
                </div>
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:w-32 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
              >
                {viewing ? "Close" : "Cancel"}
              </Button>
              {viewing && onEdit ? (
                <AppRecordViewActions
                  onAddNew={onAddNew}
                  onEdit={onEdit}
                  editBlockedReason={editBlockedReason}
                  disabled={loading}
                  addNewClassName="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:w-32 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
                  editClassName="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:w-32 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
                />
              ) : (
                <Button
                  type="submit"
                  disabled={loading || submitting}
                  className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:w-32 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
                >
                  {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                  {mode === "create" ? "Save Job Entry" : "Save Changes"}
                </Button>
              )}
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
      <JobAiAssistDialog
        tableInputClassName={JOB_DIALOG_TABLE_INPUT_CLASS}
        onFileChange={handleAiAssistFileChange}
        onAnalyze={() => void analyzeAiAssistFile()}
        onAddRow={(row, index) => void addAiAssistRowToDetails(row, index)}
        onAddAll={() => void addAllAiAssistRowsToDetails()}
        onFieldKeyDown={handleAiAssistFieldKeyDown}
        onFillDown={() => fillAiAssistColumnDown()}
        onFormatDateForInput={formatAiAssistDateForInput}
      />
      {poSummaryOpen ? (
        <JobPoSummaryDialog
          open={poSummaryOpen}
          onOpenChange={setPoSummaryOpen}
          loadRecentPoOptions={loadRecentPoOptions}
          onSearch={onPoSummarySearch}
          onExport={onPoSummaryExport}
        />
      ) : null}
      {poUploadDialog}
      <JobStyleSizesDialog
        key={styleSizesKey}
        open={styleSizesOpen}
        defaultPono={values.jobDetails[values.jobDetails.length - 1]?.pono ?? ""}
        defaultDeliveryDate={
          values.jobDetails[values.jobDetails.length - 1]?.deliveryDate ?? ""
        }
        loadStyleOptions={loadStyleOptions}
        loadColorOptions={loadColorOptions}
        loadStyleSizes={loadStyleSizes}
        onOpenChange={setStyleSizesOpen}
        onAdd={addStyleSizes}
      />
      <Dialog
        open={bulkEdit !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setBulkEdit(null)
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl sm:max-w-sm">
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              applyBulkEdit()
            }}
          >
            <DialogHeader>
              <DialogTitle className="text-base">
                {bulkEdit === "pono"
                  ? "Change PO number"
                  : "Change delivery date"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                বাছাই করা {selectedIds.length}টি সারিতে প্রযোজ্য।
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                {bulkEdit === "pono" ? "PO Number" : "Delivery date"}
              </Label>
              {bulkEdit === "pono" ? (
                <Input
                  autoFocus
                  className="h-8 text-xs"
                  value={bulkValue}
                  onChange={(event) => setBulkValue(event.target.value)}
                  placeholder="Input PO number"
                />
              ) : (
                <AppDatePicker
                  className="h-8 text-xs"
                  value={bulkValue}
                  onValueChange={setBulkValue}
                />
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:w-16 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
                onClick={() => setBulkEdit(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:w-16 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
                disabled={bulkEdit === "pono" && !bulkValue.trim()}
              >
                Apply
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Dialog>
  )
}
