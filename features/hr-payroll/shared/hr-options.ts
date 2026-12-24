// Lookup pickers shared by the HR pages: page by page through each list's select-options (no menu needed), searched by
// the API. The list pages they link to (R18) are next to them.

import type { AppComboboxOption } from "@/components/app-combobox"
import { request, selectOptions, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { structureLabel, type StructureRow } from "../salary-structure/salary-structure.types"

export const EMPLOYEE_LIST_PAGE = { href: "/hr-payroll/employee", label: "employee" }
export const SHIFT_LIST_PAGE = { href: "/hr-payroll/shifts", label: "shift" }

export const employeeLabel = (row: Record<string, unknown>) =>
  [row.employeeCode, row.employeeName].filter(Boolean).join(" · ") || String(row.id ?? "")

export const loadEmployeeOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/hr/employee", employeeLabel, {
    employeeName: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const loadShiftOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/hr/shift", (row) => String(row.name ?? ""), {
    name: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const DEPARTMENT_LIST_PAGE = { href: "/hr-payroll/core/department", label: "department" }
export const DESIGNATION_LIST_PAGE = { href: "/hr-payroll/core/designation", label: "designation" }
export const COMPANY_LIST_PAGE = { href: "/app-config/core/company", label: "company" }

export const loadDepartmentOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/hr/department", (row) => String(row.departmentName ?? ""), {
    departmentName: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const loadDesignationOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/hr/designation", (row) => String(row.designationName ?? ""), {
    designationName: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const loadCompanyOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/configuration/company", (row) => String(row.displayName ?? row.name ?? ""), {
    displayName: p.query,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const GRADE_LIST_PAGE = { href: "/hr-payroll/core/grade", label: "grade" }
export const PAY_GROUP_LIST_PAGE = { href: "/hr-payroll/core/pay-group", label: "pay group" }

/** An HR master data list (grade, pay group, separation reason): its active records, no menu needed. */
export const loadMasterOptions = (kind: "grade" | "pay-group" | "separation-reason") => (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, `/hr/${kind}`, (row) => String(row.name ?? row.code ?? ""), {
    name: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const loadGradeOptions = loadMasterOptions("grade")
export const loadPayGroupOptions = loadMasterOptions("pay-group")

export const SALARY_COMPONENT_LIST_PAGE = { href: "/hr-payroll/core/salary-component", label: "salary component" }

/** A salary component by its code (what a salary structure and its formulas use), with its names. */
export type SalaryComponentOption = AppComboboxOption & { name: string; nameBn: string }

/** The active salary components by their sorting number, searched by code or name. */
export async function loadSalaryComponentOptions(ctx: ApiContext, p: LoadParams) {
  const page = await request<Page<{ code: string; name: string; nameBn?: string | null }>>(ctx, "/hr/salary-component/select-options", {
    query: { search: p.query, isActive: true, pageNumber: p.page, pageSize: p.limit },
  })
  return {
    items: (page?.items ?? []).map((row): SalaryComponentOption => ({ value: row.code, label: row.code, name: row.name, nameBn: row.nameBn ?? "" })),
    hasNextPage: Boolean(page?.meta?.hasNextPage ?? (page?.meta ? page.meta.page < page.meta.totalPages : false)),
  }
}

export const SALARY_STRUCTURE_LIST_PAGE = { href: "/hr-payroll/salary-structure", label: "salary structure" }

/** The active salary structures (Read on Salary Assignment is enough), searched by code or name. The API sends them all. */
export async function loadSalaryStructureOptions(ctx: ApiContext, p: LoadParams) {
  const rows = (await request<StructureRow[]>(ctx, "/hr/salary-assignment/structure-options")) ?? []
  const term = p.query.trim().toLowerCase()
  const found = rows.map((row) => ({ value: row.id, label: structureLabel(row) })).filter((item) => item.label.toLowerCase().includes(term))
  return { items: found.slice((p.page - 1) * p.limit, p.page * p.limit), hasNextPage: found.length > p.page * p.limit }
}
