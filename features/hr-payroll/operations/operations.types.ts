import type { HrBaseRecord, HrPaginationMeta } from "../shared/hr.types"

export type ShiftRecord = HrBaseRecord & {
  /** null = all companies (shared/hr-setup-company.ts). */
  companyId?: string | null
  companyName?: string | null
  code: string
  name: string
  startTime: string
  endTime: string
  breakMinutes: number
  graceInMinutes: number
  graceOutMinutes: number
  overtimeAfterMinutes: number
  isOvernight: boolean
  isFlexible: boolean
  isActive: boolean
}

export type RosterRecord = HrBaseRecord & {
  employeeId: string
  shiftId: string
  effectiveFrom: string
  effectiveTo?: string | null
  weeklyOffDays: number[]
}

export type AttendanceResult = HrBaseRecord & Record<string, unknown>

export type LeaveHistoryEntry = { id: string; level?: number | null; decision: string; actorId?: string | null; actorName?: string | null; comment?: string | null; actionDate: string }

// O2S's LeaveRequestDto: names come flat (employeeName, leaveTypeName), the file is an upload (fileAttachmentId).

export type LeaveRequestRecord = HrBaseRecord & {
  applicationNumber?: string | null
  employeeId: string
  employeeCode?: string | null
  employeeName?: string | null
  leaveTypeId: string
  leaveTypeName?: string | null
  startDate: string
  endDate: string
  days: number | string
  isHalfDay: boolean
  durationType?: string | null
  /** An HOURLY leave's hours. */
  hours?: number | null
  reason?: string | null
  contactDuringLeave?: string | null
  fileAttachmentId?: string | null
  fileName?: string | null
  status: string
  approvalLevel: number
  requiredApprovalLevels: number
  history?: LeaveHistoryEntry[] | null
  dayBreakdown?: LeaveDayBreakdown[] | null
  currentBalance?: number | null
  createdByName?: string | null
  createdDate?: string | null
  updatedByName?: string | null
  updatedDate?: string | null
}

export type LeaveDayBreakdown = { date: string; dayType: string; label?: string | null; duration?: string | null; hours?: number | null; chargedDays: number }

export type LeavePreview = { currentBalance: number; calendarDays: number; weeklyOffDays: number; holidays: number; chargeableDays: number; hoursPerDay?: number | null; balanceAfterApproval: number; dayBreakdown: LeaveDayBreakdown[]; leaveTypeName?: string | null; requiredApprovalLevels?: number; policy?: Record<string, unknown> | null }

export type LeaveBalanceRecord = { id: string; employeeId: string; leaveTypeId: string; leaveTypeName?: string | null; color?: string | null; periodYear: number; opening: number; accrued: number; adjusted: number; carriedForward: number; used: number; encashed: number; expired: number; available: number; pending: number }

export type LeaveDashboard = { employeeId?: string | null; balances: LeaveBalanceRecord[]; recentApplications: LeaveRequestRecord[]; upcomingLeave: LeaveRequestRecord[]; returned: LeaveRequestRecord[] }

export type LeaveLedgerRecord = { id: string; leaveTypeId: string; leaveTypeName?: string | null; periodYear: number; transactionDate: string; transactionType: string; credit: number; debit: number; reference?: string | null; description?: string | null; leaveRequestId?: string | null; createdByName?: string | null }

export type LoanRecord = HrBaseRecord & {
  employeeId: string
  loanNumber: string
  principal: string
  installmentAmount?: string
  outstandingAmount?: string
  outstanding?: string
  status: string
  startDate?: string
  remarks?: string | null
}

export type StatutoryRuleRecord = HrBaseRecord & {
  code: string
  name: string
  jurisdiction: string
  version: number
  effectiveFrom: string
  effectiveTo?: string | null
  rules: Record<string, unknown>
  sourceUrl: string
  sourcePublishedAt?: string | null
  reviewStatus: string
  approvedAt?: string | null
  lockedAt?: string | null
}

// O2S's PayrollRunDto: dates as date-times, the company / pay group by name, totals as numbers.

export type PayrollRunRecord = HrBaseRecord & {
  companyId: string
  companyName?: string | null
  /** The company's address, for the salary sheet's heading. */
  companyAddress?: string | null
  payGroupId: string
  payGroupName?: string | null
  processingMode: "INDIVIDUAL" | "BULK"
  selectionCriteria?: {
    employeeIds?: string[]
    departmentIds?: string[]
    designationIds?: string[]
    sectionNames?: string[]
    includeAllEligible?: boolean
  } | null
  formulaInputs?: Record<string, number> | null
  snapshotMetadata?: (Record<string, unknown> & { skipped?: PayrollSkippedEmployee[] | null }) | null
  frequency: string
  runType: string
  sequence: number
  periodStart: string
  periodEnd: string
  paymentDate: string
  status: string
  currency: string
  rulePackId?: string | null
  paidStatus: string
  reversalOfRunId?: string | null
  lockedDate?: string | null
  createdByName?: string | null
  createdDate?: string | null
  totals?: {
    employees: number
    gross: number
    deductions: number
    employerContributions?: number
    net: number
    failed: number
  } | null
  /** The reason, while the run's last step was a reject or a cancel. */
  statusReason?: string | null
  /** GET by id only: what a BONUS / ARREARS / ADJUSTMENT run pays each employee, and the run's steps, newest first. */
  employeeAmounts?: PayrollAmountRecord[] | null
  history?: PayrollHistoryRecord[] | null
}

/** An employee the calculation left out: already paid by another run, or inactive without a separation date. */
export type PayrollSkippedEmployee = { employeeId: string; employeeCode: string; employeeName: string; reason: string; message: string }

export type PayrollAmountRecord = {
  employeeId: string
  employeeCode?: string | null
  employeeName?: string | null
  amount: number
  note?: string | null
}

export type PayrollHistoryRecord = {
  id: string
  action: string
  fromStatus?: string | null
  toStatus: string
  comment?: string | null
  actorName?: string | null
  actionDate: string
}

export type PayrollScopeEmployee = {
  id: string
  employeeCode: string
  employeeName: string
  departmentId?: string | null
  departmentName?: string | null
  designationId?: string | null
  designationName?: string | null
  sectionName?: string | null
  /** Set for someone who left: their last salary is still paid. */
  separationDate?: string | null
}

export type PayrollScopeOptions = {
  employees: PayrollScopeEmployee[]
  departments: Array<{ id: string; name: string }>
  designations: Array<{ id: string; name: string }>
  sections: string[]
  formulaVariables: string[]
}

export type PayrollLineRecord = {
  id: string
  componentCode: string
  componentName: string
  type: string
  amount: number | string
  formula: string
  calculationTrace?: Record<string, unknown>
  /** The component's Sorting number in Salary Component Setup: the salary details order their columns by it. */
  sortOrder?: number
}

export type PayrollEmployeeRecord = {
  id: string
  employeeId: string
  employeeSnapshot?: Record<string, unknown> | null
  inputSnapshot?: Record<string, unknown> | null
  grossAmount: number | string
  deductionAmount: number | string
  employerContributionAmount: number | string
  netAmount: number | string
  warnings?: string[] | null
  error?: string | null
  lines?: PayrollLineRecord[] | null
}

export type ReportRow = Record<string, unknown>

export type ReportResult = { items: ReportRow[]; meta: HrPaginationMeta }
