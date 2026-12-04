"use client"

// The fabric costing of one details row (desktop frmImportFabricCosting). Yarns with their req qty per kg of
// fabric and price, the common processes (rate and wastage per kg fabric), and per-yarn extra processes;
// every total recalculates as it is typed. Load a costing from another row of this costing (This costing)
// or from any GMT costing of the organization (Other costings). Set writes it onto the row, whose item price
// then follows the fabric cost.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ChevronDown, ChevronRight, Loader2, Plus, Search, Settings2, Trash2 } from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import { FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import {
  APP_GRID_HEADER_CELL_CLASS,
  useAppGridColumnWidths,
  type AppGridColumn,
} from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

import {
  copyFabricCost,
  emptyFabricCost,
  emptyProcess,
  emptyYarn,
  emptyYarnProcess,
  fabricWastagePercent,
  recalcFabricCost,
  thisCostingItems,
  type ProcessGroups,
} from "../gmt-costing.calc"
import { loadMaterialOptions, loadProcessScopeOptions, searchFabricCosts, type ApiContext } from "../gmt-costing.api"
import { useGmtCostingOrganizationSettings } from "../gmt-costing.settings"
import type {
  CostScope,
  FabricCostSearchItem,
  GmtCostingDetail,
  GmtFabricCost,
  GmtFabricCostProcess,
  GmtFabricCostYarn,
  GmtFabricCostYarnProcess,
} from "../gmt-costing.types"
import {
  CANCEL_BUTTON_CLASS,
  CELL_INPUT_CLASS,
  DIALOG_FOOTER_CLASS,
  DIALOG_HEADER_CLASS,
  LookupCombobox,
  NumInput,
  SAVE_BUTTON_CLASS,
  SECTION_BODY_CLASS,
  SECTION_CARD_CLASS,
  SECTION_HEADER_CLASS,
  SettingText,
  TD_CLASS,
  TH_CLASS,
  formatNumber,
} from "./gmt-ui"

type Load = (params: AppComboboxLoadParams) => Promise<{ items: AppComboboxOption[]; hasNextPage: boolean }>

// R28: every column resizes (the expand toggle and the row actions excepted); default widths in px.
const YARN_COLUMNS: AppGridColumn[] = [
  { id: "toggle", width: 32, resizable: false },
  { id: "yarn", width: 240 },
  { id: "reqQty", width: 104 },
  { id: "rawPrice", width: 104 },
  { id: "importCharge", width: 104 },
  { id: "totalPrice", width: 104 },
  { id: "totalQty", width: 112 },
  { id: "greyQty", width: 96 },
  { id: "dyedQty", width: 96 },
  { id: "color", width: 176 },
  { id: "strip", width: 128 },
  { id: "pricePerKgFabric", width: 112 },
  { id: "actions", width: 32, resizable: false },
]
const PROCESS_COLUMNS: AppGridColumn[] = [
  { id: "process", width: 240 },
  { id: "rate", width: 144 },
  { id: "wastage", width: 128 },
  { id: "actions", width: 32, resizable: false },
]

// R22: the row actions column is narrow, has no heading text and is pinned right at every width.
const PINNED_HEAD_CLASS = "sticky right-0 z-10 border-l border-slate-200/70 bg-slate-50 px-0.5 dark:border-white/10 dark:bg-[#17131d]"
const PINNED_CELL_CLASS = "sticky right-0 z-[1] border-l border-slate-200/70 bg-white px-0.5 text-center dark:border-white/10 dark:bg-[#17131d]"
const TABLE_WRAP_CLASS = "w-full max-w-full min-w-0 overflow-x-auto rounded-md border border-slate-200/70 dark:border-white/10"
const HEAD_ROW_CLASS = "border-b bg-slate-50 dark:bg-white/5"
const LINK_CLASS = "size-3.5 [&>svg]:size-3"
// a cell nobody types into (a calculated value, or any cell when the dialog is read-only) is plain text, not a box
const NUM_CELL_CLASS = cn(TD_CLASS, "text-right tabular-nums")
const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")

const YARN_GRID = "gmt-fabric-yarns"

export function GmtFabricCostDialog({
  ctx,
  row,
  rows,
  readOnly,
  scopes,
  groups,
  isForward,
  initialSearch,
  loadColors,
  onSet,
  onClose,
}: {
  ctx: ApiContext
  row: GmtCostingDetail
  rows: GmtCostingDetail[]
  readOnly: boolean
  scopes: CostScope[]
  groups: ProcessGroups
  isForward: boolean
  /** The Other costings tab starts searching for this (the costing's style no). */
  initialSearch: string
  loadColors: Load
  onSet: (cost: GmtFabricCost | null) => void
  onClose: () => void
}) {
  // recalculated on open, so a saved costing shows the current direction
  const [cost, setCost] = useState<GmtFabricCost>(() => {
    const start = row.FabricCost
      ? { ...row.FabricCost }
      : { ...emptyFabricCost(), fabricId: row.fabricItemId || null, fabricName: row.fabricItemName }
    const result = recalcFabricCost(start.lastYarnDtls, start.lstProcessDtls, groups, isForward)
    return { ...start, lastYarnDtls: result.yarns, totalFabricCost: result.totalFabricCost }
  })
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [tab, setTab] = useState<"this" | "other">("this")
  const yarnGrid = useAppGridColumnWidths("gmt-fabric-yarns", YARN_COLUMNS)

  // Configuration (the organization's page setting, R23: one value for every member, changed by its admins): the Yarn
  // picker lists only these material groups, filtered by the API page by page; a new value reloads the pickers' lists.
  const organizationSettings = useGmtCostingOrganizationSettings(ctx)
  const yarnGroupNames = organizationSettings.fabricCostMaterialGroupNames
  const loadYarns = useCallback((p: AppComboboxLoadParams) => loadMaterialOptions(ctx, p, yarnGroupNames), [ctx, yarnGroupNames])
  const changeYarnGroupNames = (value: string) => {
    organizationSettings
      .saveFabricCostMaterialGroupNames(value)
      .then(() => toast.success(value ? "The Yarn list now shows these material groups only, for everyone in this organization." : "The Yarn list now shows every material, for everyone in this organization."))
      .catch((caught) => toast.error(caught instanceof Error ? caught.message : "Unable to save the configuration."))
  }

  // the Process pickers load their list from the API page by page, searched by name there
  const loadProcesses = useCallback((p: AppComboboxLoadParams) => loadProcessScopeOptions(ctx, p), [ctx])
  const hasProcessScopes = scopes.some((s) => s.isProcessCost)

  /** Every change goes through here: the yarn totals and the fabric cost follow. */
  const commit = useCallback(
    (next: Pick<GmtFabricCost, "lastYarnDtls" | "lstProcessDtls"> & Partial<GmtFabricCost>) => {
      setCost((current) => {
        const merged = { ...current, ...next }
        const result = recalcFabricCost(merged.lastYarnDtls, merged.lstProcessDtls, groups, isForward)
        return { ...merged, lastYarnDtls: result.yarns, totalFabricCost: result.totalFabricCost }
      })
    },
    [groups, isForward],
  )

  const yarns = cost.lastYarnDtls
  const processes = cost.lstProcessDtls
  const setYarns = (next: GmtFabricCostYarn[]) => commit({ lastYarnDtls: next, lstProcessDtls: processes })
  const setProcesses = (next: GmtFabricCostProcess[]) => commit({ lastYarnDtls: yarns, lstProcessDtls: next })
  const patchYarn = (clientId: string, change: Partial<GmtFabricCostYarn>) =>
    setYarns(yarns.map((y) => (y.clientId === clientId ? { ...y, ...change } : y)))
  const patchProcess = (clientId: string, change: Partial<GmtFabricCostProcess>) =>
    setProcesses(processes.map((p) => (p.clientId === clientId ? { ...p, ...change } : p)))
  const patchYarnProcess = (yarnId: string, clientId: string, change: Partial<GmtFabricCostYarnProcess>) =>
    setYarns(
      yarns.map((y) =>
        y.clientId === yarnId
          ? { ...y, lstYarnWiseProcessDtls: y.lstYarnWiseProcessDtls.map((p) => (p.clientId === clientId ? { ...p, ...change } : p)) }
          : y,
      ),
    )

  const loadCosting = (source: GmtFabricCost) => {
    const copy = copyFabricCost(source)
    commit({ ...copy, id: cost.id, detailsId: cost.detailsId, fabricId: row.fabricItemId || copy.fabricId, fabricName: row.fabricItemName })
    toast.success("Fabric costing loaded. Set writes it onto the row.")
  }

  const totalRatio = yarns.reduce((s, y) => s + Number(y.yarnReqQtyPerKgFabric || 0), 0)
  const wastage = fabricWastagePercent(yarns, isForward)
  const thisItems = useMemo(() => thisCostingItems(rows, row.clientId), [row.clientId, rows])
  const th = cn(TH_CLASS, APP_GRID_HEADER_CELL_CLASS)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {/* R16: an entry dialog, at most 95% of a phone's height; header and footer stay, the body scrolls. */}
      <DialogContent className="flex h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-[min(1500px,calc(100vw-2rem))] sm:rounded-lg">
        <DialogHeader className={`${DIALOG_HEADER_CLASS} gap-0.5`}>
          <DialogTitle>Fabric costing</DialogTitle>
          <DialogDescription>
            {row.fabricItemName || "Fabric"} {row.gmtPartsName ? `· ${row.gmtPartsName}` : ""} · {isForward ? "forward" : "backward"} wastage
            calculation
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
          {!readOnly ? (
            <aside className="flex max-h-72 w-full min-w-0 shrink-0 flex-col border-b border-slate-200/70 lg:max-h-none lg:w-80 lg:border-r lg:border-b-0 dark:border-white/10">
              <div className="flex gap-1 p-2">
                <Button type="button" size="sm" variant={tab === "this" ? "secondary" : "ghost"} className="min-w-0 flex-1" onClick={() => setTab("this")}>
                  This costing ({thisItems.length})
                </Button>
                <Button type="button" size="sm" variant={tab === "other" ? "secondary" : "ghost"} className="min-w-0 flex-1" onClick={() => setTab("other")}>
                  Other costings
                </Button>
              </div>
              <ScrollArea
                className="min-h-0 w-full min-w-0 max-w-full flex-1"
                viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
              >
                <div className="px-2 pb-2">
                  {tab === "this" ? (
                    thisItems.length === 0 ? (
                      <p className="p-2 text-xs text-slate-500">No other row of this costing has a fabric costing yet.</p>
                    ) : (
                      thisItems.map((item) => (
                        <CostingCard key={item.key} title={item.label} cost={item.cost} onLoad={() => loadCosting(item.cost)} />
                      ))
                    )
                  ) : (
                    <OtherCostings ctx={ctx} initialSearch={initialSearch} onLoad={loadCosting} />
                  )}
                </div>
              </ScrollArea>
            </aside>
          ) : null}

          <ScrollArea
            className="min-h-0 w-full min-w-0 max-w-full flex-1"
            viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
          >
            <div className="w-full max-w-full min-w-0 space-y-3 p-3">
              <Card className={SECTION_CARD_CLASS}>
                <CardHeader className={SECTION_HEADER_CLASS}>
                  <CardTitle className="text-sm">Yarns</CardTitle>
                  {!readOnly ? (
                    <Button type="button" size="sm" variant="outline" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={() => setYarns([...yarns, emptyYarn()])}>
                      <Plus className="size-3" /> Add yarn
                    </Button>
                  ) : null}
                </CardHeader>
                <CardContent className={cn(SECTION_BODY_CLASS, "space-y-1.5")}>
                  <div className={TABLE_WRAP_CLASS}>
                    <table className="table-fixed border-collapse text-xs" style={yarnGrid.tableStyle}>
                      {yarnGrid.colGroup}
                      <thead>
                        <tr className={HEAD_ROW_CLASS}>
                          <th className={TH_CLASS}>
                            <span className="sr-only">Yarn processes</span>
                          </th>
                          <th className={th}>
                            <span className="flex items-center gap-1">
                              Yarn
                              <AppListPageLink href="/app-config/data/materials" label="material" className={LINK_CLASS} />
                            </span>
                            {yarnGrid.handle("yarn")}
                          </th>
                          <th className={th} title="A">Req Qty/Kg Fabric{yarnGrid.handle("reqQty")}</th>
                          <th className={th}>Raw Price/Kg{yarnGrid.handle("rawPrice")}</th>
                          <th className={th}>Import Charge %{yarnGrid.handle("importCharge")}</th>
                          <th className={th} title="Raw price / (1 - import %)">Total Price/Kg{yarnGrid.handle("totalPrice")}</th>
                          <th className={th} title="E: A grown by every process wastage">Total Qty/Kg Fabric{yarnGrid.handle("totalQty")}</th>
                          <th className={th} title="Without knitting and yarn dyeing wastage">Grey Qty{yarnGrid.handle("greyQty")}</th>
                          <th className={th} title="Without yarn dyeing wastage">Dyed Qty{yarnGrid.handle("dyedQty")}</th>
                          <th className={th}>
                            <span className="flex items-center gap-1">
                              Yarn Dyeing Color
                              <AppListPageLink href="/merchandising/masters/colors" label="color" className={LINK_CLASS} />
                            </span>
                            {yarnGrid.handle("color")}
                          </th>
                          <th className={th}>Strip Measurement{yarnGrid.handle("strip")}</th>
                          <th className={th} title="E x (total price + process rates)">Price/Kg Fabric{yarnGrid.handle("pricePerKgFabric")}</th>
                          <th className={cn(TH_CLASS, PINNED_HEAD_CLASS)}>
                            <span className="sr-only">Actions</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {yarns.length === 0 ? (
                          <tr>
                            <td colSpan={YARN_COLUMNS.length} className="p-6 text-center text-slate-500">No yarns.</td>
                          </tr>
                        ) : null}
                        {yarns.map((yarn, index) => {
                          const open = expanded.has(yarn.clientId)
                          return (
                            <YarnRows
                              key={yarn.clientId}
                              yarn={yarn}
                              index={index}
                              open={open}
                              readOnly={readOnly}
                              loadProcesses={loadProcesses}
                              loadMaterials={loadYarns}
                              loadColors={loadColors}
                              onToggle={() => {
                                const next = new Set(expanded)
                                if (open) next.delete(yarn.clientId)
                                else next.add(yarn.clientId)
                                setExpanded(next)
                              }}
                              onPatch={(change) => patchYarn(yarn.clientId, change)}
                              onPatchProcess={(id, change) => patchYarnProcess(yarn.clientId, id, change)}
                              onRemove={() => setYarns(yarns.filter((y) => y.clientId !== yarn.clientId))}
                            />
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  {yarns.length > 0 && Math.abs(totalRatio - 1) > 0.0001 ? (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      The yarns&apos; req qty adds up to {formatNumber(totalRatio)} kg per kg of fabric (usually 1).
                    </p>
                  ) : null}
                </CardContent>
              </Card>

              <Card className={SECTION_CARD_CLASS}>
                <CardHeader className={SECTION_HEADER_CLASS}>
                  <CardTitle className="text-sm">Processes (every yarn)</CardTitle>
                  {!readOnly ? (
                    <Button type="button" size="sm" variant="outline" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={() => setProcesses([...processes, emptyProcess()])}>
                      <Plus className="size-3" /> Add process
                    </Button>
                  ) : null}
                </CardHeader>
                <CardContent className={cn(SECTION_BODY_CLASS, "space-y-1.5")}>
                  <ProcessTable
                    gridId="gmt-fabric-processes"
                    rows={processes}
                    readOnly={readOnly}
                    loadItems={loadProcesses}
                    onPatch={patchProcess}
                    onRemove={(id) => setProcesses(processes.filter((p) => p.clientId !== id))}
                  />
                  {!hasProcessScopes ? (
                    <p className="text-[11px] text-slate-500">No cost scope is marked as a process cost (GMT Cost Scope setup).</p>
                  ) : null}
                </CardContent>
              </Card>
            </div>
          </ScrollArea>
        </div>

        <DialogFooter className={`${DIALOG_FOOTER_CLASS} sm:items-center`}>
          <div className="order-last flex min-w-0 flex-wrap items-center gap-2 text-xs sm:order-none sm:mr-auto">
            <ConfigurationPopover value={yarnGroupNames} canEdit={organizationSettings.canEdit} onChange={changeYarnGroupNames} />
            <Badge variant="outline" className="rounded-md" title={`${isForward ? "(ΣE ÷ ΣA − 1)" : "(1 − ΣA ÷ ΣE)"} × 100`}>
              Fabric wastage {formatNumber(wastage, 2)}%
            </Badge>
            <Badge className="rounded-md bg-emerald-600/15 text-emerald-800 dark:text-emerald-200">
              Fabric cost {formatNumber(cost.totalFabricCost)} $/kg
            </Badge>
          </div>
          {!readOnly && row.FabricCost ? (
            <Button
              type="button"
              variant="outline"
              className={CANCEL_BUTTON_CLASS}
              onClick={() => {
                onSet(null)
                onClose()
              }}
            >
              Remove costing
            </Button>
          ) : null}
          <Button type="button" variant="outline" className={`${CANCEL_BUTTON_CLASS} sm:w-16`} onClick={onClose}>
            {readOnly ? "Close" : "Cancel"}
          </Button>
          {!readOnly ? (
            <Button
              type="button"
              className={`${SAVE_BUTTON_CLASS} sm:w-16`}
              onClick={() => {
                const clean = {
                  ...cost,
                  lastYarnDtls: cost.lastYarnDtls.filter((y) => !!y.yarnId),
                  lstProcessDtls: cost.lstProcessDtls.filter((p) => !!p.processId),
                }
                onSet(clean.lastYarnDtls.length || clean.lstProcessDtls.length ? clean : null)
                onClose()
              }}
            >
              Set
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * The footer's Configuration popover (left side), as the editor's Calculation one, but for the whole organization (R23):
 * everyone sees the value, only an organization admin changes it.
 */
function ConfigurationPopover({
  value,
  canEdit,
  onChange,
}: {
  value: string
  canEdit: boolean
  onChange: (value: string) => void
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS}>
          <Settings2 className="size-4 sm:size-3.5" /> Configuration
        </Button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-80 max-w-[calc(100vw-2rem)] space-y-3 p-3 text-xs">
        <p className="font-semibold">Fabric costing settings (for the whole organization)</p>
        <SettingText
          label="Yarn material group names"
          hint="The Yarn list shows only materials of these groups: comma-separated, any part of the name, any case (yarn, cotton). Empty: every material."
          value={value}
          disabled={!canEdit}
          onChange={onChange}
        />
        {!canEdit ? <p className="text-[11px] text-amber-700 dark:text-amber-300">Only an organization admin can change it.</p> : null}
      </PopoverContent>
    </Popover>
  )
}

function ProcessTable({
  gridId,
  rows,
  readOnly,
  loadItems,
  onPatch,
  onRemove,
}: {
  /** The keyboard grid (R24) and the saved column widths (R28) of this table. */
  gridId: string
  rows: Array<GmtFabricCostProcess | GmtFabricCostYarnProcess>
  readOnly: boolean
  /** The Process picker's list, loaded from the API page by page. */
  loadItems: Load
  onPatch: (clientId: string, change: Partial<GmtFabricCostProcess>) => void
  onRemove: (clientId: string) => void
}) {
  // the yarn-wise tables share one set of widths
  const grid = useAppGridColumnWidths(gridId.startsWith("gmt-fabric-yarn-") ? "gmt-fabric-yarn-processes" : gridId, PROCESS_COLUMNS)
  const cell = (row: number, column: number) => (readOnly ? undefined : appGridCell(gridId, row, column))
  return (
    <div className={TABLE_WRAP_CLASS}>
      <table className="table-fixed border-collapse text-xs" style={grid.tableStyle}>
        {grid.colGroup}
        <thead>
          <tr className={HEAD_ROW_CLASS}>
            <th className={cn(TH_CLASS, APP_GRID_HEADER_CELL_CLASS)}>
              <span className="flex items-center gap-1">
                Process
                <AppListPageLink href="/merchandising/masters/gmt-cost-scopes" label="GMT cost scope" className={LINK_CLASS} />
              </span>
              {grid.handle("process")}
            </th>
            <th className={cn(TH_CLASS, APP_GRID_HEADER_CELL_CLASS)}>Rate/Kg Fabric ($){grid.handle("rate")}</th>
            <th className={cn(TH_CLASS, APP_GRID_HEADER_CELL_CLASS)}>Wastage %{grid.handle("wastage")}</th>
            <th className={cn(TH_CLASS, PINNED_HEAD_CLASS)}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={PROCESS_COLUMNS.length} className="p-4 text-center text-slate-500">No processes.</td>
            </tr>
          ) : null}
          {rows.map((p, index) => (
            <tr key={p.clientId} className="border-b">
              {readOnly ? (
                <>
                  <td className={TEXT_CELL_CLASS} title={p.processName}>{p.processName}</td>
                  <td className={NUM_CELL_CLASS}>{formatNumber(p.processRatePerKgFabric)}</td>
                  <td className={NUM_CELL_CLASS}>{formatNumber(p.wastagePercentage)}</td>
                </>
              ) : (
                <>
                  <td className={TD_CLASS}>
                    <LookupCombobox
                      value={p.processId}
                      label={p.processName}
                      loadItems={loadItems}
                      placeholder="Process"
                      gridCell={cell(index, 0)}
                      onChange={(o) => onPatch(p.clientId, { processId: o ? String(o.value) : "", processName: o?.label ?? "" })}
                    />
                  </td>
                  <td className={TD_CLASS}>
                    <NumInput
                      value={p.processRatePerKgFabric}
                      gridCell={cell(index, 1)}
                      onValueChange={(v) => onPatch(p.clientId, { processRatePerKgFabric: v })}
                    />
                  </td>
                  <td className={TD_CLASS}>
                    <NumInput
                      value={p.wastagePercentage}
                      gridCell={cell(index, 2)}
                      onValueChange={(v) => onPatch(p.clientId, { wastagePercentage: v })}
                    />
                  </td>
                </>
              )}
              <td className={cn(TD_CLASS, PINNED_CELL_CLASS)}>
                {!readOnly ? (
                  <Button type="button" variant="ghost" size="icon-xs" aria-label="Remove process" onClick={() => onRemove(p.clientId)}>
                    <Trash2 className="size-3.5 text-red-600" />
                  </Button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function YarnRows({
  yarn,
  index,
  open,
  readOnly,
  loadProcesses,
  loadMaterials,
  loadColors,
  onToggle,
  onPatch,
  onPatchProcess,
  onRemove,
}: {
  yarn: GmtFabricCostYarn
  /** The row of the yarn keyboard grid (R24). */
  index: number
  open: boolean
  readOnly: boolean
  loadProcesses: Load
  loadMaterials: Load
  loadColors: Load
  onToggle: () => void
  onPatch: (change: Partial<GmtFabricCostYarn>) => void
  onPatchProcess: (clientId: string, change: Partial<GmtFabricCostYarnProcess>) => void
  onRemove: () => void
}) {
  const ownCount = yarn.lstYarnWiseProcessDtls.length
  // R24: Yarn, Req Qty, Raw Price, Import Charge, Color, Strip; the computed columns are skipped
  const cell = (column: number) => (readOnly ? undefined : appGridCell(YARN_GRID, index, column))
  return (
    <>
      <tr className="border-b">
        <td className={TD_CLASS}>
          <Button type="button" variant="ghost" size="icon-xs" onClick={onToggle} title="This yarn's own processes" aria-label="Toggle yarn processes">
            {open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
          </Button>
        </td>
        <td className={TD_CLASS}>
          <div className="flex min-w-0 items-center gap-1">
            {readOnly ? (
              <span className="min-w-0 flex-1 truncate" title={yarn.yarnName}>{yarn.yarnName}</span>
            ) : (
              <LookupCombobox
                className="min-w-0 flex-1"
                value={yarn.yarnId}
                label={yarn.yarnName}
                loadItems={loadMaterials}
                placeholder="Yarn"
                gridCell={cell(0)}
                onChange={(o) => onPatch({ yarnId: o ? String(o.value) : "", yarnName: o?.label ?? "" })}
              />
            )}
            {ownCount ? <Badge variant="outline" className="rounded-md px-1 text-[10px]">+{ownCount}</Badge> : null}
          </div>
        </td>
        {readOnly ? (
          <>
            <td className={NUM_CELL_CLASS}>{formatNumber(yarn.yarnReqQtyPerKgFabric)}</td>
            <td className={NUM_CELL_CLASS}>{formatNumber(yarn.rowYarnPricePerKg)}</td>
            <td className={NUM_CELL_CLASS}>{formatNumber(yarn.importChargePercentagePerKgYarn)}</td>
          </>
        ) : (
          <>
            <td className={TD_CLASS}>
              <NumInput value={yarn.yarnReqQtyPerKgFabric} gridCell={cell(1)} onValueChange={(v) => onPatch({ yarnReqQtyPerKgFabric: v })} />
            </td>
            <td className={TD_CLASS}>
              <NumInput value={yarn.rowYarnPricePerKg} gridCell={cell(2)} onValueChange={(v) => onPatch({ rowYarnPricePerKg: v })} />
            </td>
            <td className={TD_CLASS}>
              <NumInput
                value={yarn.importChargePercentagePerKgYarn}
                gridCell={cell(3)}
                onValueChange={(v) => onPatch({ importChargePercentagePerKgYarn: v })}
              />
            </td>
          </>
        )}
        <td className={NUM_CELL_CLASS}>{formatNumber(yarn.totalYarnPricePerKg)}</td>
        <td className={NUM_CELL_CLASS}>{formatNumber(yarn.totalYarnReqQtyPerKgFabric)}</td>
        <td className={NUM_CELL_CLASS}>{formatNumber(yarn.totalGreyReqQtyPerKgFabric)}</td>
        <td className={NUM_CELL_CLASS}>{formatNumber(yarn.totalDyedYarnReqQtyPerKgFabric)}</td>
        {readOnly ? (
          <>
            <td className={TEXT_CELL_CLASS} title={yarn.yarnDyeingColorName}>{yarn.yarnDyeingColorName}</td>
            <td className={TEXT_CELL_CLASS} title={yarn.stripMeasurement}>{yarn.stripMeasurement}</td>
          </>
        ) : (
          <>
            <td className={TD_CLASS}>
              <LookupCombobox
                value={yarn.yarnDyeingColorId}
                label={yarn.yarnDyeingColorName}
                loadItems={loadColors}
                placeholder="Color"
                gridCell={cell(4)}
                onChange={(o) => onPatch({ yarnDyeingColorId: o ? String(o.value) : null, yarnDyeingColorName: o?.label ?? "" })}
              />
            </td>
            <td className={TD_CLASS}>
              <Input
                value={yarn.stripMeasurement}
                maxLength={100}
                className={CELL_INPUT_CLASS}
                {...cell(5)}
                onChange={(e) => onPatch({ stripMeasurement: e.target.value })}
              />
            </td>
          </>
        )}
        <td className={NUM_CELL_CLASS}>{formatNumber(yarn.totalYarnPricePerKgFabric)}</td>
        <td className={cn(TD_CLASS, PINNED_CELL_CLASS)}>
          {!readOnly ? (
            <Button type="button" variant="ghost" size="icon-xs" aria-label="Remove yarn" onClick={onRemove}>
              <Trash2 className="size-3.5 text-red-600" />
            </Button>
          ) : null}
        </td>
      </tr>
      {open ? (
        <tr className="border-b bg-slate-50/60 dark:bg-white/[0.03]">
          <td />
          <td colSpan={YARN_COLUMNS.length - 1} className="p-2">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">Processes of {yarn.yarnName || "this yarn"} only</p>
                {!readOnly ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={APP_FORM_SECTION_BUTTON_CLASS}
                    onClick={() => onPatch({ lstYarnWiseProcessDtls: [...yarn.lstYarnWiseProcessDtls, emptyYarnProcess()] })}
                  >
                    <Plus className="size-3" /> Add process
                  </Button>
                ) : null}
              </div>
              <ProcessTable
                gridId={`gmt-fabric-yarn-${yarn.clientId}`}
                rows={yarn.lstYarnWiseProcessDtls}
                readOnly={readOnly}
                loadItems={loadProcesses}
                onPatch={(id, change) => onPatchProcess(id, change)}
                onRemove={(id) => onPatch({ lstYarnWiseProcessDtls: yarn.lstYarnWiseProcessDtls.filter((p) => p.clientId !== id) })}
              />
            </div>
          </td>
        </tr>
      ) : null}
    </>
  )
}

function CostingCard({ title, subtitle, cost, onLoad }: { title: string; subtitle?: string; cost: GmtFabricCost; onLoad: () => void }) {
  return (
    <button
      type="button"
      onClick={onLoad}
      className="mb-1.5 w-full min-w-0 rounded-lg border border-slate-200/70 bg-white/80 p-2 text-left text-xs transition hover:border-blue-300 hover:bg-blue-50/60 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-blue-500/10"
    >
      <p className="truncate font-medium">{title || "Fabric costing"}</p>
      {subtitle ? <p className="truncate text-[11px] text-slate-500">{subtitle}</p> : null}
      <p className="mt-1 truncate text-[11px] text-slate-600 dark:text-slate-300">
        {cost.lastYarnDtls.map((y) => y.yarnName).filter(Boolean).join(", ") || "No yarn"}
      </p>
      <p className="mt-0.5 text-[11px] font-semibold tabular-nums">{formatNumber(cost.totalFabricCost)} $/kg</p>
    </button>
  )
}

function OtherCostings({ ctx, initialSearch, onLoad }: { ctx: ApiContext; initialSearch: string; onLoad: (cost: GmtFabricCost) => void }) {
  const [search, setSearch] = useState(initialSearch)
  const [query, setQuery] = useState(initialSearch)
  const [items, setItems] = useState<FabricCostSearchItem[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loadedKey, setLoadedKey] = useState("")
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const requestKey = `${query}|${page}`
  const loading = loadedKey !== requestKey

  useEffect(() => {
    let active = true
    searchFabricCosts(ctx, query, page)
      .then((result) => {
        if (!active) return
        setItems((current) => (page === 1 ? result.items : [...current, ...result.items]))
        setHasMore(result.hasMore)
      })
      .catch((caught) => toast.error(caught instanceof Error ? caught.message : "Unable to search fabric costings."))
      .finally(() => active && setLoadedKey(requestKey))
    return () => {
      active = false
    }
  }, [ctx, page, query, requestKey])

  useEffect(
    () => () => {
      if (searchTimer.current) clearTimeout(searchTimer.current)
    },
    [],
  )

  // R1a: the search applies once typing pauses, from the first page; no Search button.
  const changeSearch = (value: string) => {
    setSearch(value)
    if (searchTimer.current) clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => {
      setPage(1)
      setQuery(value.trim())
    }, FILTER_DEBOUNCE_MS)
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-slate-400" />
        <Input
          type="search"
          value={search}
          onChange={(e) => changeSearch(e.target.value)}
          placeholder="Buyer, style, costing, fabric"
          aria-label="Search fabric costings"
          className={cn(CELL_INPUT_CLASS, "pl-6")}
        />
      </div>
      {items.length === 0 && !loading ? <p className="p-2 text-xs text-slate-500">No fabric costing found.</p> : null}
      {items.map((item, i) =>
        item.fabricCost ? (
          <CostingCard
            key={`${item.gmtCostingId}-${item.fabricCost.id}-${i}`}
            title={item.fabricCost.fabricName || item.costName}
            subtitle={`${item.costName} · ${item.buyerName} · ${item.styleNo}`}
            cost={item.fabricCost}
            onLoad={() => onLoad(item.fabricCost!)}
          />
        ) : null,
      )}
      {loading ? <Loader2 className="mx-auto size-4 animate-spin text-slate-400" /> : null}
      {hasMore && !loading ? (
        <Button type="button" size="sm" variant="ghost" className="w-full" onClick={() => setPage((p) => p + 1)}>
          Load more
        </Button>
      ) : null}
    </div>
  )
}
