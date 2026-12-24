// An amount in words for a report's totals (R36, `AppReportTotals`' words): "Taka One Lakh Twenty Thousand and Fifty Paisa Only".
// BDT and INR count in lakh and crore, as their banks write cheques; every other currency in thousand / million.

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
]
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]

function belowHundred(n: number) {
  return n < 20 ? ONES[n] : [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join(" ")
}

function belowThousand(n: number) {
  const hundreds = Math.floor(n / 100)
  return [hundreds ? `${ONES[hundreds]} Hundred` : "", belowHundred(n % 100)].filter(Boolean).join(" ")
}

/** Crore, lakh, thousand, hundred (a crore of crores reads "… Crore Crore", as cheques write it). */
function southAsian(n: number): string {
  if (n === 0) return ""
  const crore = Math.floor(n / 10_000_000)
  const lakh = Math.floor((n % 10_000_000) / 100_000)
  const thousand = Math.floor((n % 100_000) / 1000)
  return [
    crore ? `${southAsian(crore)} Crore` : "",
    lakh ? `${belowHundred(lakh)} Lakh` : "",
    thousand ? `${belowHundred(thousand)} Thousand` : "",
    belowThousand(n % 1000),
  ]
    .filter(Boolean)
    .join(" ")
}

function international(n: number) {
  const scales = ["", "Thousand", "Million", "Billion", "Trillion"]
  const parts: string[] = []
  for (let scale = 0; n > 0 && scale < scales.length; scale += 1, n = Math.floor(n / 1000)) {
    const group = n % 1000
    if (group) parts.unshift([belowThousand(group), scales[scale]].filter(Boolean).join(" "))
  }
  return parts.join(" ")
}

const UNITS: Record<string, [string, string]> = { BDT: ["Taka", "Paisa"], INR: ["Rupees", "Paise"] }

export function amountInWords(value: number, currency: string) {
  const code = currency.toUpperCase()
  const absolute = Math.abs(Number.isFinite(value) ? value : 0)
  let whole = Math.floor(absolute)
  let fraction = Math.round((absolute - whole) * 100)
  if (fraction === 100) {
    whole += 1
    fraction = 0
  }
  const words = (code === "BDT" || code === "INR" ? southAsian(whole) : international(whole)) || "Zero"
  const [major, minor] = UNITS[code] ?? [code, "Cents"]
  return `${value < 0 ? "Minus " : ""}${major} ${words}${fraction ? ` and ${belowHundred(fraction)} ${minor}` : ""} Only`
}
