"use client"

import type { ReactNode } from "react"
import { FileDown, FileSpreadsheet, FileText, ListPlus, Loader2, Send, Trash2 } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import {
  APP_FORM_SECTION_BODY_CLASS,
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
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import {
  DELIVERY_TERMS,
  formatDay,
  formatMoney,
  formatQty,
  lineAmount,
  shipModeLabel,
  WORK_ORDER_SHIP_MODES,
  type WorkOrderFormInfo,
  type WorkOrderFormValues,
  type WorkOrderLineFormValues,
} from "../work-order.types"
import { WorkOrderStatusBadge } from "./active-work-orders-section"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

type WorkOrderFormDialogProps = {
  open: boolean
  mode: "create" | "edit"
  /** A cancelled work order, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  loadingLines: boolean
  values: WorkOrderFormValues
  /** The saved record's number, status and links (edit mode). */
  info: WorkOrderFormInfo | null
  errors: string[]
  selectedPlacement: AppComboboxOption | null
  loadPlacementOptions: Loader
  /** Picks a placement (create mode): the workspace loads its draft lines. */
  onPlacementChange: (option: AppComboboxOption | null) => void
  onValuesChange: (values: WorkOrderFormValues) => void
  /** Adds the placement's lines that are not in the form yet, with the quantity left on them. */
  onAddLines: () => void
  onIssue?: () => void
  issuing: boolean
  onDownload?: (kind: "pdf" | "excel") => void
  downloading: "pdf" | "excel" | null
  /** The footer's left side: the number format's Configuration (R29). */
  footerStart?: ReactNode
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}

// R28: every column resizes; default widths in px. Row actions are pinned and not resizable.
const LINE_COLUMNS: AppGridColumn[] = [
  { id: "po", width: 120 },
  { id: "style", width: 150 },
  { id: "color", width: 100 },
  { id: "size", width: 70 },
  { id: "placed", width: 80 },
  { id: "available", width: 85 },
  { id: "qty", width: 90 },
  { id: "unitPrice", width: 90 },
  { id: "cm", width: 85 },
  { id: "ship", width: 130 },
  { id: "remarks", width: 150 },
  { id: "amount", width: 100 },
  { id: "actions", width: 36, resizable: false },
]

// The editable columns are a keyboard grid (R24): Enter / Shift+Enter move down / up, Tab / Shift+Tab across.
const GRID_ID = "work-order-lines"
const GRID_COLUMNS = { quantity: 0, unitPrice: 1, cmPerDzn: 2, shipmentDate: 3, remarks: 4 } as const

const FIELD_CLASS = "min-w-0 space-y-0.5"
const FIELD_INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const CELL_INPUT_CLASS = "h-7 w-full min-w-0 rounded-sm px-1.5 text-xs"
const TD_CLASS = "px-2 py-1.5 align-middle text-xs text-slate-700 dark:text-slate-200"
const NUM_CELL_CLASS = cn(TD_CLASS, "text-right tabular-nums")
const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")
const NONE_VALUE = "__none__"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className={FIELD_CLASS}>
      <FieldLabel>{label}</FieldLabel>
      <p className="flex h-7 min-w-0 items-center truncate rounded-md border border-slate-200/70 bg-slate-50 px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200" title={value}>
        {value || "-"}
      </p>
    </div>
  )
}

export function WorkOrderFormDialog({
  open,
  mode,
  readOnly,
  loading,
  submitting,
  loadingLines,
  values,
  info,
  errors,
  selectedPlacement,
  loadPlacementOptions,
  onPlacementChange,
  onValuesChange,
  onAddLines,
  onIssue,
  issuing,
  onDownload,
  downloading,
  footerStart,
  onOpenChange,
  onSubmit,
}: WorkOrderFormDialogProps) {
  const isEdit = mode === "edit"
  const isRevision = isEdit && (info?.status === "ISSUED" || info?.status === "ACKNOWLEDGED")
  const totalQuantity = values.lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0)
  const totalAmount = values.lines.reduce((sum, line) => sum + lineAmount(line), 0)

  function update<K extends keyof WorkOrderFormValues>(key: K, value: WorkOrderFormValues[K]) {
    onValuesChange({ ...values, [key]: value })
  }

  function updateLine(key: string, patch: Partial<WorkOrderLineFormValues>) {
    onValuesChange({ ...values, lines: values.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) })
  }

  function removeLine(key: string) {
    onValuesChange({ ...values, lines: values.lines.filter((line) => line.key !== key) })
  }

  const title = !isEdit ? "New work order" : readOnly ? `Work order ${info?.woNo ?? ""}` : `Edit work order ${info?.woNo ?? ""}`
  const description = !isEdit
    ? "একটি অর্ডার প্লেসমেন্ট বেছে নিন; যে লাইনগুলোর পরিমাণ বাকি আছে সেগুলো ফ্যাক্টরির FOB, CM ও শিপমেন্ট তারিখসহ চলে আসবে।"
    : readOnly
      ? "এই ওয়ার্ক অর্ডারটি শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : isRevision
        ? "ইস্যু করা ওয়ার্ক অর্ডার সেভ করলে নতুন রিভিশন হয় এবং এটি আবার ইস্যু হয়; Revision Reason লিখতে হবে।"
        : "লাইনের পরিমাণ, দাম ও শর্তাবলি পরিবর্তন করুন। ইস্যু করার আগে ড্রাফট যতবার খুশি সেভ করা যায়।"

  function textField(key: "paymentTerms" | "portOfLoading" | "finalDestination", label: string, maxLength: number) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly ? (
          <p className="flex h-7 items-center truncate text-xs text-slate-700 dark:text-slate-200">{values[key] || "-"}</p>
        ) : (
          <Input value={values[key]} maxLength={maxLength} onChange={(event) => update(key, event.target.value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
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
              <DialogTitle className="flex flex-wrap items-center gap-2">
                {title}
                {info ? <WorkOrderStatusBadge record={{ status: info.status, revisionNo: info.revisionNo }} /> : null}
              </DialogTitle>
              <DialogDescription>{description}</DialogDescription>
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
            className="h-full min-h-0 min-w-0 max-w-full overflow-hidden"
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
                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                      <CardTitle className="text-sm">Order</CardTitle>
                      {isEdit ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {onIssue ? (
                            <Button type="button" variant="outline" size="sm" className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-blue-200 text-blue-700 dark:border-blue-400/30 dark:text-blue-200")} disabled={issuing || submitting} onClick={onIssue}>
                              {issuing ? <Loader2 className="size-3 animate-spin" /> : <Send className="size-3" />}
                              Issue
                            </Button>
                          ) : null}
                          {onDownload ? (
                            <>
                              <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={downloading != null} onClick={() => onDownload("pdf")}>
                                {downloading === "pdf" ? <Loader2 className="size-3 animate-spin" /> : <FileDown className="size-3" />}
                                PDF
                              </Button>
                              <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={downloading != null} onClick={() => onDownload("excel")}>
                                {downloading === "excel" ? <Loader2 className="size-3 animate-spin" /> : <FileSpreadsheet className="size-3" />}
                                Excel
                              </Button>
                            </>
                          ) : null}
                        </div>
                      ) : null}
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:px-4 md:grid-cols-2 xl:grid-cols-4">
                      {isEdit ? (
                        <>
                          <ReadOnlyField label="WO No" value={info?.woNo ?? ""} />
                          <ReadOnlyField label="Job" value={info?.jobNo ?? ""} />
                          <ReadOnlyField label="Factory" value={info?.factory ?? ""} />
                          <ReadOnlyField label="Buyer" value={info?.buyer ?? ""} />
                          <ReadOnlyField label="Currency" value={info?.currency ?? ""} />
                        </>
                      ) : (
                        <div className={cn(FIELD_CLASS, "md:col-span-2")}>
                          <div className="flex items-center gap-1">
                            <FieldLabel required>Order Placement</FieldLabel>
                            <AppListPageLink href="/merchandising/production/orders/order-placement" label="order placement" className="size-3.5 [&>svg]:size-3" />
                          </div>
                          <AppCombobox
                            value={selectedPlacement}
                            onValueChange={onPlacementChange}
                            loadItems={loadPlacementOptions}
                            placeholder="Search by job, buyer or factory"
                            emptyMessage="No order placement in the selected factory."
                            disabled={loadingLines}
                            loading={loadingLines}
                            showClear={Boolean(values.orderPlacementId)}
                            inputClassName={FIELD_INPUT_CLASS}
                          />
                        </div>
                      )}
                      <div className={FIELD_CLASS}>
                        <FieldLabel required>WO Date</FieldLabel>
                        {readOnly ? (
                          <p className="flex h-7 items-center text-xs">{formatDay(values.woDate)}</p>
                        ) : (
                          <AppDatePicker value={values.woDate} onValueChange={(woDate) => update("woDate", woDate)} required className={FIELD_INPUT_CLASS} />
                        )}
                      </div>
                      {isRevision && !readOnly ? (
                        <div className={cn(FIELD_CLASS, "md:col-span-2 xl:col-span-4")}>
                          <FieldLabel required>Revision Reason</FieldLabel>
                          <Input
                            value={values.revisionReason}
                            maxLength={1000}
                            placeholder="What changed and why"
                            onChange={(event) => update("revisionReason", event.target.value)}
                            className={FIELD_INPUT_CLASS}
                          />
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            সেভ করলে Rev. নম্বর এক বাড়বে, ফ্যাক্টরির acknowledgement মুছে যাবে এবং ওয়ার্ক অর্ডারটি আবার ইস্যু হবে।
                          </p>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <div className="flex items-center gap-3">
                        <CardTitle className="text-sm">Lines</CardTitle>
                        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{values.lines.length} rows</Badge>
                      </div>
                      {!readOnly && values.orderPlacementId ? (
                        <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={loadingLines} onClick={onAddLines}>
                          {loadingLines ? <Loader2 className="size-3 animate-spin" /> : <ListPlus className="size-3" />}
                          Add remaining lines
                        </Button>
                      ) : null}
                    </CardHeader>
                    <CardContent className="space-y-2 px-3 py-3 sm:px-4">
                      {loadingLines && values.lines.length === 0 ? (
                        <Skeleton className="h-48 rounded-lg" />
                      ) : values.lines.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                          {values.orderPlacementId ? "No line of this placement has quantity left." : "Select an order placement to load its lines."}
                        </div>
                      ) : (
                        <>
                          <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                            <AppGridTable gridId="work-order-lines" columns={readOnly ? LINE_COLUMNS.filter((column) => column.id !== "actions") : LINE_COLUMNS} className="text-left text-xs">
                              <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                                <tr>
                                  <AppGridTh column="po" className="px-2 py-2">PO</AppGridTh>
                                  <AppGridTh column="style" className="px-2 py-2">Style</AppGridTh>
                                  <AppGridTh column="color" className="px-2 py-2">Color</AppGridTh>
                                  <AppGridTh column="size" className="px-2 py-2">Size</AppGridTh>
                                  <AppGridTh column="placed" className="px-2 py-2 text-right">Placed</AppGridTh>
                                  <AppGridTh column="available" className="px-2 py-2 text-right" title="Placed quantity less what other work orders hold">Available</AppGridTh>
                                  <AppGridTh column="qty" className="px-2 py-2 text-right">Qty</AppGridTh>
                                  <AppGridTh column="unitPrice" className="px-2 py-2 text-right">Unit Price</AppGridTh>
                                  <AppGridTh column="cm" className="px-2 py-2 text-right">CM/Dzn</AppGridTh>
                                  <AppGridTh column="ship" className="px-2 py-2">Ship Date</AppGridTh>
                                  <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                                  <AppGridTh column="amount" className="px-2 py-2 text-right" title="Amount = Qty x Unit Price">Amount</AppGridTh>
                                  {readOnly ? null : (
                                    <AppGridTh column="actions" className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-slate-50 px-0.5 py-2 dark:border-white/10 dark:bg-[#0d1020]">
                                      <span className="sr-only">Actions</span>
                                    </AppGridTh>
                                  )}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                                {values.lines.map((line, index) => {
                                  const over = (Number(line.quantity) || 0) > line.availableQuantity
                                  return (
                                    <tr key={line.key} className="bg-white dark:bg-transparent">
                                      <td className={TEXT_CELL_CLASS} title={line.poNo}>{line.poNo || "-"}</td>
                                      <td className={TEXT_CELL_CLASS} title={line.style}>{line.style || "-"}</td>
                                      <td className={TEXT_CELL_CLASS} title={line.color}>{line.color || "-"}</td>
                                      <td className={TEXT_CELL_CLASS} title={line.size}>{line.size || "-"}</td>
                                      <td className={NUM_CELL_CLASS}>{formatQty(line.placedQuantity)}</td>
                                      <td className={cn(NUM_CELL_CLASS, over && "text-red-600 dark:text-red-300")}>{formatQty(line.availableQuantity)}</td>
                                      {readOnly ? (
                                        <>
                                          <td className={NUM_CELL_CLASS}>{formatQty(Number(line.quantity))}</td>
                                          <td className={NUM_CELL_CLASS}>{line.unitPrice}</td>
                                          <td className={NUM_CELL_CLASS}>{line.cmPerDzn}</td>
                                          <td className={TEXT_CELL_CLASS}>{formatDay(line.shipmentDate)}</td>
                                          <td className={TEXT_CELL_CLASS} title={line.remarks}>{line.remarks || "-"}</td>
                                        </>
                                      ) : (
                                        <>
                                          <td className="px-1 py-1 align-middle">
                                            <Input
                                              value={line.quantity}
                                              inputMode="decimal"
                                              {...appGridCell(GRID_ID, index, GRID_COLUMNS.quantity)}
                                              onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                                              aria-invalid={over || undefined}
                                              title={over ? `More than the ${formatQty(line.availableQuantity)} available` : undefined}
                                              className={cn(CELL_INPUT_CLASS, "text-right", over && "border-red-400 text-red-700 dark:text-red-300")}
                                            />
                                          </td>
                                          <td className="px-1 py-1 align-middle">
                                            <Input value={line.unitPrice} inputMode="decimal" {...appGridCell(GRID_ID, index, GRID_COLUMNS.unitPrice)} onChange={(event) => updateLine(line.key, { unitPrice: event.target.value })} className={cn(CELL_INPUT_CLASS, "text-right")} />
                                          </td>
                                          <td className="px-1 py-1 align-middle">
                                            <Input value={line.cmPerDzn} inputMode="decimal" {...appGridCell(GRID_ID, index, GRID_COLUMNS.cmPerDzn)} onChange={(event) => updateLine(line.key, { cmPerDzn: event.target.value })} className={cn(CELL_INPUT_CLASS, "text-right")} />
                                          </td>
                                          <td className="px-1 py-1 align-middle">
                                            <AppDatePicker value={line.shipmentDate} {...appGridCell(GRID_ID, index, GRID_COLUMNS.shipmentDate)} onValueChange={(shipmentDate) => updateLine(line.key, { shipmentDate })} className={CELL_INPUT_CLASS} />
                                          </td>
                                          <td className="px-1 py-1 align-middle">
                                            <Input value={line.remarks} maxLength={1000} {...appGridCell(GRID_ID, index, GRID_COLUMNS.remarks)} onChange={(event) => updateLine(line.key, { remarks: event.target.value })} className={CELL_INPUT_CLASS} />
                                          </td>
                                        </>
                                      )}
                                      <td className={NUM_CELL_CLASS}>{formatMoney(lineAmount(line))}</td>
                                      {readOnly ? null : (
                                        <td className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-white px-0.5 py-1 text-center dark:border-white/10 dark:bg-slate-950">
                                          <Button type="button" variant="ghost" size="icon-sm" className="size-6 rounded-full text-slate-500 hover:text-red-600" title="Remove this line" onClick={() => removeLine(line.key)}>
                                            <Trash2 className="size-3" />
                                            <span className="sr-only">Remove line</span>
                                          </Button>
                                        </td>
                                      )}
                                    </tr>
                                  )
                                })}
                              </tbody>
                            </AppGridTable>
                          </div>
                          {readOnly ? null : (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Qty প্লেসমেন্ট লাইনের Available পরিমাণের বেশি হতে পারবে না। Enter নিচের সারিতে, Tab পরের ঘরে যায়; বাদ দেওয়া লাইন Add remaining lines দিয়ে আবার আনা যায়।
                            </p>
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                      <CardTitle className="text-sm">Terms</CardTitle>
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-3 sm:px-4 md:grid-cols-2 xl:grid-cols-4">
                      <div className={FIELD_CLASS}>
                        <FieldLabel>Delivery Terms</FieldLabel>
                        {readOnly ? (
                          <p className="flex h-7 items-center text-xs">{values.deliveryTerms || "-"}</p>
                        ) : (
                          <AppSelect
                            value={values.deliveryTerms || NONE_VALUE}
                            onValueChange={(value) => update("deliveryTerms", value === NONE_VALUE ? "" : value)}
                            options={[
                              { value: NONE_VALUE, label: "None" },
                              ...[...DELIVERY_TERMS, ...(values.deliveryTerms && !DELIVERY_TERMS.includes(values.deliveryTerms as (typeof DELIVERY_TERMS)[number]) ? [values.deliveryTerms] : [])].map((term) => ({ value: term, label: term })),
                            ]}
                          />
                        )}
                      </div>
                      <div className={FIELD_CLASS}>
                        <FieldLabel>Ship Mode</FieldLabel>
                        {readOnly ? (
                          <p className="flex h-7 items-center text-xs">{shipModeLabel(values.shipMode) || "-"}</p>
                        ) : (
                          <AppSelect
                            value={values.shipMode || NONE_VALUE}
                            onValueChange={(value) => update("shipMode", value === NONE_VALUE ? "" : value)}
                            options={[{ value: NONE_VALUE, label: "None" }, ...WORK_ORDER_SHIP_MODES.map((mode) => ({ value: mode.value, label: mode.label }))]}
                          />
                        )}
                      </div>
                      {textField("portOfLoading", "Port of Loading", 100)}
                      {textField("finalDestination", "Final Destination", 100)}
                      <div className={cn(FIELD_CLASS, "md:col-span-2 xl:col-span-4")}>{textField("paymentTerms", "Payment Terms", 200)}</div>
                      <div className={cn(FIELD_CLASS, "md:col-span-2")}>
                        <FieldLabel>Terms and Conditions</FieldLabel>
                        {readOnly ? (
                          <p className="text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.termsAndConditions || "-"}</p>
                        ) : (
                          <Textarea rows={4} maxLength={4000} value={values.termsAndConditions} onChange={(event) => update("termsAndConditions", event.target.value)} className="min-h-20 text-xs" />
                        )}
                      </div>
                      <div className={cn(FIELD_CLASS, "md:col-span-2")}>
                        <FieldLabel>Remarks</FieldLabel>
                        {readOnly ? (
                          <p className="text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.remarks || "-"}</p>
                        ) : (
                          <Textarea rows={4} maxLength={1000} value={values.remarks} onChange={(event) => update("remarks", event.target.value)} className="min-h-20 text-xs" />
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {isEdit && info ? (
                    <Card className={APP_FORM_SECTION_CARD_CLASS}>
                      <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                        <CardTitle className="text-sm">Status and Revisions</CardTitle>
                      </CardHeader>
                      <CardContent className={cn(APP_FORM_SECTION_BODY_CLASS, "space-y-2")}>
                        <div className="grid gap-x-3 gap-y-1.5 md:grid-cols-3">
                          <ReadOnlyField label="Issued" value={info.issuedDate} />
                          <ReadOnlyField label="Acknowledged" value={info.acknowledged} />
                          {info.cancelled ? <ReadOnlyField label="Cancelled" value={info.cancelled} /> : null}
                        </div>
                        {info.revisions.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-slate-400">No revisions yet.</p>
                        ) : (
                          <ul className="divide-y divide-slate-200/70 rounded-lg border border-slate-200/70 text-xs dark:divide-white/10 dark:border-white/10">
                            {info.revisions.map((revision) => (
                              <li key={revision.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-1.5">
                                <span className="font-semibold text-slate-900 dark:text-slate-100">Rev. {revision.revisionNo}</span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  {formatDay(revision.createdDate)}
                                  {revision.createdByName ? ` · ${revision.createdByName}` : ""}
                                </span>
                                <span className="min-w-0 flex-1 text-slate-700 dark:text-slate-200">{revision.reason}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </CardContent>
                    </Card>
                  ) : null}
                </>
              )}
            </div>
          </ScrollArea>

          <div className="border-t border-slate-200/70 bg-white/80 px-6 py-2 dark:border-white/10 dark:bg-[#0a0d19]/95">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {footerStart}
                <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">Qty {formatQty(totalQuantity)}</Badge>
                <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
                  Amount {formatMoney(totalAmount)} {info?.currency ?? ""}
                </Badge>
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className={CANCEL_BUTTON_CLASS}>
                  {readOnly ? "Close" : "Cancel"}
                </Button>
                {readOnly ? null : (
                  <Button type="submit" disabled={loading || submitting || loadingLines} className={cn(SAVE_BUTTON_CLASS, "sm:w-20")}>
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
