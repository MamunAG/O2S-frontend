"use client"

// Drag-to-reorder for the rows of an editable table or list (GMT costing's details, other cost and commission).
// Pointer events, not HTML5 drag and drop, so it works with a mouse, a finger and a pen alike; the grip also moves
// its row with the arrow keys. The caller keeps the order: onReorder(from, to) moves the row at index `from` to
// index `to` (moveItem does that on an array). The new order is the order the rows are saved in.
//
//   const reorder = useRowReorder({ ids: rows.map((r) => r.clientId), onReorder: (from, to) => onChange(moveItem(rows, from, to)) })
//   <tr {...reorder.rowProps(row.clientId)} className={reorder.rowClassName(row.clientId)}>
//     <td><AppRowDragHandle {...reorder.handleProps(row.clientId, `Move row ${i + 1}`)} /></td>

import { GripVertical } from "lucide-react"
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"

import { cn } from "@/lib/utils"

/** A copy of items with the item at `from` moved to `to`. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items
  const next = [...items]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

const EDGE = 48 // px from a scroll container's edge where dragging scrolls it
const STEP = 14 // px scrolled per frame there

type DragState = { id: string; over: string; y: number; scroller: HTMLElement | null; frame: number }

/** While the pointer is held near the top / bottom of the scrolling dialog body, keeps scrolling it (a frame loop). */
function autoScroll(ref: { current: DragState | null }) {
  const current = ref.current
  if (!current) return
  const scroller = current.scroller
  if (scroller) {
    const rect = scroller.getBoundingClientRect()
    if (current.y < rect.top + EDGE) scroller.scrollTop -= STEP
    else if (current.y > rect.bottom - EDGE) scroller.scrollTop += STEP
  }
  current.frame = requestAnimationFrame(() => autoScroll(ref))
}

function scrollParentOf(element: HTMLElement | null): HTMLElement | null {
  for (let node = element?.parentElement ?? null; node; node = node.parentElement) {
    const { overflowY } = window.getComputedStyle(node)
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) return node
  }
  return null
}

export function useRowReorder({
  ids,
  onReorder,
  disabled = false,
}: {
  ids: string[]
  onReorder: (from: number, to: number) => void
  disabled?: boolean
}) {
  const group = useId()
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const drag = useRef<DragState | null>(null)
  const latest = useRef({ ids, onReorder })

  useEffect(() => {
    latest.current = { ids, onReorder }
  }, [ids, onReorder])

  useEffect(() => () => {
    if (drag.current) cancelAnimationFrame(drag.current.frame)
  }, [])

  const targetAt = useCallback(
    (x: number, y: number) => {
      for (let node = document.elementFromPoint(x, y) as HTMLElement | null; node; node = node.parentElement) {
        if (node.dataset.reorderGroup === group && node.dataset.reorderId) return node.dataset.reorderId
      }
      return null
    },
    [group],
  )

  const finish = useCallback((commit: boolean) => {
    const current = drag.current
    if (!current) return
    drag.current = null
    cancelAnimationFrame(current.frame)
    setDragId(null)
    setOverId(null)
    if (!commit || current.over === current.id) return
    const from = latest.current.ids.indexOf(current.id)
    const to = latest.current.ids.indexOf(current.over)
    if (from >= 0 && to >= 0) latest.current.onReorder(from, to)
  }, [])

  const handleProps = (id: string, label: string) => ({
    "aria-label": `${label} (drag, or use the arrow keys)`,
    title: "Drag to reorder",
    disabled,
    dragging: dragId === id,
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (disabled || event.button !== 0) return
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { id, over: id, y: event.clientY, scroller: scrollParentOf(event.currentTarget), frame: 0 }
      drag.current.frame = requestAnimationFrame(() => autoScroll(drag))
      setDragId(id)
      setOverId(id)
    },
    onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
      const current = drag.current
      if (!current || current.id !== id) return
      current.y = event.clientY
      const target = targetAt(event.clientX, event.clientY)
      if (target && target !== current.over) {
        current.over = target
        setOverId(target)
      }
    },
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
    onLostPointerCapture: () => finish(false),
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (disabled || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return
      event.preventDefault()
      const from = ids.indexOf(id)
      const to = event.key === "ArrowUp" ? from - 1 : from + 1
      if (from >= 0 && to >= 0 && to < ids.length) onReorder(from, to)
    },
  })

  /** Marks a row as a drop target of this list. */
  const rowProps = (id: string) => ({ "data-reorder-group": group, "data-reorder-id": id })

  /** The dragged row dims; the row it would land on shows a line on the side it lands. */
  const rowClassName = (id: string) => {
    if (!dragId) return ""
    if (id === dragId) return "opacity-50"
    if (id !== overId) return ""
    return ids.indexOf(dragId) < ids.indexOf(id)
      ? "[&>td]:border-b-2 [&>td]:border-b-primary"
      : "[&>td]:border-t-2 [&>td]:border-t-primary"
  }

  return { handleProps, rowProps, rowClassName, dragging: dragId !== null }
}

/** The grip a row is dragged by (spread useRowReorder's handleProps on it). Hidden while the rows cannot move. */
export function AppRowDragHandle({
  dragging,
  disabled,
  className,
  ...props
}: ReturnType<ReturnType<typeof useRowReorder>["handleProps"]> & { className?: string }) {
  if (disabled) return null
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex size-5 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-slate-400 hover:bg-slate-900/5 hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:cursor-grabbing dark:hover:bg-white/[0.06] dark:hover:text-slate-200",
        dragging && "cursor-grabbing text-primary",
        className,
      )}
    >
      <GripVertical className="size-3.5" aria-hidden="true" />
    </button>
  )
}
