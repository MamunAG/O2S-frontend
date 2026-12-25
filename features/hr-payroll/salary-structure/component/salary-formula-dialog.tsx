"use client"

import { useLayoutEffect, useMemo, useRef, useState } from "react"
import { ChevronDown, Delete } from "lucide-react"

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
import { checkFormula, FORMULA_EXAMPLES, FORMULA_VARIABLE_GROUPS, insertFormulaKey, removeBeforeCaret, type FormulaKey } from "../salary-formula"
import type { ComponentFormRow } from "../salary-structure.types"

// The app's keypad layout (as TNA's formula dialog): four keys a row, brackets and / * on top.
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
const KEY = "h-8 rounded-lg px-0 text-sm font-semibold sm:h-7"
// An example value: a small number box with only a bottom line (no spinner), text-base on phones so iOS does not zoom.
const SAMPLE_INPUT =
  "h-6 w-16 rounded-none border-0 border-b border-slate-300 bg-transparent px-0.5 py-0 text-base tabular-nums shadow-none focus-visible:border-blue-500 focus-visible:ring-0 sm:h-5 sm:text-xs md:text-xs dark:border-white/20 dark:bg-transparent [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
const PANEL_TITLE = "text-sm font-semibold text-slate-950 dark:text-slate-50"
const HELP = "text-[11px] text-slate-500 dark:text-slate-400"
const CHIP = "h-auto min-h-7 max-w-full flex-col items-start gap-0 rounded-lg px-2 py-1 text-left whitespace-normal"
const money = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 2 })
const SMALL_WORDS = new Set(["a", "an", "and", "in", "of", "the", "to"])
/** "Days in the period" → "Days in the Period": an example value's label. */
const titleCase = (text: string) =>
  text.replace(/[A-Za-z]+/g, (word, offset: number) => (offset > 0 && SMALL_WORDS.has(word.toLowerCase()) ? word : word[0].toUpperCase() + word.slice(1)))

// Each example worked out once, with its own values (the rest take their sample), so the card can show what it gives.
const EXAMPLES = FORMULA_EXAMPLES.map((item) => {
  const check = checkFormula(item.formula, "", new Map())
  const result = check.example(item.values)
  return {
    ...item,
    given: check.inputs.map((input) => `${input.code} ${money(item.values[input.code] ?? input.sample)}`).join(" · "),
    result: "value" in result ? money(result.value) : null,
  }
})

/** Opens / closes a helper card: "Show n" while closed, "Hide" while open. */
function CollapseToggle({ open, count, controls, onToggle }: { open: boolean; count: number; controls: string; onToggle: () => void }) {
  return (
    <Button type="button" variant="outline" size="sm" className="h-6 shrink-0 gap-1 rounded-lg px-2 text-xs" aria-expanded={open} aria-controls={controls} onClick={onToggle}>
      {open ? "Hide" : `Show ${count}`}
      <ChevronDown className={cn("size-3 transition-transform", open && "rotate-180")} />
    </Button>
  )
}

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
  // The examples card starts closed, so the value buttons are near the top.
  const [showExamples, setShowExamples] = useState(false)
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

        {/* Pressing a button keeps the caret in the formula box. */}
        <div
          className="flex min-h-0 min-w-0 flex-1 flex-col"
          onMouseDown={(event) => {
            if ((event.target as HTMLElement).closest("button")) event.preventDefault()
          }}
        >
          {/* Formula and keypad stay pinned at the top; only the value lists under them scroll. */}
          <div className="grid shrink-0 gap-2 border-b border-slate-200/70 bg-slate-50/60 px-4 py-2 sm:grid-cols-[minmax(0,1fr)_236px] sm:px-6 dark:border-white/10 dark:bg-white/2">
            <section className={cn(PANEL, "flex flex-col gap-1.5 p-2")}>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="salary-formula" className={PANEL_TITLE}>Formula</label>
                <Button type="button" variant="outline" size="sm" className="h-6 rounded-lg px-2 text-xs" disabled={!formula} onClick={() => write({ formula: "", caret: 0 })}>
                  Clear
                </Button>
              </div>
              <Textarea
                id="salary-formula"
                ref={input}
                value={formula}
                rows={3}
                maxLength={2000}
                spellCheck={false}
                autoCapitalize="characters"
                placeholder="BASE * 0.5"
                aria-invalid={Boolean(check?.problem)}
                aria-describedby="salary-formula-result"
                className="field-sizing-fixed min-h-18 flex-1 resize-none py-1.5 font-mono text-base wrap-break-word md:text-sm"
                onChange={(event) => {
                  caret.current = { start: event.target.selectionStart, end: event.target.selectionEnd }
                  setFormula(event.target.value)
                }}
                onSelect={(event) => {
                  caret.current = { start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd }
                }}
              />
              {/* The example's values sit right before its result: change one and the result follows. Never saved. */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                {check && !check.problem
                  ? check.inputs.map((item) => (
                      <label key={item.code} className="inline-flex min-w-0 items-center gap-1" title={`${item.code}: শুধু ফলাফল মিলিয়ে দেখার জন্য, সেভ হয় না।`}>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Example {titleCase(item.label)}</span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          className={SAMPLE_INPUT}
                          value={samples[item.code] ?? String(item.sample)}
                          onChange={(event) => setSamples((current) => ({ ...current, [item.code]: event.target.value }))}
                        />
                      </label>
                    ))
                  : null}
                <p id="salary-formula-result" aria-live="polite">
                  {!check ? (
                    <span className="text-slate-500 dark:text-slate-400">No formula yet.</span>
                  ) : check.problem ? (
                    <span className="text-red-700 dark:text-red-300">{check.problem}</span>
                  ) : example && "value" in example ? (
                    <span className="font-medium text-emerald-700 dark:text-emerald-300">
                      {check.inputs.length ? "→ " : ""}Example result: {money(example.value)}
                    </span>
                  ) : (
                    <span className="text-amber-700 dark:text-amber-300">No example: {example?.problem}</span>
                  )}
                </p>
              </div>
            </section>

            <section className={cn(PANEL, "p-2")} role="group" aria-label="Keypad">
              <div className="grid grid-cols-4 gap-1">
                {KEYPAD.map((key) => (
                  <Button key={key.text} type="button" variant={key.kind === "operator" ? "default" : "outline"} className={KEY} onClick={() => press(key)}>
                    {key.text}
                  </Button>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  className={KEY}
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

          <ScrollArea className={HR_SCROLL_AREA_CLASS} viewportClassName={HR_SCROLL_VIEWPORT_CLASS}>
            <div className="grid gap-3 px-4 py-3 sm:px-6">
              {/* A dotted border marks it as help, apart from the cards of buttons that write into the formula. */}
              <section className={cn(PANEL, "space-y-2 border-2 border-dotted border-slate-300 dark:border-white/20")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className={PANEL_TITLE}>Formula examples</p>
                    <p className={HELP}>
                      কাজের কিছু উদাহরণ, সহজ থেকে জটিল। ফর্মুলায় বা Use-এ ক্লিক করলে সেটি উপরের বক্সে বসে (আগের লেখা বদলে যায়), তারপর নিজের মতো বদলান।
                      BASE-এর জায়গায় এই কাঠামোর কোনো উপাদানের কোডও (যেমন BASIC) দিতে পারেন।
                    </p>
                  </div>
                  <CollapseToggle open={showExamples} count={EXAMPLES.length} controls="salary-formula-examples" onToggle={() => setShowExamples((open) => !open)} />
                </div>
                {showExamples ? (
                  <ul id="salary-formula-examples" className="grid gap-2 lg:grid-cols-2">
                    {EXAMPLES.map((item) => {
                      const use = () => write({ formula: item.formula, caret: item.formula.length })
                      return (
                        <li key={item.title} className="min-w-0 space-y-1 rounded-lg border border-slate-200/80 p-2 dark:border-white/10">
                          <div className="flex items-center justify-between gap-2">
                            <p className="min-w-0 truncate text-xs font-semibold" title={item.title}>{item.title}</p>
                            <Button type="button" size="sm" className="h-6 shrink-0 rounded-lg px-2 text-xs" title="Put this formula in the formula box" onClick={use}>
                              Use
                            </Button>
                          </div>
                          <button
                            type="button"
                            title="Put this formula in the formula box"
                            className="block w-full rounded-md bg-slate-100 px-2 py-1 text-left font-mono text-xs break-all text-slate-900 hover:bg-blue-50 hover:text-blue-800 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none dark:bg-white/5 dark:text-slate-100 dark:hover:bg-blue-500/10 dark:hover:text-blue-200"
                            onClick={use}
                          >
                            {item.formula}
                          </button>
                          <p className={HELP}>{item.note}</p>
                          {item.result ? (
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                              {item.given} → <span className="font-semibold text-emerald-700 dark:text-emerald-300">{item.result}</span>
                            </p>
                          ) : null}
                        </li>
                      )
                    })}
                  </ul>
                ) : null}
              </section>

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
        </div>

        <div className={HR_DIALOG_FOOTER_CLASS}>
          <DialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
            <Button type="button" variant="outline" className={HR_CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" className={HR_SAVE_BUTTON_CLASS} disabled={!check || Boolean(check.problem)} onClick={() => onSave(formula.trim())}>
              {/* Hands the formula back to the structure form, whose own Save saves it: no save icon (R21). */}
              Set formula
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
