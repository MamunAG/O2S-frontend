/**
 * The salary formula language, as the API reads it (O2S-backend `Features/Hr/Payroll/FormulaEngine.cs`): the formula
 * dialog checks a formula and works out an example with it. The API's own check on save stays the one that counts.
 */

export type FormulaVariable = { code: string; label: string; sample: number }

/** What a payroll puts into a formula, by group, with a sample value for the example (a 30-day month fully worked). */
export const FORMULA_VARIABLE_GROUPS: Array<{ title: string; variables: FormulaVariable[] }> = [
  {
    title: "Salary and period",
    variables: [
      { code: "BASE", label: "Base amount", sample: 30000 },
      { code: "CALENDAR_DAYS", label: "Days in the period", sample: 30 },
      { code: "EMPLOYED_DAYS", label: "Days employed", sample: 30 },
    ],
  },
  {
    title: "Attendance",
    variables: [
      { code: "WORKING_DAYS", label: "Working days", sample: 26 },
      { code: "PAYABLE_DAYS", label: "Payable days", sample: 30 },
      { code: "PRESENT_DAYS", label: "Present days", sample: 26 },
      { code: "ABSENT_DAYS", label: "Absent days", sample: 0 },
      { code: "MISSING_PUNCH_DAYS", label: "Missing punch days", sample: 0 },
      { code: "HOLIDAY_DAYS", label: "Holidays", sample: 0 },
      { code: "WEEKLY_OFF_DAYS", label: "Weekly off days", sample: 4 },
      { code: "WORKED_HOURS", label: "Worked hours", sample: 208 },
      { code: "OVERTIME_HOURS", label: "Approved overtime hours", sample: 0 },
      { code: "APPROVED_OT_MINUTES", label: "Approved overtime minutes", sample: 0 },
      { code: "LATE_MINUTES", label: "Late minutes", sample: 0 },
      { code: "EARLY_EXIT_MINUTES", label: "Early exit minutes", sample: 0 },
    ],
  },
  {
    title: "Leave",
    variables: [
      { code: "LEAVE_DAYS", label: "All leave days", sample: 0 },
      { code: "PAID_LEAVE_DAYS", label: "Paid leave days", sample: 0 },
      { code: "UNPAID_LEAVE_DAYS", label: "Unpaid leave days", sample: 0 },
    ],
  },
  {
    title: "Loan, tax and provident fund",
    variables: [
      { code: "LOAN_DEDUCTION", label: "Loan installment due", sample: 0 },
      { code: "LOAN_OUTSTANDING", label: "Loan still owed", sample: 0 },
      { code: "TAX_DEDUCTION", label: "Income tax", sample: 0 },
      { code: "PF_EMPLOYEE", label: "Provident fund, employee", sample: 0 },
      { code: "PF_EMPLOYER", label: "Provident fund, company", sample: 0 },
    ],
  },
]

/**
 * Worked formulas the dialog shows to explain the language, from simple to involved: payroll values only (a structure's
 * own codes differ), each with the values its example is worked out with (the rest take their sample) and a Bangla note.
 */
export const FORMULA_EXAMPLES: Array<{ title: string; formula: string; note: string; values: Record<string, number> }> = [
  {
    title: "Basic from gross",
    formula: "ROUND((BASE - 2450) / 1.5, 0)",
    note: "BASE যখন গ্রস বেতন: চিকিৎসা 750 + যাতায়াত 450 + খাদ্য 1250 = 2450 বাদ দিয়ে 1.5 দিয়ে ভাগ (কারণ বাড়ি ভাড়া বেসিকের 50%)। ROUND(…, 0) পূর্ণ টাকায় আনে।",
    values: {},
  },
  {
    title: "House rent, 50% of basic",
    formula: "ROUND((BASE - 2450) / 1.5 * 0.5, 0)",
    note: "উপরের বেসিকের অর্ধেক। বেসিক আলাদা উপাদান হলে (যেমন কোড BASIC) শুধু BASIC * 0.5 লিখুন।",
    values: {},
  },
  {
    title: "Pay for payable days",
    formula: "ROUND(BASE / CALENDAR_DAYS * PAYABLE_DAYS, 2)",
    note: "এক দিনের বেতন (BASE / CALENDAR_DAYS) × যত দিনের বেতন পাওনা। বন্ধনী আগে হিসাব হয়, তারপর গুণ-ভাগ, শেষে যোগ-বিয়োগ।",
    values: { PAYABLE_DAYS: 27 },
  },
  {
    title: "Joined or left mid-month",
    formula: "IF(EMPLOYED_DAYS < CALENDAR_DAYS, ROUND(BASE / CALENDAR_DAYS * EMPLOYED_DAYS, 2), BASE)",
    note: "মাসের মাঝে যোগ দিলে বা চলে গেলে যত দিন চাকরিতে ছিলেন তত দিনের বেতন; পুরো মাস থাকলে পুরো BASE।",
    values: { EMPLOYED_DAYS: 18 },
  },
  {
    title: "Absence deduction",
    formula: "ROUND(BASE / CALENDAR_DAYS * (ABSENT_DAYS + UNPAID_LEAVE_DAYS), 2)",
    note: "অনুপস্থিত ও বিনা বেতনের ছুটির দিনের বেতন কাটা। Deduction ধরনের উপাদানে ব্যবহার করুন, তাহলে ফলটা বেতন থেকে বাদ যায়।",
    values: { ABSENT_DAYS: 2, UNPAID_LEAVE_DAYS: 1 },
  },
  {
    title: "Attendance bonus",
    formula: "IF(ABSENT_DAYS + UNPAID_LEAVE_DAYS == 0, IF(LATE_MINUTES <= 30, 500, 250), 0)",
    note: "অনুপস্থিতি বা বিনা বেতনের ছুটি না থাকলে: মোট দেরি 30 মিনিটের মধ্যে হলে 500, বেশি হলে 250; অনুপস্থিতি থাকলে 0। IF-এর ভেতরে আরেকটি IF।",
    values: { LATE_MINUTES: 45 },
  },
  {
    title: "Overtime at double the hourly basic",
    formula: "ROUND((BASE - 2450) / 1.5 / 208 * 2 * OVERTIME_HOURS, 2)",
    note: "শ্রম আইনে ঘণ্টার হার = বেসিক / 208 × 2; তাকে অনুমোদিত ওভারটাইম ঘণ্টা দিয়ে গুণ।",
    values: { OVERTIME_HOURS: 20 },
  },
  {
    title: "Late deduction per full hour",
    formula: "FLOOR(LATE_MINUTES / 60) * ROUND(BASE / CALENDAR_DAYS / 8, 2)",
    note: "প্রতি পূর্ণ এক ঘণ্টা দেরিতে এক ঘণ্টার বেতন কাটা (দিনে 8 ঘণ্টা ধরে)। FLOOR ভগ্নাংশ ফেলে দেয়: 150 মিনিট = 2 ঘণ্টা।",
    values: { LATE_MINUTES: 150 },
  },
  {
    title: "Allowance with a floor and a cap",
    formula: "MIN(MAX(BASE * 0.1, 1000), 5000)",
    note: "BASE-এর 10%, তবে কমপক্ষে 1000 আর সর্বোচ্চ 5000। MAX নিচের সীমা বসায়, MIN উপরের সীমা: এখানে 800 কম, তাই 1000।",
    values: { BASE: 8000 },
  },
  {
    title: "Loan installment, never more than owed",
    formula: "MIN(LOAN_DEDUCTION, LOAN_OUTSTANDING)",
    note: "কিস্তি কাটা, তবে যত টাকা বাকি তার বেশি নয়: শেষ কিস্তিতে শুধু বাকিটুকু কাটে।",
    values: { LOAN_DEDUCTION: 5000, LOAN_OUTSTANDING: 3200 },
  },
]

const VARIABLES = new Map<string, FormulaVariable>(
  [
    ...FORMULA_VARIABLE_GROUPS.flatMap((group) => group.variables),
    // Always 0 unless the payroll run gives them as an input, so they have no button; typed in, they are accepted.
    { code: "ARREARS", label: "Arrears (run input)", sample: 0 },
    { code: "BONUS", label: "Bonus (run input)", sample: 0 },
    { code: "GRATUITY", label: "Gratuity (run input)", sample: 0 },
  ].map((variable) => [variable.code, variable]),
)
const INPUT_PREFIX = "INPUT_"
const isVariable = (code: string) => VARIABLES.has(code) || code.startsWith(INPUT_PREFIX)
const MAX_LENGTH = 2000

const roundAway = (value: number, digits: number) => {
  const scale = 10 ** Math.min(10, Math.max(0, Math.trunc(digits)))
  return (Math.sign(value) * Math.round(Number((Math.abs(value) * scale).toPrecision(15)))) / scale
}

/** Each function with the fewest arguments it takes. IF is worked out in `evaluate`: only the branch it takes. */
const FUNCTIONS: Record<string, { min: number; run: (args: number[]) => number }> = {
  MIN: { min: 1, run: (args) => Math.min(...args) },
  MAX: { min: 1, run: (args) => Math.max(...args) },
  ROUND: { min: 1, run: (args) => roundAway(args[0], args[1] ?? 0) },
  FLOOR: { min: 1, run: (args) => Math.floor(args[0]) },
  CEIL: { min: 1, run: (args) => Math.ceil(args[0]) },
  ABS: { min: 1, run: (args) => Math.abs(args[0]) },
  COALESCE: { min: 1, run: (args) => args[0] },
  IF: { min: 2, run: () => 0 },
}

type Token = { kind: "number" | "name" | "operator" | "(" | ")" | ","; text: string }
type Node =
  | { kind: "number"; value: number }
  | { kind: "variable"; name: string }
  | { kind: "negate"; operand: Node }
  | { kind: "call"; name: string; args: Node[] }
  | { kind: "binary"; operator: string; left: Node; right: Node }

function tokenize(formula: string): Token[] {
  const tokens: Token[] = []
  const pattern = /\s+|(\d+\.?\d*|\.\d+)|([A-Za-z_][\w.]*)|(>=|<=|==|!=|[-+*/%<>])|([(),])|([\s\S])/g
  for (const [, number, name, operator, mark, other] of formula.matchAll(pattern)) {
    if (number) tokens.push({ kind: "number", text: number })
    else if (name) tokens.push({ kind: "name", text: name.toUpperCase() })
    else if (operator) tokens.push({ kind: "operator", text: operator })
    else if (mark) tokens.push({ kind: mark as "(" | ")" | ",", text: mark })
    else if (other) throw new Error(`"${other}" cannot be used in a formula.`)
  }
  return tokens
}

function parse(formula: string): Node {
  if (formula.length > MAX_LENGTH) throw new Error(`A formula can have at most ${MAX_LENGTH} characters.`)
  const tokens = tokenize(formula)
  let position = 0
  const next = () => tokens[position]
  const isOperator = (operators: string[]) => next()?.kind === "operator" && operators.includes(next().text)
  const unexpected = () => new Error(next() ? `"${next().text}" is not expected here.` : "The formula is not finished.")
  const close = () => {
    if (next()?.kind !== ")") throw next() ? unexpected() : new Error('A ")" is missing.')
    position += 1
  }

  const level = (operators: string[], inner: () => Node) => (): Node => {
    let left = inner()
    while (isOperator(operators)) {
      const operator = tokens[position++].text
      left = { kind: "binary", operator, left, right: inner() }
    }
    return left
  }
  const primary = (): Node => {
    const token = next()
    if (token?.kind === "number") {
      position += 1
      return { kind: "number", value: Number(token.text) }
    }
    if (token?.kind === "(") {
      position += 1
      const inner = comparison()
      close()
      return inner
    }
    if (token?.kind !== "name") throw unexpected()
    position += 1
    if (next()?.kind !== "(") return { kind: "variable", name: token.text }
    position += 1
    const args: Node[] = []
    if (next()?.kind !== ")") {
      args.push(comparison())
      while (next()?.kind === ",") {
        position += 1
        args.push(comparison())
      }
    }
    close()
    if (!Object.hasOwn(FUNCTIONS, token.text)) throw new Error(`${token.text} is not a function.`)
    const { min } = FUNCTIONS[token.text]
    if (args.length < min) throw new Error(`${token.text} needs at least ${min} value${min === 1 ? "" : "s"}.`)
    return { kind: "call", name: token.text, args }
  }
  const unary = (): Node => {
    if (!isOperator(["+", "-"])) return primary()
    const operator = tokens[position++].text
    const operand = unary()
    return operator === "-" ? { kind: "negate", operand } : operand
  }
  const multiplicative = level(["*", "/", "%"], unary)
  const additive = level(["+", "-"], multiplicative)
  const comparison = level([">", "<", ">=", "<=", "==", "!="], additive)

  const root = comparison()
  if (position < tokens.length) throw unexpected()
  return root
}

function namesIn(node: Node, names = new Set<string>()): Set<string> {
  if (node.kind === "variable") names.add(node.name)
  else if (node.kind === "negate") namesIn(node.operand, names)
  else if (node.kind === "call") node.args.forEach((arg) => namesIn(arg, names))
  else if (node.kind === "binary") {
    namesIn(node.left, names)
    namesIn(node.right, names)
  }
  return names
}

function evaluate(node: Node, valueOf: (name: string) => number): number {
  switch (node.kind) {
    case "number":
      return node.value
    case "variable":
      return valueOf(node.name)
    case "negate":
      return -evaluate(node.operand, valueOf)
    case "call": {
      if (node.name !== "IF") return FUNCTIONS[node.name].run(node.args.map((arg) => evaluate(arg, valueOf)))
      const branch = evaluate(node.args[0], valueOf) !== 0 ? node.args[1] : node.args[2]
      return branch ? evaluate(branch, valueOf) : 0
    }
    case "binary": {
      const left = evaluate(node.left, valueOf)
      const right = evaluate(node.right, valueOf)
      switch (node.operator) {
        case "+": return left + right
        case "-": return left - right
        case "*": return left * right
        case "/":
        case "%":
          if (right === 0) throw new Error("These values divide by zero.")
          return node.operator === "/" ? left / right : left % right
        case ">": return left > right ? 1 : 0
        case "<": return left < right ? 1 : 0
        case ">=": return left >= right ? 1 : 0
        case "<=": return left <= right ? 1 : 0
        case "==": return left === right ? 1 : 0
        default: return left !== right ? 1 : 0
      }
    }
  }
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "The formula cannot be read.")

export type FormulaCheck = {
  /** Why the formula cannot be used; empty when it can. */
  problem: string
  /** The payroll values the example needs, through the other components too. */
  inputs: FormulaVariable[]
  /** Works out the example with these values (a sample value where one is missing), or says why it cannot. */
  example: (values: Record<string, number>) => { value: number } | { problem: string }
}

/** Checks `formula` as the formula of `code`, among the structure's other components (`others`: code → formula). */
export function checkFormula(formula: string, code: string, others: Map<string, string>): FormulaCheck {
  const failed = (problem: string): FormulaCheck => ({ problem, inputs: [], example: () => ({ problem }) })
  const nodes = new Map<string, Node>()
  const inputs = new Map<string, FormulaVariable>()
  let root: Node
  try {
    root = parse(formula)
  } catch (error) {
    return failed(messageOf(error))
  }
  const own = [...namesIn(root)]
  if (code && own.includes(code)) return failed(`${code} cannot use itself.`)
  const unknown = own.filter((name) => !others.has(name) && !isVariable(name))
  if (unknown.length) return failed(`${unknown.join(", ")} is not a payroll value or a component of this structure.`)

  // The components it is worked out from. One that is not ready yet only stops the example; a circle is refused.
  let notReady = ""
  let circle = ""
  const collect = (node: Node, path: string[]) => {
    for (const name of namesIn(node)) {
      if (code && name === code) circle ||= `${path[path.length - 1]} already uses ${code}, so the two would go in a circle.`
      else if (path.includes(name)) notReady ||= `${name} goes in a circle.`
      else if (others.has(name)) {
        if (!nodes.has(name)) {
          try {
            nodes.set(name, parse(others.get(name) ?? ""))
          } catch {
            notReady ||= `${name} has no working formula yet.`
            continue
          }
        }
        collect(nodes.get(name)!, [...path, name])
      } else if (isVariable(name)) inputs.set(name, VARIABLES.get(name) ?? { code: name, label: "Run input", sample: 0 })
      else notReady ||= `${path[path.length - 1]} has no working formula yet.`
    }
  }
  collect(root, [])
  if (circle) return failed(circle)

  return {
    problem: "",
    inputs: [...inputs.values()],
    example: (values) => {
      if (notReady) return { problem: notReady }
      const valueOf = (name: string): number => {
        const node = nodes.get(name)
        return node ? evaluate(node, valueOf) : (values[name] ?? inputs.get(name)?.sample ?? 0)
      }
      try {
        const value = evaluate(root, valueOf)
        return Number.isFinite(value) ? { value } : { problem: "The result is too large." }
      } catch (error) {
        return { problem: messageOf(error) }
      }
    },
  }
}

export type FormulaKey = { kind: "digit" | "operator" | "name" | "function" | "mark"; text: string }

/** Puts a button's text at the caret (over the selection), with the spaces a reader expects; answers the new caret too. */
export function insertFormulaKey(formula: string, start: number, end: number, key: FormulaKey) {
  let before = formula.slice(0, start)
  let after = formula.slice(end)
  let text = key.text
  let caretBack = 0
  // A function comes with its commas and ")": pressing one that is already there steps over it, to the next value.
  const ready = key.kind === "mark" && start === end ? /^\s*([,)])\s*/.exec(after) : null
  if (ready && ready[1] === text && (text === "," || formula.split("(").length === formula.split(")").length)) {
    return { formula, caret: start + (text === "," ? ready[0].length : ready[0].trimEnd().length) }
  }
  const spaced = () => (!before || /[\s(]$/.test(before) ? "" : " ")
  if (key.kind === "digit") {
    if (/([A-Za-z_][\w.]*|[),])$/.test(before)) text = ` ${text}`
  } else if (key.kind === "operator") {
    before = before.trimEnd()
    after = after.trimStart()
    text = `${before && !before.endsWith("(") ? " " : ""}${text} `
  } else if (key.kind === "mark") {
    if (text === "(") text = spaced() + text
    else {
      before = before.trimEnd()
      if (text === ",") {
        after = after.trimStart()
        text = ", "
      }
    }
  } else if (key.kind === "function") {
    const rest = text === "IF" ? ", , )" : text === "ROUND" ? ", 0)" : text === "MIN" || text === "MAX" ? ", )" : ")"
    text = `${spaced()}${text}(${rest}`
    caretBack = rest.length
  } else {
    text = spaced() + text
  }
  if (key.kind !== "operator" && key.kind !== "mark" && /^[A-Za-z_]/.test(after)) after = ` ${after}`
  return { formula: before + text + after, caret: before.length + text.length - caretBack }
}

/** Takes away what is before the caret: the selection, else a whole name, else one character. */
export function removeBeforeCaret(formula: string, start: number, end: number) {
  if (end > start) return { formula: formula.slice(0, start) + formula.slice(end), caret: start }
  const before = formula.slice(0, start).replace(/([A-Za-z_][\w.]*|[^\s])?\s*$/, "")
  return { formula: before + formula.slice(end), caret: before.length }
}
