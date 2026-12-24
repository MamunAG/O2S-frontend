import type { AppComboboxOption } from "@/components/app-combobox"

export type LifecycleAction =
  | "ACTIVATE"
  | "TRANSFER"
  | "PROMOTE"
  | "CONFIRM"
  | "SUSPEND"
  | "RESIGN"
  | "TERMINATE"
  | "RETIRE"
  | "REHIRE"

export type LifecycleEvent = {
  id: string
  action: LifecycleAction
  effectiveFrom: string
  effectiveTo?: string | null
  companyId?: string | null
  companyName?: string | null
  departmentName?: string | null
  designationName?: string | null
  supervisorName?: string | null
  gradeName?: string | null
  payGroupName?: string | null
  separationReasonName?: string | null
  /** Empty = the change waits for its day. */
  appliedDate?: string | null
  previousJoiningDate?: string | null
  reason?: string | null
  createdByName?: string | null
  createdDate?: string | null
}

export type EmployeeLifecycle = {
  employeeId: string
  employeeCode: string
  employeeName: string
  isActive: boolean
  hasLogin: boolean
  joiningDate?: string | null
  separationDate?: string | null
  confirmationDate?: string | null
  today: string
  paidUntil?: string | null
  allowedActions: LifecycleAction[]
  scheduled?: LifecycleEvent | null
  isOverdue: boolean
  history: LifecycleEvent[]
}

export type LifecyclePayload = {
  action: LifecycleAction
  effectiveFrom: string
  companyId: string | null
  departmentId: string | null
  designationId: string | null
  supervisorId: string | null
  gradeId: string | null
  payGroupId: string | null
  separationReasonId: string | null
  reason: string | null
}

export type LifecycleFormValues = {
  action: LifecycleAction | ""
  effectiveFrom: string
  company: AppComboboxOption | null
  department: AppComboboxOption | null
  designation: AppComboboxOption | null
  supervisor: AppComboboxOption | null
  grade: AppComboboxOption | null
  payGroup: AppComboboxOption | null
  separationReason: AppComboboxOption | null
  reason: string
}

export const EMPTY_LIFECYCLE_VALUES: LifecycleFormValues = {
  action: "",
  effectiveFrom: "",
  company: null,
  department: null,
  designation: null,
  supervisor: null,
  grade: null,
  payGroup: null,
  separationReason: null,
  reason: "",
}

export const LIFECYCLE_ACTIONS: Record<LifecycleAction, { label: string; dateLabel: string; help: string }> = {
  TRANSFER: {
    label: "Transfer",
    dateLabel: "Effective from",
    help: "যা বদলাবে শুধু সেটাই বাছুন; বাকিগুলো আগের মতো থাকবে।",
  },
  PROMOTE: {
    label: "Promote",
    dateLabel: "Effective from",
    help: "নতুন Designation বা Grade দিন। বেতন এখানে বাড়ে না; Salary Assignment পেজে Revise salary ব্যবহার করুন।",
  },
  CONFIRM: {
    label: "Confirm",
    dateLabel: "Confirmation date",
    help: "প্রবেশন শেষে চাকরি স্থায়ী হলে এটি ব্যবহার করুন।",
  },
  SUSPEND: {
    label: "Suspend",
    dateLabel: "Effective from",
    help: "এই দিন থেকে কর্মী নিষ্ক্রিয় থাকবে আর পে-রোলে আসবে না। ফিরিয়ে আনতে Reactivate ব্যবহার করুন।",
  },
  RESIGN: {
    label: "Resign",
    dateLabel: "Last working day",
    help: "এই দিন পর্যন্ত কর্মী কাজে আছে ধরা হবে আর বেতন পাবে; পরের দিন থেকে নিষ্ক্রিয়।",
  },
  TERMINATE: {
    label: "Terminate",
    dateLabel: "Last working day",
    help: "এই দিন পর্যন্ত কর্মী কাজে আছে ধরা হবে আর বেতন পাবে; পরের দিন থেকে নিষ্ক্রিয়।",
  },
  RETIRE: {
    label: "Retire",
    dateLabel: "Last working day",
    help: "এই দিন পর্যন্ত কর্মী কাজে আছে ধরা হবে আর বেতন পাবে; পরের দিন থেকে নিষ্ক্রিয়।",
  },
  ACTIVATE: {
    label: "Reactivate",
    dateLabel: "Effective from",
    help: "সাসপেনশন শেষ করে, বা ভুল করে দেওয়া চাকরি ছাড়া বাতিল করে। চাকরি একটানা চলেছে ধরা হবে।",
  },
  REHIRE: {
    label: "Rehire",
    dateLabel: "New joining date",
    help: "চাকরি ছেড়ে যাওয়া কর্মীর নতুন চাকরি শুরু হবে; এই তারিখই তার নতুন Joining date।",
  },
}

/** The changes that may move the employee to another place. */
export const MOVING_ACTIONS: LifecycleAction[] = ["TRANSFER", "PROMOTE", "REHIRE"]
export const SEPARATING_ACTIONS: LifecycleAction[] = ["RESIGN", "TERMINATE", "RETIRE"]

export function lifecycleDay(value?: string | null) {
  return value ? value.slice(0, 10) : ""
}

/** "24 Dec 2026"; a day has no time zone, so it is read as UTC. */
export function showDay(value?: string | null) {
  const day = lifecycleDay(value)
  if (!day) return "-"
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  )
}

function nextDay(value: string) {
  const date = new Date(`${lifecycleDay(value)}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

/** The first day a change may start: not before joining or the latest change; a rehire after the last working day. */
export function firstLifecycleDay(lifecycle: EmployeeLifecycle, action: LifecycleAction | "") {
  const days = [lifecycleDay(lifecycle.joiningDate), lifecycleDay(lifecycle.history[0]?.effectiveFrom)]
  if (action === "REHIRE" && lifecycle.separationDate) days.push(nextDay(lifecycle.separationDate))
  return days.filter(Boolean).sort().at(-1) ?? ""
}

/** What the change moved the employee to, and why. */
export function lifecycleDetails(event: LifecycleEvent) {
  return [
    event.companyName && `Company: ${event.companyName}`,
    event.departmentName && `Department: ${event.departmentName}`,
    event.designationName && `Designation: ${event.designationName}`,
    event.supervisorName && `Supervisor: ${event.supervisorName}`,
    event.gradeName && `Grade: ${event.gradeName}`,
    event.payGroupName && `Pay group: ${event.payGroupName}`,
    event.separationReasonName && `Reason: ${event.separationReasonName}`,
    event.previousJoiningDate && `Joined before: ${showDay(event.previousJoiningDate)}`,
    event.reason,
  ].filter((part): part is string => Boolean(part))
}

/** The request body, or what is still missing. */
export function lifecyclePayload(values: LifecycleFormValues): LifecyclePayload | string {
  const action = values.action
  if (!action) return "Pick what changes."
  if (!values.effectiveFrom) return `Pick the ${LIFECYCLE_ACTIONS[action].dateLabel.toLowerCase()}.`
  const moving = MOVING_ACTIONS.includes(action)
  const id = (option: AppComboboxOption | null) => (moving ? (option?.value ?? null) : null)
  const payload: LifecyclePayload = {
    action,
    effectiveFrom: values.effectiveFrom,
    companyId: id(values.company),
    departmentId: id(values.department),
    designationId: id(values.designation),
    supervisorId: id(values.supervisor),
    gradeId: id(values.grade),
    payGroupId: id(values.payGroup),
    separationReasonId: SEPARATING_ACTIONS.includes(action) ? (values.separationReason?.value ?? null) : null,
    reason: values.reason.trim() || null,
  }
  if (action === "PROMOTE" && !payload.designationId && !payload.gradeId) return "Pick the new designation or grade."
  if (
    action === "TRANSFER" &&
    ![payload.companyId, payload.departmentId, payload.designationId, payload.supervisorId, payload.gradeId, payload.payGroupId].some(Boolean)
  )
    return "Pick what changes: the company, department, designation, supervisor, grade or pay group."
  return payload
}
