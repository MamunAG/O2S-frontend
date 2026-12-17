"use client"

// Column resizing for a hand-written grid (new-page skill, R28): the same handle as AppDataTable's — drag a header's
// right edge, the arrow keys on the focused handle (Shift = bigger steps), double-click to go back to the default
// width — with the widths kept per grid in localStorage. AppDataTable keeps doing this for every TanStack table; use
// this for every table that has to stay a plain <table> (editable grids, reports, upload reports, summaries).
//
// The short way, AppGridTable + AppGridTh (the hook runs inside, so a table in a loop or a branch needs no hook of
// its own in the page):
//   <AppGridTable gridId="job-details" columns={JOB_DETAIL_COLUMNS} className="text-xs">
//     <thead><tr><AppGridTh column="po" className={TH_CLASS}>PO Number</AppGridTh>…
//
// Or the hook itself:
//   const grid = useAppGridColumnWidths("gmt-fabric-yarns", YARN_COLUMNS)
//   <table className="table-fixed …" style={grid.tableStyle}>
//     {grid.colGroup}
//     <th className={cn(TH_CLASS, APP_GRID_HEADER_CELL_CLASS)}>Yarn{grid.handle("yarn")}</th>

import {
  createContext,
  useContext,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react"

import { cn } from "@/lib/utils"

/**
 * A grid column: its id and default width (px). `resizable: false` for a checkbox or the row actions (R28). `fill`: the
 * column takes the width the others leave, so the table fits its container (`width` is then its least width, below
 * which the table scrolls); once the user resizes it, it keeps that width like any other column.
 */
export type AppGridColumn = { id: string; width: number; resizable?: boolean; fill?: boolean }

/** Put on every header cell that gets a handle: the handle is absolutely placed and shows on the header's hover. */
export const APP_GRID_HEADER_CELL_CLASS = "group/column-header relative"

const MIN_WIDTH = 48
const MAX_WIDTH = 800
const STORAGE_PREFIX = "app-grid:column-widths:v1:"

const clamp = (value: number) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(value)))

function readStoredWidths(storageKey: string): Record<string, number> {
  if (typeof window === "undefined") return {}
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_PREFIX + storageKey) ?? "{}")
    if (!parsed || typeof parsed !== "object") return {}
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(
        (entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]),
      ),
    )
  } catch {
    return {}
  }
}

function storeWidths(storageKey: string, widths: Record<string, number>) {
  try {
    if (Object.keys(widths).length === 0) window.localStorage.removeItem(STORAGE_PREFIX + storageKey)
    else window.localStorage.setItem(STORAGE_PREFIX + storageKey, JSON.stringify(widths))
  } catch {
    // Storage can be unavailable (private browsing, blocked site data): the widths then last until the grid closes.
  }
}

export function useAppGridColumnWidths(storageKey: string, columns: AppGridColumn[]) {
  // Read once when the grid mounts (it is client-only: a dialog's body), never copied in from an effect (R2).
  const [custom, setCustom] = useState<Record<string, number>>(() => readStoredWidths(storageKey))
  const [activeId, setActiveId] = useState<string | null>(null)

  const widthOf = (column: AppGridColumn) => custom[column.id] ?? column.width
  const save = (next: Record<string, number>) => {
    setCustom(next)
    storeWidths(storageKey, next)
  }

  const startResize = (event: ReactPointerEvent<HTMLDivElement>, column: AppGridColumn) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startWidth = widthOf(column)
    const before = custom
    let latest = startWidth
    setActiveId(column.id)
    const previousCursor = document.body.style.cursor
    const previousUserSelect = document.body.style.userSelect
    document.body.style.cursor = "col-resize"
    document.body.style.userSelect = "none"

    const move = (pointer: PointerEvent) => {
      latest = clamp(startWidth + pointer.clientX - startX)
      setCustom((current) => ({ ...current, [column.id]: latest }))
    }
    const finish = () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", finish)
      window.removeEventListener("pointercancel", finish)
      document.body.style.cursor = previousCursor
      document.body.style.userSelect = previousUserSelect
      setActiveId(null)
      save({ ...before, [column.id]: latest })
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", finish)
    window.addEventListener("pointercancel", finish)
  }

  const keyResize = (event: KeyboardEvent<HTMLDivElement>, column: AppGridColumn) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
    event.preventDefault()
    event.stopPropagation()
    const step = (event.shiftKey ? 20 : 4) * (event.key === "ArrowRight" ? 1 : -1)
    save({ ...custom, [column.id]: clamp(widthOf(column) + step) })
  }

  const reset = (column: AppGridColumn) => {
    const next = { ...custom }
    delete next[column.id]
    save(next)
  }

  /** The handle for one column's header cell (nothing for a column that is not resizable). */
  const handle = (columnId: string): ReactNode => {
    const column = columns.find((item) => item.id === columnId)
    if (!column || column.resizable === false) return null
    return (
      <div
        role="separator"
        aria-label={`Resize ${columnId} column`}
        aria-orientation="vertical"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={widthOf(column)}
        tabIndex={0}
        data-active={activeId === columnId ? "true" : "false"}
        className={cn(
          "absolute inset-y-0 right-0 z-10 w-2 cursor-col-resize touch-none opacity-0 transition-opacity outline-none select-none group-hover/column-header:opacity-100 after:absolute after:inset-y-1 after:right-0 after:w-0.5 after:rounded-full after:bg-primary/70 focus-visible:opacity-100 focus-visible:after:bg-primary data-[active=true]:opacity-100 data-[active=true]:after:bg-primary",
        )}
        onPointerDown={(event) => startResize(event, column)}
        onKeyDown={(event) => keyResize(event, column)}
        onDoubleClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          reset(column)
        }}
      />
    )
  }

  const tableWidth = columns.reduce((total, column) => total + widthOf(column), 0)
  // A fill column the user has not resized: no width of its own, the table as wide as its container.
  const isFilling = (column: AppGridColumn) => column.fill === true && custom[column.id] == null
  const filling = columns.some(isFilling)

  return {
    /** The `<colgroup>` that sizes the columns: put it first inside the `table-fixed` table. */
    colGroup: (
      <colgroup>
        {columns.map((column) => (
          <col key={column.id} style={isFilling(column) ? undefined : { width: widthOf(column) }} />
        ))}
      </colgroup>
    ),
    /**
     * The table is the sum of its columns, and never narrower than its card: it scrolls inside the card (R25). With a
     * fill column it is the card's width, and scrolls only below the columns' least widths.
     */
    tableStyle: filling ? { width: "100%", minWidth: tableWidth } : { width: tableWidth, minWidth: "100%" },
    handle,
    /**
     * One column's width (its default for an id not in `columns`): for several tables sharing one set of widths, each
     * showing some of the columns (TNA report: a table per TNA), which build their own `<colgroup>` from it.
     */
    width: (columnId: string) => {
      const column = columns.find((item) => item.id === columnId)
      return column ? widthOf(column) : MIN_WIDTH
    },
  }
}

type AppGrid = ReturnType<typeof useAppGridColumnWidths>

const AppGridContext = createContext<AppGrid | null>(null)

/**
 * A plain `<table>` whose columns resize (R28): `table-fixed`, sized by `columns` (one per header cell, in order; a
 * column shown only sometimes is left out of the list while it is hidden), widths kept per `gridId`. Its header
 * cells are `AppGridTh`. The table scrolls inside its own container, never the page (R25).
 */
export function AppGridTable({
  gridId,
  columns,
  className,
  style,
  children,
  ...props
}: { gridId: string; columns: AppGridColumn[] } & ComponentProps<"table">) {
  const grid = useAppGridColumnWidths(gridId, columns)
  return (
    <AppGridContext.Provider value={grid}>
      <table
        {...props}
        // a narrowed column cuts its header with "…" and wraps long words in its cells, never spilling into the next
        className={cn("table-fixed [&_td]:wrap-break-word [&_th]:overflow-hidden [&_th]:text-ellipsis", className)}
        style={{ ...grid.tableStyle, ...style }}
      >
        {grid.colGroup}
        {children}
      </table>
    </AppGridContext.Provider>
  )
}

/** A header cell of an `AppGridTable` with its column's resize handle (none for a `resizable: false` column). */
export function AppGridTh({ column, className, children, ...props }: { column: string } & ComponentProps<"th">) {
  const grid = useContext(AppGridContext)
  return (
    // the cell's own position (sticky for a pinned column) wins over `relative`
    <th {...props} className={cn(APP_GRID_HEADER_CELL_CLASS, className)}>
      {children}
      {grid?.handle(column)}
    </th>
  )
}
