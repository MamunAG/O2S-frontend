// IAM → Reset → Reset HR-Payroll (global admins only): the selected company's HR & Payroll data per page, and its permanent
// delete. O2S: GET /{organizationId}/support/hr-payroll-reset/summary, POST .../delete; the company is x-company-id.

import { request, type ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"

export type { ApiContext }

export type ResetTable = { name: string; totalRows: number; deletedRows: number }

export type ResetPage = {
  key: string
  title: string
  tables: ResetTable[]
  totalRows: number
  /** Of totalRows, the ones already in the page's deleted list. */
  deletedRows: number
}

export type ResetSummary = {
  companyId: string
  companyName: string
  pages: ResetPage[]
  totalRows: number
  deletedRows: number
  /** HR tables the reset does not know (a mistake in the code): they would stay behind. */
  uncovered: string[]
}

export type ResetResult = { removedRows: number; tables: ResetTable[] }

/** The word the user types before the Delete button works (the API checks it too; any case). */
export const CONFIRM_WORD = "Delete"
export const isConfirmed = (text: string) => text.trim().toLowerCase() === CONFIRM_WORD.toLowerCase()

/** Where each page of the API's HrResetPages opens. A new HR page adds its line (new-page skill, R38). */
export const PAGE_LINKS: Record<string, string> = {
  imports: "/hr-payroll/imports",
  loans: "/hr-payroll/loans",
  "payroll-runs": "/hr-payroll/payroll-runs",
  // no page of its own: they come from HR Imports
  "payroll-openings": "/hr-payroll/imports",
  "statutory-rules": "/hr-payroll/statutory-rules",
  leave: "/hr-payroll/leave",
  "leave-policy-assignments": "/hr-payroll/leave/policy-assignments",
  "leave-policies": "/hr-payroll/leave/policies",
  "leave-workflow-assignments": "/hr-payroll/leave/workflow-assignments",
  "leave-workflows": "/hr-payroll/leave/workflows",
  "leave-types": "/hr-payroll/leave/leave-type",
  attendance: "/hr-payroll/attendance",
  "attendance-devices": "/hr-payroll/attendance",
  rosters: "/hr-payroll/rosters",
  shifts: "/hr-payroll/shifts",
  "salary-assignment": "/hr-payroll/salary-assignment",
  "salary-structure": "/hr-payroll/salary-structure",
  "salary-components": "/hr-payroll/core/salary-component",
  "pay-group-assignment": "/hr-payroll/pay-group-assignment",
  employees: "/hr-payroll/employee",
  designations: "/hr-payroll/core/designation",
  departments: "/hr-payroll/core/department",
  "employment-types": "/hr-payroll/core/employment-type",
  grades: "/hr-payroll/core/grade",
  "pay-groups": "/hr-payroll/core/pay-group",
  "work-locations": "/hr-payroll/core/work-location",
  "separation-reasons": "/hr-payroll/core/separation-reason",
  "holiday-calendars": "/hr-payroll/core/holiday-calendar",
  "hr-settings": "/hr-payroll/core/hr-settings",
}

const ROUTE = "/support/hr-payroll-reset"

export const fetchResetSummary = (ctx: ApiContext) =>
  request<ResetSummary>(ctx, `${ROUTE}/summary`, { fallback: "The HR & Payroll data could not be counted." })

/** `pageKey` null = every page. */
export const resetHrPayroll = (ctx: ApiContext, pageKey: string | null, confirmText: string) =>
  request<ResetResult>(ctx, `${ROUTE}/delete`, {
    method: "POST",
    body: { all: pageKey === null, pageKeys: pageKey === null ? [] : [pageKey], confirmText },
    fallback: "The data could not be deleted.",
  })
