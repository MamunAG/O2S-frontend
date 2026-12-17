"use client"

import { useRef, useState } from "react"
import { Layers, Loader2 } from "lucide-react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { appGridCell } from "@/components/app-grid-keyboard"
import { Button } from "@/components/ui/button"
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
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"

// R28: every column resizes (checkbox and row actions excepted); default widths in px. Quantity takes what is left, so
// the table fits the dialog at any width.
const STYLE_SIZE_COLUMNS: AppGridColumn[] = [
  { id: "select", width: 36, resizable: false },
  { id: "size", width: 96 },
  { id: "qty", width: 96, fill: true },
]

type OptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

/** A style's own sizes and colors (its size / color maps), in the style's order. */
export type JobStyleSizesSource = { sizes: AppComboboxOption[]; colors: AppComboboxOption[] }

/** What "Add by style" adds: a PO detail row per chosen size. */
export type JobStyleSizesSelection = {
  pono: string
  deliveryDate: string
  style: AppComboboxOption
  color: AppComboboxOption | null
  sizes: Array<{ size: AppComboboxOption; quantity: string }>
}

type SizeLine = { size: AppComboboxOption; checked: boolean; quantity: string }

const INPUT_CLASS = "h-8 w-full min-w-0 rounded-md text-xs"
const GRID_ID = "job-style-sizes"

/**
 * PO Details' "Add by style": pick a style, and its sizes are listed (all ticked) with a quantity each; Add puts a PO
 * detail row per ticked size, with the PO number, color and delivery date given here. The parent mounts it with a new
 * `key` each time it opens, so every open starts empty (no state copied in an effect, R2).
 */
export function JobStyleSizesDialog({
  open,
  defaultPono,
  defaultDeliveryDate,
  loadStyleOptions,
  loadColorOptions,
  loadStyleSizes,
  onOpenChange,
  onAdd,
}: {
  open: boolean
  defaultPono: string
  defaultDeliveryDate: string
  loadStyleOptions: OptionLoader
  loadColorOptions: OptionLoader
  loadStyleSizes: (styleId: string) => Promise<JobStyleSizesSource>
  onOpenChange: (open: boolean) => void
  onAdd: (selection: JobStyleSizesSelection) => void
}) {
  const [pono, setPono] = useState(defaultPono)
  const [deliveryDate, setDeliveryDate] = useState(defaultDeliveryDate)
  const [style, setStyle] = useState<AppComboboxOption | null>(null)
  const [color, setColor] = useState<AppComboboxOption | null>(null)
  const [styleColors, setStyleColors] = useState<AppComboboxOption[]>([])
  const [lines, setLines] = useState<SizeLine[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const requestRef = useRef(0)

  async function pickStyle(option: AppComboboxOption | null) {
    setStyle(option)
    setColor(null)
    setStyleColors([])
    setLines([])
    setError("")
    const request = ++requestRef.current
    if (!option) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const source = await loadStyleSizes(option.value)
      if (request !== requestRef.current) return
      setLines(source.sizes.map((size) => ({ size, checked: true, quantity: "" })))
      setStyleColors(source.colors)
      if (source.colors.length === 1) setColor(source.colors[0])
      if (source.sizes.length === 0) setError("This style has no sizes. Add them on the style first.")
    } catch (caughtError) {
      if (request !== requestRef.current) return
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load this style's sizes.")
    } finally {
      if (request === requestRef.current) setLoading(false)
    }
  }

  // The style's own colors when it has any, else every color.
  async function loadColors(params: AppComboboxLoadParams) {
    if (styleColors.length === 0) return loadColorOptions(params)
    const query = params.query.trim().toLowerCase()
    return {
      items: styleColors.filter((option) => !query || option.label.toLowerCase().includes(query)),
      hasNextPage: false,
    }
  }

  function updateLine(index: number, patch: Partial<SizeLine>) {
    setLines((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)))
  }

  const checkedLines = lines.filter((line) => line.checked)
  const allChecked = lines.length > 0 && checkedLines.length === lines.length
  const canAdd = Boolean(style) && checkedLines.length > 0 && !loading

  function submit() {
    if (!style || checkedLines.length === 0) return
    onAdd({
      pono: pono.trim(),
      deliveryDate,
      style,
      color,
      sizes: checkedLines.map((line) => ({ size: line.size, quantity: line.quantity.trim() || "0" })),
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-xl gap-0 overflow-hidden rounded-xl p-0">
        <form
          className="grid max-h-[90dvh] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <DialogHeader className="border-b border-slate-200/70 px-5 py-3 dark:border-white/10">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Layers className="size-4" />
              Add rows by style
            </DialogTitle>
            <DialogDescription className="text-xs">
              একটি স্টাইল বাছুন: টিক দেওয়া প্রতিটি সাইজের জন্য একটি PO Details সারি যোগ হবে।
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 space-y-4 overflow-y-auto px-5 py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0 space-y-1 sm:col-span-2">
                <Label className="text-xs font-semibold">
                  Style <span className="text-red-500">*</span>
                </Label>
                <AppCombobox
                  value={style}
                  onValueChange={(option) => void pickStyle(option)}
                  loadItems={loadStyleOptions}
                  placeholder="Search style"
                  emptyMessage="No style of the job's buyer matches."
                  showClear={Boolean(style)}
                  inputClassName={INPUT_CLASS}
                  contentClassName="rounded-lg"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <Label className="text-xs font-semibold">PO Number</Label>
                <Input
                  className={INPUT_CLASS}
                  value={pono}
                  onChange={(event) => setPono(event.target.value)}
                  placeholder="Input PO number"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <Label className="text-xs font-semibold">Delivery date</Label>
                <AppDatePicker className={INPUT_CLASS} value={deliveryDate} onValueChange={setDeliveryDate} />
              </div>
              <div className="min-w-0 space-y-1 sm:col-span-2">
                <Label className="text-xs font-semibold">Color</Label>
                <AppCombobox
                  // A new list of colors once a style is picked.
                  key={style?.value ?? "none"}
                  value={color}
                  onValueChange={setColor}
                  loadItems={loadColors}
                  placeholder={styleColors.length > 0 ? "Search the style's colors" : "Search color"}
                  showClear={Boolean(color)}
                  inputClassName={INPUT_CLASS}
                  contentClassName="rounded-lg"
                />
              </div>
            </div>

            <div className="w-full min-w-0 overflow-x-auto rounded-md border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId="job-style-sizes" columns={STYLE_SIZE_COLUMNS} className="border-collapse text-xs">
                <thead>
                  <tr className="h-8 border-b bg-slate-50/80 dark:bg-white/[0.03]">
                    <AppGridTh column="select" className="px-2 text-left">
                      <Checkbox
                        aria-label="Tick every size"
                        checked={allChecked ? true : checkedLines.length > 0 ? "indeterminate" : false}
                        disabled={lines.length === 0}
                        onCheckedChange={(checked) =>
                          setLines((current) => current.map((line) => ({ ...line, checked: checked === true })))
                        }
                      />
                    </AppGridTh>
                    <AppGridTh column="size" className="px-2 text-left font-medium">Size</AppGridTh>
                    <AppGridTh column="qty" className="px-2 text-left font-medium">Quantity</AppGridTh>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={3} className="px-2 py-6 text-center text-slate-500">
                        <Loader2 className="mx-auto size-4 animate-spin" />
                      </td>
                    </tr>
                  ) : lines.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-2 py-6 text-center text-slate-500 dark:text-slate-400">
                        {error || "Pick a style to list its sizes."}
                      </td>
                    </tr>
                  ) : (
                    lines.map((line, index) => (
                      <tr key={line.size.value} className="border-b last:border-b-0">
                        <td className="px-2 py-1">
                          <Checkbox
                            aria-label={`Add size ${line.size.label}`}
                            checked={line.checked}
                            onCheckedChange={(checked) => updateLine(index, { checked: checked === true })}
                          />
                        </td>
                        <td className="px-2 py-1">{line.size.label}</td>
                        <td className="px-2 py-1">
                          <Input
                            className="h-7 rounded-sm px-1.5 text-xs"
                            value={line.quantity}
                            onChange={(event) => updateLine(index, { quantity: event.target.value })}
                            inputMode="decimal"
                            placeholder="Quantity"
                            disabled={!line.checked}
                            {...appGridCell(GRID_ID, index, 0)}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </AppGridTable>
            </div>
            {error && lines.length > 0 ? <p className="text-xs text-red-600 dark:text-red-300">{error}</p> : null}
          </div>

          <DialogFooter className="border-t border-slate-200/70 px-5 py-3 dark:border-white/10">
            <Button type="button" variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="rounded-xl" disabled={!canAdd}>
              Add {checkedLines.length > 0 ? `${checkedLines.length} row${checkedLines.length === 1 ? "" : "s"}` : "rows"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
