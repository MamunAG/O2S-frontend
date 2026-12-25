"use client"

import { useMemo, type ReactNode } from "react"
import { ChevronDown, Download, FileDown, FileSpreadsheet, FileText, Loader2, Plus, Trash2 } from "lucide-react"

import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppCombobox } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { DocumentNumberFormatPopover } from "@/components/app-document-number-format"
import {
  APP_FORM_SECTION_BUTTON_CLASS,
  APP_FORM_SECTION_CARD_CLASS,
  APP_FORM_SECTION_HEADER_BORDERED_CLASS,
  APP_FORM_SECTION_HEADER_CLASS,
} from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { ShipmentStatusBadge } from "@/features/merchandising/shipments/component/active-shipments-section"
import { cn } from "@/lib/utils"

import {
  emptyRun,
  formatDay,
  formatQty,
  groupLabel,
  linesWithPacked,
  packingGroups,
  runFigures,
  sumKnown,
  type CartonRunValues,
  type PackingListFormInfo,
  type PackingListFormValues,
} from "../packing-list.types"
import type { PackingListOptionLoader } from "./packing-list-filters"

type ValuesUpdate = PackingListFormValues | ((current: PackingListFormValues) => PackingListFormValues)

export type PackingListFormDialogProps = {
  open: boolean
  mode: "create" | "edit" | "view"
  /** R32: the stored record after a save, read only, with Add New and Edit beside Close. */
  view?: { onAddNew?: () => void; onEdit: () => void }
  /** A cancelled shipment's list, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: PackingListFormValues
  /** The shipment's details and lines (after a shipment is picked, or the saved record's). */
  info: PackingListFormInfo | null
  errors: string[]
  loadShipments: PackingListOptionLoader
  onValuesChange: (update: ValuesUpdate) => void
  /** A new list's shipment picked: the workspace loads its lines. */
  onShipmentChange: (shipment: PackingListFormValues["shipment"]) => void
  /** The stored list's PDF / Excel (edit mode); left out to hide. */
  onExport?: (kind: "pdf" | "excel") => void
  exporting: boolean
  onDelete?: () => void
  /** Shows the Configuration (R29): the organization's "Packing List" number format. Left out to hide it. */
  configurationCtx?: ApiContext
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}

const FIELD_CLASS = "min-w-0 space-y-0.5"
const FIELD_INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const CELL_INPUT_CLASS = "h-7 w-full min-w-0 rounded-sm px-1.5 text-xs"
const TD_CLASS = "px-2 py-1.5 align-middle text-xs text-slate-700 dark:text-slate-200"
const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")
const NUM_CELL_CLASS = cn(TD_CLASS, "text-right tabular-nums")
const READ_ONLY_FIELD_CLASS =
  "flex h-7 min-w-0 items-center truncate rounded-md border border-slate-200/70 bg-slate-50 px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const LINK_CLASS = "size-3.5 [&>svg]:size-3"
const HEAD_CLASS = "bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400"

const RUNS_GRID_ID = "packing-list-runs"
const LINES_GRID_ID = "packing-list-lines"
const DEFAULT_FORMAT = "PKL-{{GrossSerial}}"

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

function ReadOnlyField({ label, value, wide = false }: { label: string; value: ReactNode; wide?: boolean }) {
  return (
    <div className={cn(FIELD_CLASS, wide && "sm:col-span-2")}>
      <FieldLabel>{label}</FieldLabel>
      <p className={READ_ONLY_FIELD_CLASS} title={typeof value === "string" ? value : undefined}>{value || "-"}</p>
    </div>
  )
}

type RunNumberKey = "cartonFrom" | "cartonTo" | "lengthCm" | "widthCm" | "heightCm" | "netWeightPerCarton" | "grossWeightPerCarton"

const kg = (value: number | null) => (value == null ? "-" : formatQty(value))
const cbmText = (value: number | null) => (value == null ? "-" : value.toFixed(3))

export function PackingListFormDialog({
  open,
  mode,
  readOnly: lockedByRecord,
  view,
  loading,
  submitting,
  values,
  info,
  errors,
  loadShipments,
  onValuesChange,
  onShipmentChange,
  onExport,
  exporting,
  onDelete,
  configurationCtx,
  onOpenChange,
  onSubmit,
}: PackingListFormDialogProps) {
  const isEdit = mode !== "create"
  // R32: view mode (after a save) shows the stored record as the read-only state does.
  const readOnly = lockedByRecord || Boolean(view)
  const shipmentLines = useMemo(() => info?.lines ?? [], [info])
  const groups = useMemo(() => packingGroups(shipmentLines), [shipmentLines])
  const lines = useMemo(() => linesWithPacked(shipmentLines, values.cartons, groups), [groups, shipmentLines, values.cartons])
  const figures = values.cartons.map(runFigures)
  const totals = {
    cartons: figures.reduce((sum, item) => sum + item.cartons, 0),
    pieces: figures.reduce((sum, item) => sum + item.pieces, 0),
    net: sumKnown(figures.map((item) => item.net)),
    gross: sumKnown(figures.map((item) => item.gross)),
    cbm: sumKnown(figures.map((item) => item.cbm)),
  }
  const shipmentPieces = shipmentLines.reduce((sum, line) => sum + line.shipmentQty, 0)
  const loose = lines.reduce((sum, line) => sum + Math.max(line.balanceQty, 0), 0)
  const groupOptions = groups.map((group) => ({ value: group.key, label: groupLabel(group) }))

  function update<K extends keyof PackingListFormValues>(key: K, value: PackingListFormValues[K]) {
    onValuesChange((current) => ({ ...current, [key]: value }))
  }

  function updateRun(key: string, patch: Partial<CartonRunValues>) {
    onValuesChange((current) => ({
      ...current,
      cartons: current.cartons.map((run) => (run.key === key ? { ...run, ...patch } : run)),
    }))
  }

  function setRunSize(key: string, sizeId: string, quantity: string) {
    onValuesChange((current) => ({
      ...current,
      cartons: current.cartons.map((run) => (run.key === key ? { ...run, sizes: { ...run.sizes, [sizeId]: quantity } } : run)),
    }))
  }

  function addRun() {
    onValuesChange((current) => ({ ...current, cartons: [...current.cartons, emptyRun(current.cartons.at(-1))] }))
  }

  function removeRun(key: string) {
    onValuesChange((current) => ({ ...current, cartons: current.cartons.filter((run) => run.key !== key) }))
  }

  const title = !isEdit ? "New packing list" : readOnly ? `Packing list ${info?.packingListNo ?? ""}` : `Edit packing list ${info?.packingListNo ?? ""}`
  const description = !isEdit
    ? "শিপমেন্ট বেছে নিন, তারপর কার্টনের রান যোগ করুন: কার্টন নম্বর (যেমন 1–40), PO / স্টাইল / কালার, আর প্রতি কার্টনে কোন সাইজ কত পিস (এক সাইজ = Solid, একাধিক = Assorted)। মোট কার্টন, ওজন ও CBM সেভ করলে শিপমেন্টের Cargo-তে বসে যাবে।"
    : readOnly
      ? "এই প্যাকিং লিস্টটি শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : "কার্টনের রান বদলান; শিপমেন্টের প্রতিটি লাইনের যত পিস আছে তার বেশি প্যাক করা যাবে না। সেভ করলে শিপমেন্টের Cargo (কার্টন, ওজন, CBM) নতুন মোট অনুযায়ী বদলাবে।"

  const runColumns: AppGridColumn[] = [
    { id: "sl", width: 40 },
    { id: "from", width: 70 },
    { id: "to", width: 70 },
    { id: "ctns", width: 56 },
    { id: "group", width: 220 },
    { id: "sizes", width: 260 },
    { id: "perCtn", width: 64 },
    { id: "pcs", width: 76 },
    { id: "l", width: 60 },
    { id: "w", width: 60 },
    { id: "h", width: 60 },
    { id: "nw", width: 70 },
    { id: "gw", width: 70 },
    { id: "cbm", width: 70 },
    { id: "remarks", width: 160 },
    ...(readOnly ? [] : [{ id: "actions", width: 36, resizable: false }]),
  ]

  const lineColumns: AppGridColumn[] = [
    { id: "job", width: 110 },
    { id: "po", width: 120 },
    { id: "style", width: 120 },
    { id: "color", width: 120 },
    { id: "size", width: 70 },
    { id: "shipment", width: 90 },
    { id: "packed", width: 90 },
    { id: "balance", width: 90 },
  ]

  function numberCell(run: CartonRunValues, key: RunNumberKey, row: number, column: number) {
    return readOnly ? (
      <td className={NUM_CELL_CLASS}>{run[key] || "-"}</td>
    ) : (
      <td className="px-1 py-1">
        <Input
          value={run[key]}
          inputMode={key === "cartonFrom" || key === "cartonTo" ? "numeric" : "decimal"}
          {...appGridCell(RUNS_GRID_ID, row, column)}
          onChange={(event) => updateRun(run.key, { [key]: event.target.value })}
          className={cn(CELL_INPUT_CLASS, "text-right")}
        />
      </td>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-xl border-slate-200/70 bg-slate-50 p-0 shadow-2xl sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-2rem)] sm:rounded-lg 2xl:w-[min(1400px,calc(100vw-4rem))] 2xl:max-w-[min(1400px,calc(100vw-4rem))] dark:border-white/10 dark:bg-[#080a14]">
        <form
          className="grid h-full max-h-[95dvh] min-h-0 w-full max-w-full min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-h-[calc(100vh-2rem)]"
          onSubmit={(event) => {
            event.preventDefault()
            if (!readOnly) onSubmit()
          }}
        >
          {/* Header bar: stays put while the body scrolls (R16). */}
          <div className="border-b border-slate-200/70 bg-white/80 py-1 pr-10 pl-6 dark:border-white/10 dark:bg-[#0a0d19]/95">
            <DialogHeader className="gap-0.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <DialogTitle className="min-w-0 flex flex-wrap items-center gap-2">
                  {title}
                  {info && values.cartons.length > 0 ? (
                    loose === 0 ? (
                      <Badge variant="outline" className="rounded-full border-emerald-200 bg-emerald-50 px-2 py-0 text-[11px] text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                        All packed
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="rounded-full border-amber-200 bg-amber-50 px-2 py-0 text-[11px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
                        {formatQty(loose)} pcs not packed
                      </Badge>
                    )
                  ) : null}
                </DialogTitle>
                {/* R29: the Configuration popover as an icon beside the title on mobile; the footer holds it from sm up. */}
                {configurationCtx ? (
                  <DocumentNumberFormatPopover
                    placement="header"
                    ctx={configurationCtx}
                    pageName="Packing List"
                    title="Packing list number format (for the whole organization)"
                    defaultFormat={DEFAULT_FORMAT}
                  />
                ) : null}
              </div>
              <DialogDescription>{view && !lockedByRecord ? APP_RECORD_VIEW_DESCRIPTION : description}</DialogDescription>
            </DialogHeader>
            {errors.length > 0 ? (
              <div className="mt-2 mb-1 max-h-28 overflow-y-auto rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                <p className="font-medium">Please fix the following:</p>
                <ul className="mt-1 space-y-1">
                  {errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <ScrollArea
            className="h-full min-h-0 w-full min-w-0 max-w-full overflow-hidden"
            viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
          >
            <div className="w-full max-w-full min-w-0 space-y-2.5 overflow-x-hidden p-2 sm:p-3">
              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-36 rounded-lg" />
                  <Skeleton className="h-64 rounded-lg" />
                  <Skeleton className="h-40 rounded-lg" />
                </div>
              ) : (
                <>
                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                      <CardTitle className="text-sm">Packing List</CardTitle>
                      {isEdit ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {onExport ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={exporting}>
                                  {exporting ? <Loader2 className="size-3 animate-spin" /> : <Download className="size-3" />}
                                  Export
                                  <ChevronDown className="size-3" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-40">
                                <DropdownMenuItem className="text-xs" onSelect={() => onExport("pdf")}>
                                  <FileDown className="size-3.5" />
                                  Export PDF
                                </DropdownMenuItem>
                                <DropdownMenuItem className="text-xs" onSelect={() => onExport("excel")}>
                                  <FileSpreadsheet className="size-3.5" />
                                  Export Excel
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : null}
                          {onDelete ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-red-200 text-red-700 dark:border-red-400/30 dark:text-red-200")}
                              onClick={onDelete}
                            >
                              <Trash2 className="size-3" />
                              Delete
                            </Button>
                          ) : null}
                        </div>
                      ) : null}
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
                      {isEdit ? <ReadOnlyField label="Packing List No" value={info?.packingListNo ?? ""} /> : null}
                      <div className={FIELD_CLASS}>
                        <div className="flex items-center gap-1">
                          <FieldLabel required>Shipment</FieldLabel>
                          <AppListPageLink href="/merchandising/production/orders/shipments" label="shipment" className={LINK_CLASS} />
                        </div>
                        {isEdit || readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{info?.shipmentNo || values.shipment?.label || "-"}</p>
                        ) : (
                          <AppCombobox
                            value={values.shipment}
                            onValueChange={onShipmentChange}
                            loadItems={loadShipments}
                            initialLimit={20}
                            searchLimit={20}
                            placeholder="Search shipment"
                            showClear={Boolean(values.shipment)}
                            inputClassName={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      <div className={FIELD_CLASS}>
                        <FieldLabel required>Packing Date</FieldLabel>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{formatDay(values.packingDate)}</p>
                        ) : (
                          <AppDatePicker value={values.packingDate} required onValueChange={(value) => update("packingDate", value)} className={FIELD_INPUT_CLASS} />
                        )}
                      </div>
                      {info ? (
                        <>
                          <ReadOnlyField label="Company" value={info.companyName} />
                          <ReadOnlyField label="Buyer" value={info.buyerName} />
                          <div className={FIELD_CLASS}>
                            <FieldLabel>Shipment Status</FieldLabel>
                            <div className="flex h-7 items-center">{info.shipmentStatus ? <ShipmentStatusBadge status={info.shipmentStatus} /> : "-"}</div>
                          </div>
                          <ReadOnlyField label="Ex-Factory" value={formatDay(info.exFactory)} />
                          <ReadOnlyField label="Route" value={info.route} />
                          <ReadOnlyField label="Vessel · Container · B/L" value={info.vessel} wide />
                        </>
                      ) : null}
                      <div className={cn(FIELD_CLASS, "sm:col-span-2 xl:col-span-4")}>
                        <FieldLabel>Remarks</FieldLabel>
                        {readOnly ? (
                          <p className="text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.remarks || "-"}</p>
                        ) : (
                          <Textarea rows={2} maxLength={1000} value={values.remarks} onChange={(event) => update("remarks", event.target.value)} className="min-h-14 text-xs" />
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-sm">Carton Runs</CardTitle>
                        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{formatQty(totals.cartons)} ctns</Badge>
                        <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">
                          {formatQty(totals.pieces)} / {formatQty(shipmentPieces)} pcs
                        </Badge>
                      </div>
                      {readOnly ? null : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={APP_FORM_SECTION_BUTTON_CLASS}
                          disabled={groups.length === 0}
                          title={groups.length ? undefined : "Pick the shipment first"}
                          onClick={addRun}
                        >
                          <Plus className="size-3" />
                          Add carton run
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-2 px-3 py-3 sm:px-4">
                      {values.cartons.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                          {groups.length ? "No cartons yet. Use Add carton run for each range of cartons packed alike." : "Pick the shipment, then add the carton runs."}
                        </div>
                      ) : (
                        <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                          <AppGridTable gridId={RUNS_GRID_ID} columns={runColumns} className="text-left text-xs">
                            <thead className={HEAD_CLASS}>
                              <tr>
                                <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                                <AppGridTh column="from" className="px-2 py-2 text-right">Ctn From *</AppGridTh>
                                <AppGridTh column="to" className="px-2 py-2 text-right">Ctn To *</AppGridTh>
                                <AppGridTh column="ctns" className="px-2 py-2 text-right">Ctns</AppGridTh>
                                <AppGridTh column="group" className="px-2 py-2">PO / Style / Colour *</AppGridTh>
                                <AppGridTh column="sizes" className="px-2 py-2" title="Pieces per carton of each size">Size ratio (pcs / ctn) *</AppGridTh>
                                <AppGridTh column="perCtn" className="px-2 py-2 text-right">Pcs/Ctn</AppGridTh>
                                <AppGridTh column="pcs" className="px-2 py-2 text-right">Total Pcs</AppGridTh>
                                <AppGridTh column="l" className="px-2 py-2 text-right">L cm</AppGridTh>
                                <AppGridTh column="w" className="px-2 py-2 text-right">W cm</AppGridTh>
                                <AppGridTh column="h" className="px-2 py-2 text-right">H cm</AppGridTh>
                                <AppGridTh column="nw" className="px-2 py-2 text-right" title="Net weight of one carton">N.W./Ctn</AppGridTh>
                                <AppGridTh column="gw" className="px-2 py-2 text-right" title="Gross weight of one carton">G.W./Ctn</AppGridTh>
                                <AppGridTh column="cbm" className="px-2 py-2 text-right">CBM</AppGridTh>
                                <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                                {readOnly ? null : (
                                  <AppGridTh column="actions" className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-slate-50 px-0.5 py-2 dark:border-white/10 dark:bg-[#0d1020]">
                                    <span className="sr-only">Actions</span>
                                  </AppGridTh>
                                )}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                              {values.cartons.map((run, index) => {
                                const figure = figures[index]
                                const group = groups.find((item) => item.key === run.groupKey)
                                return (
                                  <tr key={run.key} className="bg-white align-top dark:bg-transparent">
                                    <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                                    {numberCell(run, "cartonFrom", index, 0)}
                                    {numberCell(run, "cartonTo", index, 1)}
                                    <td className={NUM_CELL_CLASS}>{formatQty(figure.cartons)}</td>
                                    {readOnly ? (
                                      <td className={TEXT_CELL_CLASS} title={group ? groupLabel(group) : undefined}>{group ? groupLabel(group) : "-"}</td>
                                    ) : (
                                      <td className="px-1 py-1">
                                        <AppSelect
                                          value={run.groupKey}
                                          onValueChange={(next) => updateRun(run.key, { groupKey: next, sizes: next === run.groupKey ? run.sizes : {} })}
                                          options={groupOptions}
                                          placeholder="Pick PO / style / colour"
                                          triggerClassName="h-7 text-xs"
                                        />
                                      </td>
                                    )}
                                    <td className="px-1 py-1">
                                      {group ? (
                                        <div className="flex flex-wrap gap-1">
                                          {group.sizes.map((size) =>
                                            readOnly ? (
                                              run.sizes[size.sizeId] ? (
                                                <span key={size.sizeId} className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] dark:border-white/10">
                                                  {size.sizeName} {run.sizes[size.sizeId]}
                                                </span>
                                              ) : null
                                            ) : (
                                              <label key={size.sizeId} className="flex items-center gap-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                                {size.sizeName}
                                                <Input
                                                  value={run.sizes[size.sizeId] ?? ""}
                                                  inputMode="numeric"
                                                  aria-label={`${size.sizeName} pieces per carton`}
                                                  onChange={(event) => setRunSize(run.key, size.sizeId, event.target.value)}
                                                  className="h-6 w-11 rounded-sm px-1 text-right text-xs"
                                                />
                                              </label>
                                            ),
                                          )}
                                        </div>
                                      ) : (
                                        <span className="text-[11px] text-slate-400">Pick the PO / style / colour</span>
                                      )}
                                    </td>
                                    <td className={NUM_CELL_CLASS} title={figure.packType}>{formatQty(figure.perCarton)}</td>
                                    <td className={cn(NUM_CELL_CLASS, "font-semibold")}>{formatQty(figure.pieces)}</td>
                                    {numberCell(run, "lengthCm", index, 2)}
                                    {numberCell(run, "widthCm", index, 3)}
                                    {numberCell(run, "heightCm", index, 4)}
                                    {numberCell(run, "netWeightPerCarton", index, 5)}
                                    {numberCell(run, "grossWeightPerCarton", index, 6)}
                                    <td className={NUM_CELL_CLASS}>{cbmText(figure.cbm)}</td>
                                    {readOnly ? (
                                      <td className={TEXT_CELL_CLASS} title={run.remarks}>{run.remarks || "-"}</td>
                                    ) : (
                                      <td className="px-1 py-1">
                                        <Input
                                          value={run.remarks}
                                          maxLength={500}
                                          {...appGridCell(RUNS_GRID_ID, index, 7)}
                                          onChange={(event) => updateRun(run.key, { remarks: event.target.value })}
                                          className={CELL_INPUT_CLASS}
                                        />
                                      </td>
                                    )}
                                    {readOnly ? null : (
                                      <td className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-white px-0.5 py-1 text-center dark:border-white/10 dark:bg-slate-950">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon-sm"
                                          className="size-6 rounded-full text-slate-500 hover:text-red-600"
                                          title="Remove this run"
                                          onClick={() => removeRun(run.key)}
                                        >
                                          <Trash2 className="size-3" />
                                          <span className="sr-only">Remove run</span>
                                        </Button>
                                      </td>
                                    )}
                                  </tr>
                                )
                              })}
                              <tr className="bg-slate-50 font-semibold dark:bg-white/[0.04]">
                                <td className={TD_CLASS} colSpan={3}>Total</td>
                                <td className={NUM_CELL_CLASS}>{formatQty(totals.cartons)}</td>
                                <td className={TD_CLASS} colSpan={3} />
                                <td className={NUM_CELL_CLASS}>{formatQty(totals.pieces)}</td>
                                <td className={TD_CLASS} colSpan={3} />
                                <td className={NUM_CELL_CLASS} title="Total net weight (kg)">{kg(totals.net)}</td>
                                <td className={NUM_CELL_CLASS} title="Total gross weight (kg)">{kg(totals.gross)}</td>
                                <td className={NUM_CELL_CLASS}>{cbmText(totals.cbm)}</td>
                                <td className={TD_CLASS} colSpan={readOnly ? 1 : 2} />
                              </tr>
                            </tbody>
                          </AppGridTable>
                        </div>
                      )}
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        মোট পিস = কার্টন × প্রতি কার্টনের পিস; ওজন প্রতি কার্টনের (kg) × কার্টন; CBM = L × W × H (cm) ÷ 1,000,000 × কার্টন। দুই রানে একই কার্টন নম্বর থাকতে পারবে না।
                      </p>
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-sm">Shipment Lines</CardTitle>
                        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{lines.length} {lines.length === 1 ? "row" : "rows"}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="px-3 py-3 sm:px-4">
                      {lines.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                          Pick the shipment to see its lines.
                        </div>
                      ) : (
                        <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                          <AppGridTable gridId={LINES_GRID_ID} columns={lineColumns} className="text-left text-xs">
                            <thead className={HEAD_CLASS}>
                              <tr>
                                <AppGridTh column="job" className="px-2 py-2">Job</AppGridTh>
                                <AppGridTh column="po" className="px-2 py-2">PO</AppGridTh>
                                <AppGridTh column="style" className="px-2 py-2">Style</AppGridTh>
                                <AppGridTh column="color" className="px-2 py-2">Colour</AppGridTh>
                                <AppGridTh column="size" className="px-2 py-2">Size</AppGridTh>
                                <AppGridTh column="shipment" className="px-2 py-2 text-right">Shipment</AppGridTh>
                                <AppGridTh column="packed" className="px-2 py-2 text-right">Packed</AppGridTh>
                                <AppGridTh column="balance" className="px-2 py-2 text-right">Balance</AppGridTh>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                              {lines.map((line) => (
                                <tr key={[line.jobId, line.poId, line.styleId, line.colorId, line.sizeId].join("|")} className="bg-white dark:bg-transparent">
                                  <td className={TEXT_CELL_CLASS}>{line.jobNo || "-"}</td>
                                  <td className={TEXT_CELL_CLASS}>{line.poNo || "-"}</td>
                                  <td className={TEXT_CELL_CLASS}>{line.styleNo || "-"}</td>
                                  <td className={TEXT_CELL_CLASS}>{line.colorName || "-"}</td>
                                  <td className={TEXT_CELL_CLASS}>{line.sizeName || "-"}</td>
                                  <td className={NUM_CELL_CLASS}>{formatQty(line.shipmentQty)}</td>
                                  <td className={NUM_CELL_CLASS}>{formatQty(line.packedQty)}</td>
                                  <td
                                    className={cn(
                                      NUM_CELL_CLASS,
                                      line.balanceQty < 0 && "font-semibold text-red-700 dark:text-red-300",
                                      line.balanceQty > 0 && "text-amber-700 dark:text-amber-300",
                                    )}
                                    title={line.balanceQty < 0 ? "Packed more than the shipment holds" : line.balanceQty > 0 ? "Not packed yet" : undefined}
                                  >
                                    {formatQty(line.balanceQty)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </AppGridTable>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </>
              )}
            </div>
          </ScrollArea>

          <div className="border-t border-slate-200/70 bg-white/80 px-6 py-2 dark:border-white/10 dark:bg-[#0a0d19]/95">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {configurationCtx ? (
                  <DocumentNumberFormatPopover
                    ctx={configurationCtx}
                    pageName="Packing List"
                    title="Packing list number format (for the whole organization)"
                    defaultFormat={DEFAULT_FORMAT}
                  />
                ) : null}
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className={CANCEL_BUTTON_CLASS}>
                  {readOnly ? "Close" : "Cancel"}
                </Button>
                {view ? (
                  <AppRecordViewActions
                    onAddNew={view.onAddNew}
                    onEdit={view.onEdit}
                    editBlockedReason={lockedByRecord ? description : ""}
                    disabled={loading}
                    addNewClassName={CANCEL_BUTTON_CLASS}
                    editClassName={SAVE_BUTTON_CLASS}
                  />
                ) : readOnly ? null : (
                  <Button type="submit" disabled={loading || submitting} className={SAVE_BUTTON_CLASS}>
                    {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                    {isEdit ? "Update" : "Save"}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
