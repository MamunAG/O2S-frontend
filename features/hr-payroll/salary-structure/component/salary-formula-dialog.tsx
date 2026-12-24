"use client"

import { useLayoutEffect, useMemo, useRef, useState } from "react"
import { Delete, FileText } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import {
  HR_CANCEL_BUTTON_CLASS,
  HR_DIALOG_BUTTONS_CLASS,
  HR_DIALOG_FOOTER_CLASS,
  HR_DIALOG_HEADER_CLASS,
  HR_SAVE_BUTTON_CLASS,
  HR_SCROLL_AREA_CLASS,
  HR_SCROLL_VIEWPORT_CLASS,
} from "../../shared/hr-form-dialog"
import { checkFormula, FORMULA_VARIABLE_GROUPS, insertFormulaKey, removeBeforeCaret, type FormulaKey } from "../salary-formula"
import type { ComponentFormRow } from "../salary-structure.types"

const KEYPAD: FormulaKey[] = [
  { kind: "mark", text: "(" },
  { kind: "mark", text: ")" },
  { kind: "operator", text: "/" },
  { kind: "operator", text: "*" },
  { kind: "digit", text: "7" },
  { kind: "digit", text: "8" },
  { kind: "digit", text: "9" },
  { kind: "operator", text: "-" },
  { kind: "digit", text: "4" },
  { kind: "digit", text: "5" },
  { kind: "digit", text: "6" },
  { kind: "operator", text: "+" },
  { kind: "digit", text: "1" },
  { kind: "digit", text: "2" },
  { kind: "digit", text: "3" },
  { kind: "operator", text: "%" },
  { kind: "digit", text: "0" },
  { kind: "digit", text: "." },
  { kind: "mark", text: "," },
]
const COMPARISONS = [">", "<", ">=", "<=", "==", "!="]
const FUNCTIONS = [
  { name: "IF", hint: "IF(condition, value when true, value when false)" },
  { name: "MIN", hint: "MIN(a, b): the smaller one" },
  { name: "MAX", hint: "MAX(a, b): the larger one" },
  { name: "ROUND", hint: "ROUND(value, decimals)" },
  { name: "FLOOR", hint: "FLOOR(value): rounds down" },
  { name: "CEIL", hint: "CEIL(value): rounds up" },
  { name: "ABS", hint: "ABS(value): without the minus sign" },
]
const PANEL = "min-w-0 rounded-xl border border-slate-200/80 bg-white p-3 dark:border-white/10 dark:bg-slate-950/40"
const PANEL_TITLE = "text-sm font-semibold text-slate-950 dark:text-slate-50"
const HELP = "text-[11px] text-slate-500 dark:text-slate-400"
const CHIP = "h-auto min-h-7 max-w-full flex-col items-start gap-0 rounded-lg px-2 py-1 text-left whitespace-normal"
const money = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 2 })

/** One value button: its code, as the formula shows it, over its name. */
function ValueButton({ code, label, disabled, title, onClick }: { code: string; label: string; disabled?: boolean; title?: string; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" className={CHIP} disabled={disabled} title={title} onClick={onClick}>
      <span className="font-mono text-xs font-medium break-all">{code}</span>
      <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">{label}</span>
    </Button>
  )
}

function SalaryFormulaDialogContent({
  row,
  rows,
  onOpenChange,
  onSave,
}: {
  row: ComponentFormRow
  rows: ComponentFormRow[]
  onOpenChange: (open: boolean) => void
  onSave: (formula: string) => void
}) {
  const [formula, setFormula] = useState(row.formula)
  const [samples, setSamples] = useState<Record<string, string>>({})
  const input = useRef<HTMLTextAreaElement>(null)
  // Where a button writes: kept here because the text box loses its selection while it is not focused.
  const caret = useRef({ start: row.formula.length, end: row.formula.length })
  const moveCaret = useRef(false)

  // After a button changed the text, the caret goes behind what it wrote (the browser would leave it at the end).
  useLayoutEffect(() => {
    if (!moveCaret.current) return
    moveCaret.current = false
    if (document.activeElement === input.current) input.current?.setSelectionRange(caret.current.start, caret.current.end)
  }, [formula])

  const code = row.code.toUpperCase()
  const components = useMemo(() => rows.filter((item) => item.code), [rows])
  const check = useMemo(
    () =>
      formula.trim()
        ? checkFormula(
            formula.trim(),
            code,
            new Map(components.filter((item) => item.key !== row.key).map((item) => [item.code.toUpperCase(), item.formula])),
          )
        : null,
    [formula, code, components, row.key],
  )
  const example = check && !check.problem ? check.example(Object.fromEntries(Object.entries(samples).map(([name, value]) => [name, Number(value) || 0]))) : null

  function write(next: { formula: string; caret: number }) {
    caret.current = { start: next.caret, end: next.caret }
    moveCaret.current = next.formula !== formula
    if (!moveCaret.current && document.activeElement === input.current) input.current?.setSelectionRange(next.caret, next.caret)
    setFormula(next.formula)
  }
  const press = (key: FormulaKey) => write(insertFormulaKey(formula, caret.current.start, caret.current.end, key))
  const pressName = (text: string) => press({ kind: "name", text })

  return (
    // A picker, not an entry form: a centered dialog at most 90% of the screen on mobile (R16).
    <DialogContent className="h-[90dvh] max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] overflow-hidden p-0 sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:w-[min(980px,calc(100vw-2rem))] sm:max-w-[980px]">
      <div className="flex h-full min-h-0 min-w-0 flex-col">
        <div className={HR_DIALOG_HEADER_CLASS}>
          <DialogHeader className="gap-0.5">
            <DialogTitle>{row.code ? `Formula · ${row.code}` : "Formula"}</DialogTitle>
            <DialogDescription>বাটনে ক্লিক করে ফর্মুলা বানান; চাইলে বক্সে লিখেও বদলাতে পারেন। কার্সর যেখানে থাকবে, বাটনের লেখা সেখানে বসবে।</DialogDescription>
          </DialogHeader>
        </div>

        <ScrollArea className={HR_SCROLL_AREA_CLASS} viewportClassName={HR_SCROLL_VIEWPORT_CLASS}>
          {/* Pressing a button keeps the caret in the formula box. */}
          <div
            className="grid gap-3 px-4 py-3 sm:px-6"
            onMouseDown={(event) => {
              if ((event.target as HTMLElement).closest("button")) event.preventDefault()
            }}
          >
            <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
              <section className={cn(PANEL, "space-y-2")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="salary-formula" className={PANEL_TITLE}>Formula</label>
                  <Button type="button" variant="outline" size="sm" className="rounded-lg" disabled={!formula} onClick={() => write({ formula: "", caret: 0 })}>
                    Clear
                  </Button>
                </div>
                <Textarea
                  id="salary-formula"
                  ref={input}
                  value={formula}
                  rows={4}
                  maxLength={2000}
                  spellCheck={false}
                  autoCapitalize="characters"
                  placeholder="BASE * 0.5"
                  aria-invalid={Boolean(check?.problem)}
                  aria-describedby="salary-formula-result"
                  className="min-h-24 font-mono text-base break-words md:text-sm"
                  onChange={(event) => {
                    caret.current = { start: event.target.selectionStart, end: event.target.selectionEnd }
                    setFormula(event.target.value)
                  }}
                  onSelect={(event) => {
                    caret.current = { start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd }
                  }}
                />
                <div id="salary-formula-result" aria-live="polite" className="text-xs">
                  {!check ? (
                    <p className="text-slate-500 dark:text-slate-400">No formula yet.</p>
                  ) : check.problem ? (
                    <p className="text-red-700 dark:text-red-300">{check.problem}</p>
                  ) : example && "value" in example ? (
                    <p className="font-medium text-emerald-700 dark:text-emerald-300">Example result: {money(example.value)}</p>
                  ) : (
                    <p className="text-amber-700 dark:text-amber-300">No example: {example?.problem}</p>
                  )}
                </div>
                {check?.inputs.length ? (
                  <div className="space-y-1 border-t border-slate-200/70 pt-2 dark:border-white/10">
                    <p className="text-xs font-medium">Example values</p>
                    <div className="grid gap-x-3 gap-y-1.5 sm:grid-cols-3">
                      {check.inputs.map((item) => (
                        <div key={item.code} className="min-w-0 space-y-0.5">
                          <label htmlFor={`sample-${item.code}`} className="block text-[11px] text-slate-600 dark:text-slate-300">{item.label}</label>
                          <Input
                            id={`sample-${item.code}`}
                            type="number"
                            inputMode="decimal"
                            step="any"
                            className="h-7"
                            value={samples[item.code] ?? String(item.sample)}
                            onChange={(event) => setSamples((current) => ({ ...current, [item.code]: event.target.value }))}
                          />
                        </div>
                      ))}
                    </div>
                    <p className={HELP}>এগুলো শুধু ফলাফল মিলিয়ে দেখার জন্য, সেভ হয় না। পেরোলে প্রত্যেক কর্মীর নিজের মান বসে।</p>
                  </div>
                ) : null}
              </section>

              <section className={PANEL}>
                <p className={cn(PANEL_TITLE, "mb-2")}>Keypad</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {KEYPAD.map((key) => (
                    <Button
                      key={key.text}
                      type="button"
                      variant={key.kind === "operator" ? "default" : "outline"}
                      className="h-10 rounded-lg text-base font-semibold sm:h-9"
                      onClick={() => press(key)}
                    >
                      {key.text}
                    </Button>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-lg sm:h-9"
                    aria-label="Remove the last item"
                    title="Remove the last item"
                    disabled={!formula}
                    onClick={() => write(removeBeforeCaret(formula, caret.current.start, caret.current.end))}
                  >
                    <Delete className="size-4" />
                  </Button>
                </div>
              </section>
            </div>

            <section className={cn(PANEL, "space-y-2")}>
              <div>
                <p className={PANEL_TITLE}>Salary components</p>
                <p className={HELP}>এই কাঠামোর অন্য উপাদান। এখানে না থাকলে আগের ফর্মে Add row দিয়ে উপাদানটি যোগ করুন।</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {components.map((item) => (
                  <ValueButton
                    key={item.key}
                    code={item.code}
                    label={item.name}
                    disabled={item.key === row.key}
                    title={item.key === row.key ? "A component cannot use itself" : undefined}
                    onClick={() => pressName(item.code)}
                  />
                ))}
                {!components.length ? <p className="text-xs text-slate-500 dark:text-slate-400">No component picked yet.</p> : null}
              </div>
            </section>

            <section className={cn(PANEL, "space-y-3")}>
              <div>
                <p className={PANEL_TITLE}>Payroll values</p>
                <p className={HELP}>পেরোল হিসাবের সময় প্রত্যেক কর্মীর জন্য এগুলো নিজে থেকে বসে। Attendance-এর দিনের মান ব্যবহার করলে পুরো মাসের হাজিরা আগে প্রসেস করতে হবে।</p>
              </div>
              {FORMULA_VARIABLE_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1">
                  <p className="text-xs font-medium">{group.title}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.variables.map((item) => (
                      <ValueButton key={item.code} code={item.code} label={item.label} onClick={() => pressName(item.code)} />
                    ))}
                  </div>
                </div>
              ))}
            </section>

            <section className={cn(PANEL, "space-y-2")}>
              <div>
                <p className={PANEL_TITLE}>Functions and comparisons</p>
                <p className={HELP}>শর্ত দিতে IF ব্যবহার করুন, যেমন IF(ABSENT_DAYS &gt; 0, 0, 500): অনুপস্থিতি থাকলে 0, না থাকলে 500। কমা চাপলে পরের মানের জায়গায় যায়।</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FUNCTIONS.map((item) => (
                  <Button key={item.name} type="button" variant="outline" className="h-8 rounded-lg px-2.5 font-mono text-xs" title={item.hint} onClick={() => press({ kind: "function", text: item.name })}>
                    {item.name}
                  </Button>
                ))}
                {COMPARISONS.map((text) => (
                  <Button key={text} type="button" className="h-8 min-w-9 rounded-lg px-2.5 font-mono text-xs" onClick={() => press({ kind: "operator", text })}>
                    {text}
                  </Button>
                ))}
              </div>
            </section>
          </div>
        </ScrollArea>

        <div className={HR_DIALOG_FOOTER_CLASS}>
          <DialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
            <Button type="button" variant="outline" className={HR_CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" className={HR_SAVE_BUTTON_CLASS} disabled={!check || Boolean(check.problem)} onClick={() => onSave(formula.trim())}>
              <FileText className="size-4 sm:size-3.5" />
              Save formula
            </Button>
          </DialogFooter>
        </div>
      </div>
    </DialogContent>
  )
}

/**
 * Builds the formula of one salary component (`row`; null = closed) from the structure's other components, the payroll's
 * values and a keypad, checking it and working out an example as it goes. It only hands the formula back to the form.
 */
export function SalaryFormulaDialog({
  row,
  rows,
  onOpenChange,
  onSave,
}: {
  row: ComponentFormRow | null
  rows: ComponentFormRow[]
  onOpenChange: (open: boolean) => void
  onSave: (formula: string) => void
}) {
  return (
    <Dialog open={Boolean(row)} onOpenChange={onOpenChange}>
      {row ? <SalaryFormulaDialogContent key={row.key} row={row} rows={rows} onOpenChange={onOpenChange} onSave={onSave} /> : null}
    </Dialog>
  )
}
