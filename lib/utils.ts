import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** A date with its time as "23-Dec-26, 4:16 PM" (dd-MMM-yy, time); "" when the value is not a date. */
export function formatDateTimeShort(value?: string | Date | null) {
  if (!value) return ""
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const day = String(date.getDate()).padStart(2, "0")
  const month = date.toLocaleString("en-US", { month: "short" })
  const year = String(date.getFullYear()).slice(-2)
  const time = date.toLocaleString("en-US", { hour: "numeric", minute: "2-digit" })
  return `${day}-${month}-${year}, ${time}`
}
