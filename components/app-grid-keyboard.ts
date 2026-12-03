import type { KeyboardEvent } from "react"

/**
 * Keyboard moves in an editable grid (new-page skill, R24): Enter = the same column one row down, Shift+Enter = one
 * row up, Tab = the next cell (the row's next column, then the next row's first), Shift+Tab = the previous one.
 *
 * Spread `appGridCell(gridId, row, column)` on each cell's focusable element (an Input, the AppCombobox's
 * `inputProps`, an AppDatePicker, a Textarea). Cells are found by their data attributes among the visible ones, so the
 * desktop table and the mobile cards of the same rows can share a grid id. A read-only or computed cell gets no
 * attributes and is skipped. When there is no cell to go to, Tab keeps the browser's own behaviour (it leaves the
 * grid) and Enter does nothing.
 */
const GRID_ATTRIBUTE = "data-app-grid"
const ROW_ATTRIBUTE = "data-app-grid-row"
const COLUMN_ATTRIBUTE = "data-app-grid-col"

type GridCell = { element: HTMLElement; row: number; column: number }

function gridCells(gridId: string): GridCell[] {
  return Array.from(document.querySelectorAll<HTMLElement>(`[${GRID_ATTRIBUTE}="${CSS.escape(gridId)}"]`))
    .filter((element) => element.offsetParent !== null && !element.hasAttribute("disabled"))
    .map((element) => ({
      element,
      row: Number(element.getAttribute(ROW_ATTRIBUTE)),
      column: Number(element.getAttribute(COLUMN_ATTRIBUTE)),
    }))
    .sort((a, b) => a.row - b.row || a.column - b.column)
}

function focusCell(element: HTMLElement) {
  element.focus()
  // An AppDatePicker cell is a button, which has nothing to select.
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) element.select()
}

export function handleAppGridKeyDown(event: KeyboardEvent<HTMLElement>) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
  if (event.key !== "Enter" && event.key !== "Tab") return

  const current = event.currentTarget
  // An open combobox list uses Enter to pick its option and Tab to leave it.
  if (current.getAttribute("aria-expanded") === "true") return

  const gridId = current.getAttribute(GRID_ATTRIBUTE)
  if (!gridId) return
  const row = Number(current.getAttribute(ROW_ATTRIBUTE))
  const column = Number(current.getAttribute(COLUMN_ATTRIBUTE))
  const cells = gridCells(gridId)

  let target: GridCell | undefined
  if (event.key === "Enter") {
    const step = event.shiftKey ? -1 : 1
    const sameColumn = cells.filter((cell) => cell.column === column)
    target = step > 0
      ? sameColumn.find((cell) => cell.row > row)
      : [...sameColumn].reverse().find((cell) => cell.row < row)
    // Enter never submits the form from a grid cell, even on the last row.
    event.preventDefault()
  } else {
    const index = cells.findIndex((cell) => cell.element === current)
    if (index < 0) return
    target = cells[event.shiftKey ? index - 1 : index + 1]
    if (target) event.preventDefault()
  }

  if (!target) return
  const { element, row: targetRow, column: targetColumn } = target
  // After a re-render (a value just changed) the element may be replaced; focus on the next frame.
  window.requestAnimationFrame(() => {
    const live = element.isConnected
      ? element
      : gridCells(gridId).find((cell) => cell.row === targetRow && cell.column === targetColumn)?.element
    if (live) focusCell(live)
  })
}

/** One grid cell's attributes and key handler (what `appGridCell` returns), for a cell component's `gridCell` prop. */
export type AppGridCellProps = ReturnType<typeof appGridCell>

/** The attributes and key handler of one grid cell: spread them on the cell's focusable element. */
export function appGridCell(gridId: string, row: number, column: number) {
  return {
    [GRID_ATTRIBUTE]: gridId,
    [ROW_ATTRIBUTE]: row,
    [COLUMN_ATTRIBUTE]: column,
    onKeyDown: handleAppGridKeyDown,
  } as const
}
