// Where each part of the HR & Payroll home page leads: the module's own pages (a link shows only when the user sees that
// page in the sidebar), the to-do keys the API sends, and the quick actions.

import {
  CalendarCheck,
  CalendarPlus,
  ClipboardCheck,
  FileSpreadsheet,
  Fingerprint,
  Inbox,
  UserPlus,
  Wallet,
  type LucideIcon,
} from "lucide-react"

const HR = "/hr-payroll"

export const HR_PAGE = {
  employees: `${HR}/employee`,
  shifts: `${HR}/shifts`,
  rosters: `${HR}/rosters`,
  attendance: `${HR}/attendance`,
  attendanceDays: `${HR}/attendance?view=days`,
  attendanceCorrections: `${HR}/attendance?view=corrections`,
  attendanceOvertime: `${HR}/attendance?view=overtime`,
  attendanceVendors: `${HR}/attendance?view=vendor-apis`,
  leave: `${HR}/leave`,
  leaveApprovals: `${HR}/leave?view=approvals`,
  leaveApplications: `${HR}/leave?view=applications`,
  leaveApply: `${HR}/leave?view=applications&apply=1`,
  leaveCalendar: `${HR}/leave?view=calendar`,
  leaveBalance: `${HR}/leave?view=balance`,
  salaryStructure: `${HR}/salary-structure`,
  salaryAssignment: `${HR}/salary-assignment`,
  loans: `${HR}/loans`,
  statutoryRules: `${HR}/statutory-rules`,
  payrollRuns: `${HR}/payroll-runs`,
  reports: `${HR}/reports`,
  imports: `${HR}/imports`,
} as const

/** The page each to-do item opens (HrTodoItemDto.key). */
export const TODO_LINKS: Record<string, string> = {
  leaveInbox: HR_PAGE.leaveApprovals,
  leaveStarted: HR_PAGE.leaveApprovals,
  myLeaveReturned: HR_PAGE.leaveApplications,
  correctionsPending: HR_PAGE.attendanceCorrections,
  overtimePending: HR_PAGE.attendanceOvertime,
  missingPunches: HR_PAGE.attendanceDays,
  attendanceNotDerived: HR_PAGE.attendanceDays,
  integrationsFailing: HR_PAGE.attendanceVendors,
  payrollFailed: HR_PAGE.payrollRuns,
  payrollDraft: HR_PAGE.payrollRuns,
  payrollPreparedMine: HR_PAGE.payrollRuns,
  payrollPrepared: HR_PAGE.payrollRuns,
  payrollReview: HR_PAGE.payrollRuns,
  payrollLock: HR_PAGE.payrollRuns,
  payrollMissing: HR_PAGE.payrollRuns,
  loansWaiting: HR_PAGE.loans,
  rulePacksDraft: HR_PAGE.statutoryRules,
  importsFailed: HR_PAGE.imports,
  probationOverdue: HR_PAGE.employees,
  probationEnding: HR_PAGE.employees,
  contractEnding: HR_PAGE.employees,
  contractExpired: HR_PAGE.employees,
  missingPlacement: HR_PAGE.employees,
  noRoster: HR_PAGE.rosters,
  noSalary: HR_PAGE.salaryAssignment,
}

/** The workforce card's data gaps (HrWorkforceDto.dataGaps): label and page. */
export const DATA_GAPS: Record<string, { label: string; href: string }> = {
  noDepartment: { label: "No department", href: HR_PAGE.employees },
  noDesignation: { label: "No designation", href: HR_PAGE.employees },
  noJoiningDate: { label: "No joining date", href: HR_PAGE.employees },
  noRoster: { label: "No roster today", href: HR_PAGE.rosters },
  noSalary: { label: "No salary assigned", href: HR_PAGE.salaryAssignment },
  noLogin: { label: "No login user", href: HR_PAGE.employees },
}

export type HrQuickAction = { label: string; hint: string; href: string; icon: LucideIcon }

export const HR_QUICK_ACTIONS: HrQuickAction[] = [
  { label: "Apply leave", hint: "For yourself", href: HR_PAGE.leaveApply, icon: CalendarPlus },
  { label: "Approval inbox", hint: "Leave to decide", href: HR_PAGE.leaveApprovals, icon: Inbox },
  { label: "Employees", hint: "Add or edit", href: HR_PAGE.employees, icon: UserPlus },
  { label: "Attendance", hint: "Days & punches", href: HR_PAGE.attendance, icon: Fingerprint },
  { label: "Team calendar", hint: "Who is away", href: HR_PAGE.leaveCalendar, icon: CalendarCheck },
  { label: "Payroll runs", hint: "Calculate & lock", href: HR_PAGE.payrollRuns, icon: Wallet },
  { label: "Corrections", hint: "Attendance fixes", href: HR_PAGE.attendanceCorrections, icon: ClipboardCheck },
  { label: "Reports", hint: "Excel & PDF", href: HR_PAGE.reports, icon: FileSpreadsheet },
]
