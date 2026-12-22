// O2S calls of the HR & Payroll home page: GET /api/v1/{organizationId}/hr/dashboard/summary/{section} through GMT
// costing's `request`, which lib/o2s passes through (R11; it adds the top bar's company as x-company-id). One call per
// card, side by side, so a slow card holds up no other. A section the user may not read comes back null.

import { request, type ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"

export type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"

export const HR_HOME_SECTIONS = ["todo", "workforce", "attendance", "leave", "payroll", "events"] as const
export type HrHomeSection = (typeof HR_HOME_SECTIONS)[number]

export type HrSeverity = "CRITICAL" | "WARNING" | "INFO"

export type HrNamedCount = { name: string; count: number }
export type HrStatusCount = { status: string; count: number }

export type HrWorkforce = {
  activeEmployees: number
  inactiveEmployees: number
  joinedThisMonth: number
  separatedThisMonth: number
  onProbation: number
  withLogin: number
  byDepartment: HrNamedCount[]
  byDesignation: HrNamedCount[]
  byEmploymentType: HrNamedCount[]
  byGender: HrNamedCount[]
  byMonth: Array<{ month: string; joined: number; separated: number; headcount: number }>
  dataGaps: HrNamedCount[]
}

export type HrAttendanceDay = {
  day: string
  present: number
  absent: number
  leave: number
  missingPunch: number
  off: number
  late: number
}

export type HrAttendance = {
  attendanceDate: string | null
  employeesCounted: number
  statuses: HrStatusCount[]
  late: number
  earlyExit: number
  overtimeMinutes: number
  presentRate: number | null
  byDay: HrAttendanceDay[]
  punchesToday: number
  pendingCorrections: number
  pendingOvertime: number
  activeIntegrations: number
  failingIntegrations: Array<{
    id: string
    name: string
    lastStatus: string | null
    lastRunAt: string | null
    lastSuccessAt: string | null
    lastError: string | null
  }>
}

export type HrLeaveRow = {
  id: string
  applicationNumber: string
  employeeId: string
  employeeCode: string | null
  employeeName: string | null
  departmentName: string | null
  leaveTypeName: string | null
  startDate: string
  endDate: string
  days: number
  status: string
  approvalLevel: number
  requiredApprovalLevels: number
  appliedDate: string | null
}

export type HrLeave = {
  pending: number
  waitingForMe: number
  onLeaveToday: number
  upcoming7Days: number
  approvedThisMonth: number
  daysTakenThisMonth: number
  inbox: HrLeaveRow[]
  todayList: HrLeaveRow[]
  upcomingList: HrLeaveRow[]
  byTypeThisMonth: HrNamedCount[]
  myEmployeeId: string | null
  myPending: number
  myReturned: number
  myBalances: Array<{ leaveTypeId: string; leaveTypeName: string; entitled: number; used: number; available: number }>
}

export type HrPayrollRun = {
  id: string
  companyName: string | null
  payGroupName: string | null
  runType: string
  periodStart: string
  periodEnd: string
  paymentDate: string
  status: string
  paidStatus: string
  currency: string
  employeeCount: number
  grossAmount: number
  netAmount: number
  failedCount: number
}

export type HrPayroll = {
  runsByStatus: HrStatusCount[] | null
  recentRuns: HrPayrollRun[] | null
  hasRegularRunThisMonth: boolean | null
  paidThisMonth: Array<{ name: string; amount: number }> | null
  activeLoans: number | null
  loanOutstanding: number | null
  installmentsDueThisMonth: number | null
  installmentsDueAmount: number | null
  rulePacksDraft: number | null
  rulePacksApproved: number | null
  activeSalaryAssignments: number | null
}

export type HrTodoItem = {
  key: string
  severity: HrSeverity
  area: "employees" | "attendance" | "leave" | "payroll" | "setup" | string
  title: string
  detail: string | null
  count: number
  forMe: boolean
}

export type HrEventType =
  | "PROBATION_END"
  | "PROBATION_OVERDUE"
  | "CONTRACT_END"
  | "BIRTHDAY"
  | "ANNIVERSARY"
  | "JOINING"
  | "SEPARATION"

export type HrEvent = {
  type: HrEventType
  employeeId: string
  employeeCode: string | null
  employeeName: string | null
  departmentName: string | null
  designationName: string | null
  date: string
  daysLeft: number
  years: number | null
}

export type HrDashboard = {
  today: string
  companyName: string | null
  workforce: HrWorkforce | null
  attendance: HrAttendance | null
  leave: HrLeave | null
  payroll: HrPayroll | null
  todo: HrTodoItem[] | null
  events: HrEvent[] | null
}

export const fetchHrHomeSection = (ctx: ApiContext, section: HrHomeSection) =>
  request<HrDashboard>(ctx, `/hr/dashboard/summary/${section}`, { fallback: "Unable to load this part of the HR overview." })
