// Lookup pickers shared by the HR pages: page by page through each list's select-options (no menu needed), searched by
// the API. The list pages they link to (R18) are next to them.

import { selectOptions, type ApiContext, type LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"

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
export const FACTORY_LIST_PAGE = { href: "/app-config/core/factory", label: "factory" }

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

export const loadFactoryOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/configuration/factory", (row) => String(row.displayName ?? row.name ?? ""), {
    displayName: p.query,
    pageNumber: p.page,
    pageSize: p.limit,
  })
