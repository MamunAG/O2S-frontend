"use client"

// The GMT Costing entry dialog: create, edit, view, or copy a costing as a new one. One costing is a style's
// costing before the order (ClickERP's gmt-costing-crud-form + its dialogs): basic info, the details grid
// (with each row's fabric costing and size / color group), GMT wastage, other cost, commission, the price
// per color x size group, IE info, item-wise suppliers and files. Everything is saved together.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  BadgeDollarSign,
  Calculator,
  ClipboardCheck,
  Factory as CompanyIcon,
  FileText,
  Info,
  Layers,
  Loader2,
  Paperclip,
  Percent,
  Plus,
  Settings2,
  Truck,
  Users,
} from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { DocumentApprovalDialog } from "@/features/approvals/component/document-approval-dialog"
import { documentStatusClassName, documentStatusLabel, isApprovalLocked } from "@/features/approvals/approvals.utils"

import {
  createGmtCosting,
  downloadAttachment,
  fetchCostScopes,
  fetchGmtCosting,
  fetchMaterialInfo,
  fetchStyleInfo,
  loadBuyerOptions,
  loadColorOptions,
  loadCommissionScopeOptions,
  loadMaterialOptions,
  loadOtherCostScopeOptions,
  loadPartOptions,
  loadStyleOptions,
  loadSupplierOptions,
  saveBlob,
  updateGmtCosting,
  uploadFile,
  type ApiContext,
} from "../gmt-costing.api"
import {
  buildPriceRows,
  copyDetail,
  costingFromDto,
  costingToDto,
  costPerPcsFromPrices,
  emptyCommission,
  emptyCosting,
  emptyOtherCost,
  fobOf,
  gmtWastageTotalOf,
  isFabricGroup,
  itemWiseSupplierRows,
  newClientId,
  processGroupsOf,
  recalcRow,
  withFabricCost,
  type GmtCostingSettings,
  type GroupKind,
} from "../gmt-costing.calc"
import { useGmtCostingOrganizationSettings, useGmtCostingSettings, type OrganizationNameSetting } from "../gmt-costing.settings"
import { GMT_COSTING_DOCUMENT_TYPE, type AccessRules, type CostScope, type GmtCosting, type GmtCostingDetail, type StyleInfo } from "../gmt-costing.types"
import { GmtDetailsGrid } from "./gmt-details-grid"
import { GmtFabricCostDialog } from "./gmt-fabric-cost-dialog"
import { GmtGroupDialog } from "./gmt-group-dialog"
import {
  CommissionSection,
  FilesSection,
  IeInfoSection,
  OtherCostSection,
  PriceSection,
  SupplierSection,
  WastageSection,
} from "./gmt-costing-sections"
import {
  CANCEL_BUTTON_CLASS,
  ConfigurationPopover,
  type ConfigurationSetting,
  DIALOG_FOOTER_CLASS,
  DIALOG_HEADER_CLASS,
  FIELD_CLASS,
  FieldLabel,
  INPUT_CLASS,
  LookupCombobox,
  NumInput,
  SAVE_BUTTON_CLASS,
  SECTION_BODY_CLASS,
  SECTION_CARD_CLASS,
  SECTION_HEADER_CLASS,
  formatNumber,
} from "./gmt-ui"
import { AppDatePicker } from "@/components/app-date-picker"

export type GmtCostingDialogMode = "create" | "edit" | "view" | "copy"

type SectionId = "basic" | "details" | "wastage" | "other-cost" | "commission" | "price" | "ie" | "suppliers" | "files"

const SECTIONS: Array<{ id: SectionId; label: string; icon: typeof Info }> = [
  { id: "basic", label: "Basic Info", icon: Info },
  { id: "details", label: "Details", icon: Layers },
  { id: "wastage", label: "GMT Wastage", icon: Percent },
  { id: "other-cost", label: "Other Cost", icon: BadgeDollarSign },
  { id: "commission", label: "Commission", icon: Users },
  { id: "price", label: "Price", icon: Calculator },
  { id: "ie", label: "IE Info", icon: CompanyIcon },
  { id: "suppliers", label: "Item Suppliers", icon: Truck },
  { id: "files", label: "Files", icon: Paperclip },
]

const DEFAULT_OTHER_COST_NAME = "CM"
const DEFAULT_COMMISSION_NAME = "COMMERCIAL"
const named = (scope: CostScope, name: string) => scope.name.trim().toUpperCase() === name

/** A loaded costing as a new one: every saved id reset, a new name. */
function asCopy(source: GmtCosting): GmtCosting {
  return {
    ...source,
    id: "",
    costName: `${source.costName} (copy)`,
    approvalStatus: "DRAFT",
    lstDetails: source.lstDetails.map((row) => copyDetail(row)),
    lstGMTCostPerPcs: source.lstGMTCostPerPcs.map((r) => ({ ...r, clientId: newClientId(), id: "", masterId: "" })),
    lstGMTOtherCost: source.lstGMTOtherCost.map((r) => ({
      ...r,
      clientId: newClientId(),
      id: "",
      masterId: "",
      lstColors: r.lstColors.map((c) => ({ ...c, clientId: newClientId(), id: "", otherCostDtlsId: "" })),
    })),
    lstGMTCommission: source.lstGMTCommission.map((r) => ({ ...r, clientId: newClientId(), id: "", masterId: "" })),
    lstFile: [],
    lstItemWiseSupplier: source.lstItemWiseSupplier.map((r) => ({
      ...r,
      clientId: newClientId(),
      id: "",
      masterId: "",
      lstSupplierDetails: r.lstSupplierDetails.map((s) => ({ ...s, clientId: newClientId(), id: "", itemWiseSupplierMasterId: "" })),
    })),
    createdBy: null,
    createdDate: null,
    updatedBy: null,
    updatedDate: null,
    createdByName: null,
    updatedByName: null,
  }
}

/** The costing with the CM other cost and the COMMERCIAL commission added, when the scopes have them. */
function withDefaultCosts(costing: GmtCosting, scopes: CostScope[]): GmtCosting {
  const cm = scopes.find((s) => s.isOtherTypeCost && named(s, DEFAULT_OTHER_COST_NAME))
  const commercial = scopes.find((s) => s.isCommission && named(s, DEFAULT_COMMISSION_NAME))
  return {
    ...costing,
    lstGMTOtherCost:
      cm && !costing.lstGMTOtherCost.some((o) => o.costId === cm.id) ? [...costing.lstGMTOtherCost, emptyOtherCost(cm)] : costing.lstGMTOtherCost,
    lstGMTCommission:
      commercial && !costing.lstGMTCommission.some((c) => c.commissionId === commercial.id)
        ? [...costing.lstGMTCommission, emptyCommission(commercial)]
        : costing.lstGMTCommission,
  }
}

export function GmtCostingFormDialog({
  open,
  mode: initialMode,
  costingId,
  ctx,
  access,
  onAuthFailure,
  onOpenChange,
  onSaved,
  onAddNew,
  onApprovalChanged,
}: {
  open: boolean
  mode: GmtCostingDialogMode
  costingId: string | null
  ctx: ApiContext
  access: AccessRules
  onAuthFailure: (message: string) => boolean
  onOpenChange: (open: boolean) => void
  /** Called after a save with the costing's id; the caller reopens it in view mode (R32). */
  onSaved: (id: string) => void
  /** R32: Add New beside Close in view mode (a new costing in this dialog's place); left out without Create. */
  onAddNew?: () => void
  /** Submitted / withdrawn from the editor's Approval dialog: the list reloads its rows. */
  onApprovalChanged?: () => void
}) {
  const [mode, setMode] = useState<GmtCostingDialogMode>(initialMode)
  const [costing, setCosting] = useState<GmtCosting>(emptyCosting)
  // A saved costing waiting for a decision, approved or rejected is locked (the API refuses the update: 409).
  const locked = Boolean(costing.id) && mode !== "copy" && isApprovalLocked(costing.approvalStatus)
  const readOnly = mode === "view" || locked
  const [approvalOpen, setApprovalOpen] = useState(false)
  const [loadingCosting, setLoading] = useState(initialMode !== "create")
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [scopes, setScopes] = useState<CostScope[]>([])
  const [loadedStyle, setLoadedStyle] = useState<StyleInfo | null>(null)
  // the calculation settings: page settings in the database (gmt-costing.settings.ts), read once per page load
  const { settings, ready: settingsReady, error: settingsError, save: saveSettings } = useGmtCostingSettings(ctx)
  const settingsRef = useRef(settings)
  const loading = loadingCosting || !settingsReady
  const [fabricFor, setFabricFor] = useState<string | null>(null)
  const [groupFor, setGroupFor] = useState<{ clientId: string; kind: GroupKind } | null>(null)
  const [confirmClose, setConfirmClose] = useState(false)
  const [activeSection, setActiveSection] = useState<SectionId>("basic")
  const sectionRefs = useRef<Partial<Record<SectionId, HTMLElement | null>>>({})
  const defaultsAdded = useRef(false)

  const fail = useCallback(
    (caught: unknown, fallback: string) => {
      const message = caught instanceof Error ? caught.message : fallback
      if (!onAuthFailure(message)) toast.error(message)
      return message
    },
    [onAuthFailure],
  )

  // the loader below reads the settings through this ref (declared first, so it is current when that effect runs)
  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  // the settings could not be read: the defaults hold, say so once
  useEffect(() => {
    if (settingsError) fail(settingsError, "Unable to load the calculation settings; the defaults are used.")
  }, [fail, settingsError])

  // the costing, once the settings are known (its rows are worked out with them)
  useEffect(() => {
    if (initialMode === "create" || !costingId || !settingsReady) return
    let active = true
    fetchGmtCosting(ctx, costingId)
      .then((dto) => {
        if (!active) return
        const loaded = costingFromDto(dto)
        // a row whose GMT W% lags its wastage lines (saved by an older screen) shows their sum, and the totals on it
        const isForward = settingsRef.current.isGmtForwardCalculation
        loaded.lstDetails = loaded.lstDetails.map((row) => {
          if (row.lstGMTWastage.length === 0) return row
          const total = gmtWastageTotalOf(row.lstGMTWastage)
          return total === row.gmtWastagePercentage ? row : recalcRow({ ...row, gmtWastagePercentage: total }, isForward)
        })
        setCosting(initialMode === "copy" ? asCopy(loaded) : loaded)
        if (initialMode === "copy") setDirty(true)
      })
      .catch((caught) => {
        fail(caught, "Unable to load the GMT costing.")
        onOpenChange(false)
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [costingId, ctx, fail, initialMode, onOpenChange, settingsReady])

  // the cost scopes (process / GMT process / other cost / commission pickers)
  useEffect(() => {
    let active = true
    fetchCostScopes(ctx)
      .then((list) => {
        if (!active) return
        setScopes(list)
        // a new costing starts with a CM other cost and a COMMERCIAL commission, when the scopes have them
        if (initialMode !== "create" || defaultsAdded.current || list.length === 0) return
        defaultsAdded.current = true
        setCosting((current) => withDefaultCosts(current, list))
      })
      .catch((caught) => fail(caught, "Unable to load the GMT cost scopes."))
    return () => {
      active = false
    }
  }, [ctx, fail, initialMode])

  // the style's colors and sizes
  useEffect(() => {
    if (!costing.styleId) return
    let active = true
    fetchStyleInfo(ctx, costing.styleId)
      .then((info) => active && setLoadedStyle(info))
      .catch(() => active && setLoadedStyle(null))
    return () => {
      active = false
    }
  }, [costing.styleId, ctx])
  const style = loadedStyle && loadedStyle.id === costing.styleId ? loadedStyle : null

  const update = useCallback((change: Partial<GmtCosting>) => {
    setCosting((current) => ({ ...current, ...change }))
    setDirty(true)
  }, [])
  const setRows = useCallback((lstDetails: GmtCostingDetail[]) => update({ lstDetails }), [update])

  const groups = useMemo(() => processGroupsOf(scopes, settings), [scopes, settings])
  const prices = useMemo(
    () => buildPriceRows(costing.lstDetails, costing.lstGMTOtherCost, costing.lstGMTCommission),
    [costing.lstDetails, costing.lstGMTCommission, costing.lstGMTOtherCost],
  )
  const perPcs = useMemo(() => costPerPcsFromPrices(prices, costing.lstGMTCostPerPcs), [costing.lstGMTCostPerPcs, prices])
  const supplierRows = useMemo(
    () => itemWiseSupplierRows(costing.lstItemWiseSupplier, costing.lstDetails),
    [costing.lstDetails, costing.lstItemWiseSupplier],
  )

  // lookups
  const loadBuyers = useCallback((p: AppComboboxLoadParams) => loadBuyerOptions(ctx, p), [ctx])
  const buyerKey = costing.buyerId ? String(costing.buyerId) : undefined
  const loadStyles = useCallback((p: AppComboboxLoadParams) => loadStyleOptions(ctx, p, buyerKey), [buyerKey, ctx])
  // Configuration (the organization's setting, R29): the Details grid's Fabric / Item picker lists only these material
  // groups ("Fabric, Accessories" until the organization saves its own), filtered by the API page by page; a new value
  // reloads the pickers' lists
  const organizationSettings = useGmtCostingOrganizationSettings(ctx)
  const detailsGroupNames = organizationSettings.detailsMaterialGroupNames
  const loadMaterials = useCallback((p: AppComboboxLoadParams) => loadMaterialOptions(ctx, p, detailsGroupNames), [ctx, detailsGroupNames])
  const changeDetailsGroupNames = (value: string) => {
    organizationSettings
      .saveDetailsMaterialGroupNames(value)
      .then(() =>
        toast.success(
          value
            ? "The Fabric / Item list now shows these material groups only, for everyone in this organization."
            : "The Fabric / Item list now shows every material, for everyone in this organization.",
        ),
      )
      .catch((caught) => fail(caught, "Unable to save the configuration."))
  }
  const changeName = (setting: OrganizationNameSetting, value: string) => {
    organizationSettings
      .saveName(setting, value)
      .then(() => toast.success("Saved for everyone in this organization."))
      .catch((caught) => fail(caught, "Unable to save the configuration."))
  }
  const loadParts = useCallback((p: AppComboboxLoadParams) => loadPartOptions(ctx, p), [ctx])
  const loadColors = useCallback((p: AppComboboxLoadParams) => loadColorOptions(ctx, p), [ctx])
  const loadSuppliers = useCallback((p: AppComboboxLoadParams) => loadSupplierOptions(ctx, p), [ctx])
  const loadOtherCostScopes = useCallback((p: AppComboboxLoadParams) => loadOtherCostScopeOptions(ctx, p), [ctx])
  const loadCommissionScopes = useCallback((p: AppComboboxLoadParams) => loadCommissionScopeOptions(ctx, p), [ctx])
  const resolveMaterial = useCallback(
    async (id: string) => {
      const info = await fetchMaterialInfo(ctx, id)
      return info ? { unitId: info.unitId, unitName: info.unitName, isColorWise: isFabricGroup(info.materialGroupName, settings) } : null
    },
    [ctx, settings],
  )

  function changeSettings(next: GmtCostingSettings) {
    const previous = settings
    const recalc = next.isGmtForwardCalculation !== previous.isGmtForwardCalculation && !readOnly
    const recalcRows = (isForward: boolean) =>
      setCosting((current) => ({ ...current, lstDetails: current.lstDetails.map((r) => recalcRow(r, isForward)) }))
    // saved as the caller's own settings; a failed save puts the old values (and the rows worked out with them) back
    saveSettings(next).catch((caught) => {
      fail(caught, "Unable to save the calculation settings.")
      if (recalc) recalcRows(previous.isGmtForwardCalculation)
    })
    if (recalc) {
      recalcRows(next.isGmtForwardCalculation)
      setDirty(true)
    }
  }

  // a click's smooth scroll passes the sections in between; the scroll spy waits until it has landed
  const spyPause = useRef<ReturnType<typeof setTimeout> | null>(null)

  function scrollTo(id: SectionId) {
    setActiveSection(id)
    if (spyPause.current) clearTimeout(spyPause.current)
    spyPause.current = setTimeout(() => {
      spyPause.current = null
    }, 1000)
    sectionRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  /**
   * Scroll spy: the left nav follows the main content. The active section is the last one whose top has reached the
   * top of the scroll area; at the very bottom it is the last section (a short one never reaches the top).
   * A ref callback with a cleanup (React 19), so it attaches whenever the scroll area mounts.
   */
  const trackSections = useCallback((viewport: HTMLDivElement | null) => {
    if (!viewport) return
    const onScroll = () => {
      if (spyPause.current) return
      const rendered = SECTIONS.map((s) => s.id).filter((id) => sectionRefs.current[id])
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

  function validate() {
    const problems: string[] = []
    if (!costing.costName.trim()) problems.push("Cost name is required.")
    if (!costing.buyerId) problems.push("Buyer is required.")
    if (!costing.styleId) problems.push("Style is required.")
    if (!costing.costDate) problems.push("Cost date is required.")
    if (costing.lstDetails.length === 0) problems.push("Add at least one details row.")
    costing.lstDetails.forEach((row, i) => {
      if (!row.fabricItemId) problems.push(`Details row ${i + 1}: pick the fabric / item.`)
      if (row.gmtWastagePercentage < 0 || row.gmtWastagePercentage > 100) problems.push(`Details row ${i + 1}: GMT W% must be 0 to 100.`)
    })
    costing.lstGMTOtherCost.forEach((row, i) => {
      if (!row.costId && (row.costPerPcsGmt || row.costPerDznGmt)) problems.push(`Other cost row ${i + 1}: pick the cost.`)
    })
    costing.lstGMTCommission.forEach((row, i) => {
      if (!row.commissionId && (row.commissionPercentage || row.commissionValue)) problems.push(`Commission row ${i + 1}: pick the commission.`)
    })
    return problems
  }

  async function save() {
    const problems = validate()
    setErrors(problems)
    if (problems.length) {
      toast.error(problems[0])
      return
    }
    setSaving(true)
    try {
      const body = costingToDto(
        {
          ...costing,
          lstGMTCostPerPcs: perPcs,
          lstItemWiseSupplier: supplierRows,
          costName: costing.costName.trim(),
          // GMT Total Cost FOB has no field on the form: it is the highest confirmed price, else the highest costing price
          gmtTotalCostFob: prices.length ? fobOf(perPcs, prices) : costing.gmtTotalCostFob,
        },
        settings,
      )
      let savedId = costing.id
      if (costing.id) {
        await updateGmtCosting(ctx, costing.id, body)
        toast.success("GMT costing updated.")
      } else {
        const created = await createGmtCosting(ctx, body)
        savedId = created?.id ? String(created.id) : ""
        toast.success("GMT costing saved.")
      }
      setDirty(false)
      // R32: the caller reopens the saved costing read only (Close | Add New | Edit), read back from the API
      onSaved(savedId ? String(savedId) : "")
    } catch (caught) {
      setErrors([fail(caught, "Unable to save the GMT costing.")])
      setSaving(false)
    }
  }

  function requestClose() {
    if (dirty && !readOnly) setConfirmClose(true)
    else onOpenChange(false)
  }

  const fabricRow = fabricFor ? costing.lstDetails.find((r) => r.clientId === fabricFor) ?? null : null
  const groupRow = groupFor ? costing.lstDetails.find((r) => r.clientId === groupFor.clientId) ?? null : null
  const title =
    mode === "create" ? "New GMT costing" : mode === "copy" ? "Copy GMT costing" : mode === "view" ? "GMT costing" : "Edit GMT costing"

  const sectionCount: Partial<Record<SectionId, number>> = {
    details: costing.lstDetails.length,
    "other-cost": costing.lstGMTOtherCost.length,
    commission: costing.lstGMTCommission.length,
    price: perPcs.length,
    files: costing.lstFile.length,
  }

  function sectionCard(id: SectionId, heading: React.ReactNode, body: React.ReactNode, actions?: React.ReactNode) {
    return (
      <Card
        ref={(el) => {
          sectionRefs.current[id] = el
        }}
        id={`gmt-${id}`}
        // the section the left nav has selected carries the nav's blue on its border
        className={cn(
          SECTION_CARD_CLASS,
          "transition-[border-color,box-shadow]",
          activeSection === id && "border-blue-500/70 ring-2 ring-blue-500/30 dark:border-blue-400/60 dark:ring-blue-400/25",
        )}
      >
        <CardHeader className={SECTION_HEADER_CLASS}>
          <CardTitle className="text-sm">{heading}</CardTitle>
          {actions}
        </CardHeader>
        <CardContent className={SECTION_BODY_CLASS}>{body}</CardContent>
      </Card>
    )
  }

  // R29: one list for both popovers, the footer's (from sm up) and the mobile icon beside the title.
  const configurationSettings: ConfigurationSetting[] = [
    {
      key: "details-groups",
      label: "Details Fabric / Item group names",
      hint: "Details-এর Fabric / Item তালিকায় শুধু এই গ্রুপগুলোর ম্যাটেরিয়াল দেখাবে: কমা দিয়ে আলাদা, নামের যেকোনো অংশ, ছোট-বড় অক্ষর যেকোনো (fabric, accessories)। খালি রাখলে: সব ম্যাটেরিয়াল।",
      value: detailsGroupNames,
      onChange: changeDetailsGroupNames,
    },
    {
      key: "fabric-groups",
      label: "Fabric material group names",
      hint: "এই গ্রুপগুলোর আইটেম বাছাই করলে Color Wise হয়। খালি রাখলে: Fabric।",
      value: organizationSettings.names.fabricMaterialGroupNames,
      onChange: (v) => changeName("fabricMaterialGroupNames", v),
    },
    {
      key: "knitting",
      label: "Knitting process names",
      hint: "এই কস্ট স্কোপগুলো গ্রে সুতার পরিমাণ থেকে বাদ যায়। খালি রাখলে: Knitting।",
      value: organizationSettings.names.knittingProcessNames,
      onChange: (v) => changeName("knittingProcessNames", v),
    },
    {
      key: "yarn-dyeing",
      label: "Yarn dyeing process names",
      hint: "গ্রে ও ডাইড সুতার পরিমাণ থেকে বাদ যায়। খালি রাখলে: Yarn Dyed।",
      value: organizationSettings.names.yarnDyeingProcessNames,
      onChange: (v) => changeName("yarnDyeingProcessNames", v),
    },
  ]

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
      <DialogContent
        showCloseButton
        className="h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-xl border-slate-200/70 bg-slate-50 p-0 shadow-2xl sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg 2xl:w-[min(1700px,calc(100vw-2rem))] 2xl:max-w-[min(1700px,calc(100vw-2rem))] dark:border-white/10 dark:bg-[#080a14]"
      >
        <form
          className="grid h-full min-h-0 w-full max-w-full min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-h-[calc(100vh-2rem)] sm:min-h-[85vh]"
          onSubmit={(event) => {
            event.preventDefault()
            if (!readOnly) void save()
          }}
        >
          <div className={cn(DIALOG_HEADER_CLASS, "min-w-0 bg-white/80 dark:bg-[#0a0d19]/95")}>
            <DialogHeader className="gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-0.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <DialogTitle className="min-w-0">{title}</DialogTitle>
                  <ConfigurationPopover placement="header" title="GMT costing settings (for the whole organization)" canEdit={organizationSettings.canEdit} settings={configurationSettings} />
                </div>
                <DialogDescription className="truncate">
                  {costing.costName ? `${costing.costName} · ` : ""}
                  {costing.buyerName || "Buyer"} · {costing.styleNo || "Style"}
                  {costing.updatedByName ? ` · সর্বশেষ পরিবর্তন: ${costing.updatedByName}` : costing.createdByName ? ` · তৈরি করেছেন: ${costing.createdByName}` : ""}
                </DialogDescription>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {prices.length ? (
                  <Badge variant="outline" className="rounded-md">
                    Price {formatNumber(Math.min(...prices.map((p) => p.price)))}
                    {prices.length > 1 ? ` – ${formatNumber(Math.max(...prices.map((p) => p.price)))}` : ""} $/pcs
                  </Badge>
                ) : null}
                {costing.id && mode !== "copy" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="rounded-lg"
                    onClick={() => setApprovalOpen(true)}
                    title="Approval: status, submit for approval, history"
                  >
                    <ClipboardCheck className="size-3.5" />
                    <span className={cn("rounded-full border px-1.5 text-[11px]", documentStatusClassName(costing.approvalStatus))}>
                      {documentStatusLabel(costing.approvalStatus)}
                    </span>
                  </Button>
                ) : null}
              </div>
            </DialogHeader>

            {locked ? (
              <p className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                {costing.approvalStatus === "SUBMITTED"
                  ? "এই কস্টিং অনুমোদনের অপেক্ষায়, তাই বদলানো যাবে না। বদলাতে হলে Approval থেকে জমা ফিরিয়ে নিন।"
                  : costing.approvalStatus === "APPROVED"
                    ? "এই কস্টিং অনুমোদিত, তাই বদলানো যাবে না। নতুন দাম লাগলে Copy as new দিয়ে নতুন কস্টিং করুন।"
                    : "এই কস্টিং বাতিল (Rejected), তাই বদলানো যাবে না। Copy as new দিয়ে নতুন কস্টিং করুন।"}
              </p>
            ) : null}

            {!loading && errors.length ? (
              <div className="mt-2 max-h-28 overflow-y-auto rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                <p className="font-medium">Please fix the following:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="flex min-h-0 w-full max-w-full min-w-0 overflow-hidden">
            <aside className="hidden w-[220px] shrink-0 border-r border-slate-200/70 bg-white/55 p-3 lg:block dark:border-white/10 dark:bg-[#0a0d19]/90">
              <nav className="space-y-1.5">
                {SECTIONS.map((section) => {
                  const Icon = section.icon
                  const active = activeSection === section.id
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => scrollTo(section.id)}
                      className={cn(
                        "flex h-9 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium text-slate-600 transition-colors dark:text-slate-300",
                        active ? "border-l-2 border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300" : "hover:bg-slate-900/5 dark:hover:bg-white/[0.04]",
                      )}
                    >
                      <Icon className="size-4" />
                      <span className="min-w-0 flex-1 truncate">{section.label}</span>
                      {typeof sectionCount[section.id] === "number" ? (
                        <Badge className="rounded-md bg-blue-600/15 px-2 py-0 text-xs text-blue-700 hover:bg-blue-600/15 dark:text-blue-200">
                          {sectionCount[section.id]}
                        </Badge>
                      ) : null}
                    </button>
                  )
                })}
              </nav>
            </aside>

            <div className="min-h-0 w-full max-w-full min-w-0 overflow-hidden">
              <ScrollArea
                className="h-full min-h-0 w-full max-w-full min-w-0 overflow-hidden"
                viewportRef={trackSections}
                viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
              >
                <div className="w-full max-w-full min-w-0 space-y-2.5 overflow-x-hidden p-2 sm:p-3">
                  {loading ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      {Array.from({ length: 10 }).map((_, i) => (
                        <Skeleton key={i} className="h-10 rounded-xl" />
                      ))}
                    </div>
                  ) : (
                    <>
                      {sectionCard(
                        "basic",
                        "Basic Info",
                        <div className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 md:grid-cols-2 xl:grid-cols-4 [&>div]:space-y-0.5">
                          <div className={cn(FIELD_CLASS, "xl:col-span-2")}>
                            <FieldLabel required htmlFor="gmtCostName">Cost Name</FieldLabel>
                            <Input
                              id="gmtCostName"
                              value={costing.costName}
                              readOnly={readOnly}
                              maxLength={200}
                              onChange={(e) => update({ costName: e.target.value })}
                              className={INPUT_CLASS}
                              placeholder="e.g. Style 1234 - SS27"
                            />
                          </div>
                          <div className={FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel required>Buyer</FieldLabel>
                              <AppListPageLink href="/merchandising/masters/buyers" label="buyer" className="size-3.5 [&>svg]:size-3" />
                            </div>
                            <LookupCombobox
                              value={costing.buyerId}
                              label={costing.buyerName}
                              loadItems={loadBuyers}
                              placeholder="Buyer"
                              disabled={readOnly}
                              inputClassName={INPUT_CLASS}
                              onChange={(o) => {
                                const buyerId = o ? String(o.value) : ""
                                if (buyerId === costing.buyerId) return
                                update({ buyerId, buyerName: o?.label ?? "", styleId: "", styleNo: "", styleName: "", techSheetId: null, technicalSheetNo: "" })
                              }}
                            />
                          </div>
                          <div className={FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel required>Style</FieldLabel>
                              <AppListPageLink href="/merchandising/masters/styles" label="style" className="size-3.5 [&>svg]:size-3" />
                            </div>
                            <LookupCombobox
                              key={`style-${costing.buyerId}`}
                              value={costing.styleId}
                              label={costing.styleNo}
                              loadItems={loadStyles}
                              placeholder={costing.buyerId ? "Style" : "Pick a buyer first"}
                              disabled={readOnly || !costing.buyerId}
                              inputClassName={INPUT_CLASS}
                              onChange={(o) => update({ styleId: o ? String(o.value) : "", styleNo: o?.label ?? "", styleName: "", techSheetId: null, technicalSheetNo: "" })}
                            />
                          </div>
                          <DateField label="Cost Date" required value={costing.costDate} readOnly={readOnly} onChange={(v) => update({ costDate: v })} />
                          <DateField label="Ship Date" value={costing.shipDate} readOnly={readOnly} onChange={(v) => update({ shipDate: v })} />
                          <DateField label="Confirm Date" value={costing.confirmDate} readOnly={readOnly} onChange={(v) => update({ confirmDate: v })} />
                          <div className={FIELD_CLASS}>
                            <FieldLabel>Lead Time (days)</FieldLabel>
                            <NumInput value={costing.leadTime} onValueChange={readOnly ? undefined : (v) => update({ leadTime: Math.max(0, Math.round(v)) })} />
                          </div>
                          <div className={FIELD_CLASS}>
                            <FieldLabel>Expected Order Qty</FieldLabel>
                            <NumInput
                              value={costing.expectedOrderQty}
                              onValueChange={readOnly ? undefined : (v) => update({ expectedOrderQty: Math.max(0, Math.round(v)) })}
                            />
                          </div>
                          <label className="flex items-end gap-2 pb-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                            <Checkbox checked={costing.isActive} disabled={readOnly} onCheckedChange={(v) => update({ isActive: Boolean(v) })} />
                            Active
                          </label>
                        </div>,
                      )}

                      {sectionCard(
                        "details",
                        "Details",
                        <GmtDetailsGrid
                          rows={costing.lstDetails}
                          onRowsChange={setRows}
                          readOnly={readOnly}
                          isGmtForward={settings.isGmtForwardCalculation}
                          style={style}
                          loadMaterials={loadMaterials}
                          loadParts={loadParts}
                          loadColors={loadColors}
                          resolveMaterial={resolveMaterial}
                          onOpenFabricCost={setFabricFor}
                          onOpenGroup={(clientId, kind) => setGroupFor({ clientId, kind })}
                        />,
                      )}

                      {sectionCard(
                        "wastage",
                        <span className="flex items-center gap-1">
                          GMT Wastage
                          <AppListPageLink
                            href="/merchandising/masters/gmt-cost-scopes"
                            label="GMT cost scope (GMT process)"
                            className="size-3.5 [&>svg]:size-3"
                          />
                        </span>,
                        <WastageSection
                          rows={costing.lstDetails}
                          scopes={scopes}
                          readOnly={readOnly}
                          isGmtForward={settings.isGmtForwardCalculation}
                          onChange={setRows}
                        />,
                      )}

                      {/* Other Cost and Commission side by side on desktop */}
                      <div className="grid max-w-full min-w-0 gap-2.5 xl:grid-cols-2 xl:items-start">
                        {sectionCard(
                          "other-cost",
                          <span className="flex items-center gap-1">
                            Other Cost
                            <AppListPageLink
                              href="/merchandising/masters/gmt-cost-scopes"
                              label="GMT cost scope (other cost)"
                              className="size-3.5 [&>svg]:size-3"
                            />
                          </span>,
                          <OtherCostSection
                            rows={costing.lstGMTOtherCost}
                            scopes={scopes}
                            style={style}
                            readOnly={readOnly}
                            loadCosts={loadOtherCostScopes}
                            onChange={(lstGMTOtherCost) => update({ lstGMTOtherCost })}
                          />,
                          !readOnly ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="rounded-lg"
                              onClick={() => update({ lstGMTOtherCost: [...costing.lstGMTOtherCost, emptyOtherCost()] })}
                            >
                              <Plus className="size-3" /> Add cost
                            </Button>
                          ) : null,
                        )}

                        {sectionCard(
                          "commission",
                          <span className="flex items-center gap-1">
                            Commission
                            <AppListPageLink
                              href="/merchandising/masters/gmt-cost-scopes"
                              label="GMT cost scope (commission)"
                              className="size-3.5 [&>svg]:size-3"
                            />
                          </span>,
                          <CommissionSection
                            rows={costing.lstGMTCommission}
                            readOnly={readOnly}
                            loadCommissions={loadCommissionScopes}
                            onChange={(lstGMTCommission) => update({ lstGMTCommission })}
                          />,
                          !readOnly ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="rounded-lg"
                              onClick={() => update({ lstGMTCommission: [...costing.lstGMTCommission, emptyCommission()] })}
                            >
                              <Plus className="size-3" /> Add commission
                            </Button>
                          ) : null,
                        )}
                      </div>

                      {sectionCard(
                        "price",
                        "Price per Color & Size Group",
                        <PriceSection prices={prices} perPcs={perPcs} readOnly={readOnly} onChange={(lstGMTCostPerPcs) => update({ lstGMTCostPerPcs })} />,
                      )}

                      {sectionCard("ie", "IE Info", <IeInfoSection costing={costing} readOnly={readOnly} onChange={update} />)}

                      {sectionCard(
                        "suppliers",
                        "Item-wise Supplier",
                        <SupplierSection
                          rows={supplierRows}
                          readOnly={readOnly}
                          loadSuppliers={loadSuppliers}
                          onChange={(lstItemWiseSupplier) => update({ lstItemWiseSupplier })}
                        />,
                      )}

                      {sectionCard(
                        "files",
                        "Files",
                        <FilesSection
                          files={costing.lstFile}
                          readOnly={readOnly}
                          onUpload={(file) => uploadFile(ctx, file)}
                          onDownload={(id, name) =>
                            void downloadAttachment(ctx, id)
                              .then((blob) => saveBlob(blob, name))
                              .catch((caught) => fail(caught, "Unable to download the file."))
                          }
                          onChange={(lstFile) => update({ lstFile })}
                        />,
                      )}
                    </>
                  )}
                </div>
              </ScrollArea>
            </div>
          </div>

          <div className={cn(DIALOG_FOOTER_CLASS, "bg-white/80 dark:bg-[#0a0d19]/95")}>
            <DialogFooter className="sm:items-center">
              <div className="order-last flex min-w-0 flex-wrap items-center gap-2 sm:order-0 sm:mr-auto">
                <SettingsPopover settings={settings} disabled={readOnly} onChange={changeSettings} />
                <ConfigurationPopover title="GMT costing settings (for the whole organization)" canEdit={organizationSettings.canEdit} settings={configurationSettings} />
                <p className="hidden text-xs text-slate-500 sm:block">
                  {dirty && !readOnly ? "Unsaved changes" : costing.id ? `Costing #${costing.id}` : ""}
                </p>
              </div>
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={requestClose}>
                {readOnly ? "Close" : "Cancel"}
              </Button>
              {mode === "view" ? (
                // R32: the costing read only, with Add New and Edit beside Close
                <AppRecordViewActions
                  onAddNew={onAddNew}
                  onEdit={() => setMode("edit")}
                  editBlockedReason={
                    locked
                      ? "এই কস্টিং অনুমোদনের জন্য লক করা; বদলাতে Approval থেকে জমা ফিরিয়ে নিন বা Copy as new করুন।"
                      : access.canUpdate
                        ? ""
                        : "You do not have permission to update GMT costings."
                  }
                  disabled={loading}
                  addNewClassName={CANCEL_BUTTON_CLASS}
                  editClassName={SAVE_BUTTON_CLASS}
                />
              ) : !readOnly ? (
                <Button type="submit" disabled={loading || saving} className={SAVE_BUTTON_CLASS}>
                  {saving ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                  {costing.id ? "Save changes" : "Save GMT costing"}
                </Button>
              ) : null}
            </DialogFooter>
          </div>
        </form>

        {fabricRow ? (
          <GmtFabricCostDialog
            ctx={ctx}
            row={fabricRow}
            rows={costing.lstDetails}
            readOnly={readOnly}
            scopes={scopes}
            groups={groups}
            isForward={settings.isFabricForwardCalculation}
            initialSearch={costing.styleNo}
            loadColors={loadColors}
            onSet={(cost) =>
              setRows(
                costing.lstDetails.map((r) => (r.clientId === fabricRow.clientId ? withFabricCost(r, cost, settings.isGmtForwardCalculation) : r)),
              )
            }
            onClose={() => setFabricFor(null)}
          />
        ) : null}

        {groupRow && groupFor ? (
          <GmtGroupDialog
            kind={groupFor.kind}
            row={groupRow}
            rows={costing.lstDetails}
            styleItems={groupFor.kind === "size" ? style?.sizes ?? [] : style?.colors ?? []}
            readOnly={readOnly}
            onApply={setRows}
            onClose={() => setGroupFor(null)}
          />
        ) : null}

        <AppConfirmDialog
          open={confirmClose}
          title="Discard unsaved changes?"
          description="শেষবার সেভ করার পর এই GMT কস্টিংয়ে করা পরিবর্তনগুলো হারিয়ে যাবে।"
          confirmLabel="Discard"
          destructive
          onOpenChange={setConfirmClose}
          onConfirm={() => {
            setConfirmClose(false)
            onOpenChange(false)
          }}
        />

        {approvalOpen && costing.id ? (
          <DocumentApprovalDialog
            ctx={ctx}
            documentType={GMT_COSTING_DOCUMENT_TYPE}
            documentId={costing.id}
            documentLabel={`GMT Costing · ${costing.costName}`}
            approvalStatus={costing.approvalStatus}
            // the saved costing is what is submitted: save the changes first
            canSubmit={access.canUpdate && !dirty}
            onOpenChange={setApprovalOpen}
            onChanged={() => {
              onApprovalChanged?.()
              fetchGmtCosting(ctx, costing.id)
                .then((dto) => setCosting((current) => ({ ...current, approvalStatus: costingFromDto(dto).approvalStatus })))
                .catch((caught) => fail(caught, "Unable to reload the GMT costing."))
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function DateField({
  label,
  value,
  required,
  readOnly,
  onChange,
}: {
  label: string
  value: string
  required?: boolean
  readOnly: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className={FIELD_CLASS}>
      <FieldLabel required={required}>{label}</FieldLabel>
      <AppDatePicker value={value} readOnly={readOnly} onValueChange={(value) => onChange(value)} className={INPUT_CLASS} />
    </div>
  )
}

/** ClickERP's page configurations of this page: page settings in the database, saved as the caller's own. */
function SettingsPopover({
  settings,
  disabled,
  onChange,
}: {
  settings: GmtCostingSettings
  disabled: boolean
  onChange: (settings: GmtCostingSettings) => void
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS}>
          <Settings2 className="size-4 sm:size-3.5" /> Calculation
        </Button>
      </PopoverTrigger>
      {/* the footer's left side (R29): opens upward from the button's left edge */}
      <PopoverContent side="top" align="start" className="w-80 max-w-[calc(100vw-2rem)] space-y-3 p-3 text-xs">
        <p className="font-semibold">Calculation settings (saved for you)</p>
        <label className="flex items-start gap-2">
          <Checkbox
            checked={settings.isGmtForwardCalculation}
            disabled={disabled}
            onCheckedChange={(v) => onChange({ ...settings, isGmtForwardCalculation: Boolean(v) })}
          />
          <span>
            GMT wastage forward: qty x (1 + W%)। বন্ধ থাকলে: qty ÷ (1 − W%)।
          </span>
        </label>
        <label className="flex items-start gap-2">
          <Checkbox
            checked={settings.isFabricForwardCalculation}
            disabled={disabled}
            onCheckedChange={(v) => onChange({ ...settings, isFabricForwardCalculation: Boolean(v) })}
          />
          <span>Fabric costing wastage forward (একই নিয়ম, সুতার পরিমাণে)।</span>
        </label>
      </PopoverContent>
    </Popover>
  )
}
