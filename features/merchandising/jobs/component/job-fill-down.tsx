"use client"

// PO Details' fill down: a cell's value copied to the rows below it that share this row's PO / style / colour / size.
// Each value cell of the grid (desktop table and mobile cards) carries a JobFillDownMenu.

import { ArrowDownToLine } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

import type { JobDetailFormValues } from "../job.types"

type FillDownKey = "po" | "style" | "color" | "size"

export const JOB_FILL_DOWN_MODES: Array<{ id: string; label: string; keys: FillDownKey[] }> = [
  { id: "po", label: "Fill down by PO", keys: ["po"] },
  { id: "style", label: "Fill down by Style", keys: ["style"] },
  { id: "color", label: "Fill down by Color", keys: ["color"] },
  { id: "size", label: "Fill down by Size", keys: ["size"] },
  { id: "po-style", label: "Fill down by PO & Style", keys: ["po", "style"] },
  { id: "po-color", label: "Fill down by PO & Color", keys: ["po", "color"] },
  { id: "po-size", label: "Fill down by PO & Size", keys: ["po", "size"] },
  { id: "po-style-color", label: "Fill down by PO & Style & Color", keys: ["po", "style", "color"] },
  { id: "po-style-size", label: "Fill down by PO & Style & Size", keys: ["po", "style", "size"] },
]

/** The grid's value columns that can be filled down. */
export type JobFillDownColumn =
  | "pono"
  | "style"
  | "size"
  | "color"
  | "season"
  | "quantity"
  | "fob"
  | "cm"
  | "deliveryDate"
  | "cuttingLimitPercentage"
  | "remarks"

const KEY_LABEL: Record<FillDownKey, string> = { po: "PO", style: "style", color: "color", size: "size" }

// The column a key is read from: filling that column by that key would change nothing.
const KEY_COLUMN: Record<FillDownKey, JobFillDownColumn> = { po: "pono", style: "style", color: "color", size: "size" }

function keyValue(detail: JobDetailFormValues, key: FillDownKey) {
  switch (key) {
    case "po":
      return detail.pono.trim().toLowerCase()
    case "style":
      return detail.styleId
    case "color":
      return detail.colorId
    case "size":
      return detail.sizeId
  }
}

/** The fields one column's value is made of (a lookup copies its id and label). */
function columnPatch(column: JobFillDownColumn, detail: JobDetailFormValues): Partial<JobDetailFormValues> {
  switch (column) {
    case "style":
      return { styleId: detail.styleId, styleLabel: detail.styleLabel }
    case "size":
      return { sizeId: detail.sizeId, sizeLabel: detail.sizeLabel }
    case "color":
      return { colorId: detail.colorId, colorLabel: detail.colorLabel }
    case "season":
      return { seasonId: detail.seasonId, seasonLabel: detail.seasonLabel }
    default:
      return { [column]: detail[column] }
  }
}

/** Why a mode cannot be used from this cell (a few words, shown in the menu), or null when it can. */
function modeProblem(
  details: JobDetailFormValues[],
  index: number,
  column: JobFillDownColumn,
  keys: FillDownKey[],
) {
  const source = details[index]
  if (!source) return "no row"
  if (keys.some((key) => KEY_COLUMN[key] === column)) return "matched on"
  const missing = keys.filter((key) => !keyValue(source, key))
  if (missing.length > 0) return `no ${missing.map((key) => KEY_LABEL[key]).join(" / ")}`
  return null
}

/** The rows below `index` whose keys equal the row's own (the rows a mode fills). */
function matchingRowIds(details: JobDetailFormValues[], index: number, keys: FillDownKey[]) {
  const source = details[index]
  return details
    .slice(index + 1)
    .filter((detail) => keys.every((key) => keyValue(detail, key) === keyValue(source, key)))
    .map((detail) => detail.id)
}

/**
 * The grid after filling row `index`'s value of `column` down by `modeId`, and the ids of the rows it filled
 * (none when the mode cannot be used).
 */
export function fillDownJobDetails(
  details: JobDetailFormValues[],
  index: number,
  column: JobFillDownColumn,
  modeId: string,
): { details: JobDetailFormValues[]; filledIds: string[] } {
  const mode = JOB_FILL_DOWN_MODES.find((item) => item.id === modeId)
  if (!mode || modeProblem(details, index, column, mode.keys)) return { details, filledIds: [] }
  const ids = new Set(matchingRowIds(details, index, mode.keys))
  const patch = columnPatch(column, details[index])
  return {
    details: details.map((detail) => (ids.has(detail.id) ? { ...detail, ...patch } : detail)),
    filledIds: [...ids],
  }
}

export function jobFillDownModeLabel(modeId: string) {
  return JOB_FILL_DOWN_MODES.find((item) => item.id === modeId)?.label ?? "Fill down"
}

/**
 * A cell's fill-down menu: a small button on the cell's bottom-right corner (as a spreadsheet's fill handle), shown
 * while the cell is hovered or focused and always on a touch screen. The cell needs `group/cell relative`;
 * `className` moves the button (a mobile card's field: `-right-1.5 -bottom-1.5`).
 */
export function JobFillDownMenu({
  details,
  index,
  column,
  columnLabel,
  onFill,
  className,
}: {
  details: JobDetailFormValues[]
  index: number
  column: JobFillDownColumn
  columnLabel: string
  onFill: (modeId: string) => void
  className?: string
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Fill down ${columnLabel} from row ${index + 1}`}
          title="Fill down"
          className={cn(
            "absolute right-0 bottom-0 z-10 flex size-3.5 items-center justify-center rounded-sm border border-blue-500/50 bg-white text-blue-600 opacity-0 shadow-sm transition-opacity group-focus-within/cell:opacity-100 group-hover/cell:opacity-100 hover:text-blue-700 focus-visible:opacity-100 data-[state=open]:opacity-100 dark:bg-slate-950 dark:text-blue-300 [@media(hover:none)]:opacity-100",
            className,
          )}
        >
          <ArrowDownToLine className="size-2.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-2rem)]">
        <JobFillDownMenuItems details={details} index={index} column={column} columnLabel={columnLabel} onFill={onFill} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// Rendered only while the menu is open, so the counts are worked out then.
function JobFillDownMenuItems({
  details,
  index,
  column,
  columnLabel,
  onFill,
}: {
  details: JobDetailFormValues[]
  index: number
  column: JobFillDownColumn
  columnLabel: string
  onFill: (modeId: string) => void
}) {
  return (
    <>
      <DropdownMenuLabel className="space-y-0.5 py-1">
        <span className="block text-xs font-semibold text-foreground">
          Fill down {columnLabel} · row {index + 1}
        </span>
        <span className="block text-[11px] font-normal text-muted-foreground">
          এই সারির নিচের যে সারিগুলোর মিল আছে, সেগুলোতে এই সেলের মান বসবে।
        </span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      {JOB_FILL_DOWN_MODES.map((mode) => {
        const problem = modeProblem(details, index, column, mode.keys)
        const count = problem ? 0 : matchingRowIds(details, index, mode.keys).length
        const disabled = Boolean(problem) || count === 0
        return (
          <DropdownMenuItem
            key={mode.id}
            disabled={disabled}
            onSelect={() => onFill(mode.id)}
            className="justify-between gap-3 text-xs"
          >
            <span className="truncate">{mode.label}</span>
            <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
              {problem ?? `${count} ${count === 1 ? "row" : "rows"}`}
            </span>
          </DropdownMenuItem>
        )
      })}
    </>
  )
}
