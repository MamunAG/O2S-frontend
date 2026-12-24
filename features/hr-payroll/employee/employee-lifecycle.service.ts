import { selectOptions, type ApiContext, type LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import { hrRequest, type HrRequestContext } from "../shared/hr-api"
import type { EmployeeLifecycle, LifecycleEvent, LifecyclePayload } from "./employee-lifecycle.types"

const path = (employeeId: string) => `/api/v1/hr/employee/${employeeId}/lifecycle`

/** Where the employee stands, what can be done next, the change that waits for its day and the history. */
export const fetchEmployeeLifecycle = (context: HrRequestContext, employeeId: string) =>
  hrRequest<EmployeeLifecycle>(context, path(employeeId))

export const saveEmployeeLifecycle = (context: HrRequestContext, employeeId: string, payload: LifecyclePayload) =>
  hrRequest<LifecycleEvent>(context, path(employeeId), { method: "POST", body: JSON.stringify(payload) })

/** Only a change that has not taken effect yet; answers the employee's lifecycle as it now is. */
export const cancelEmployeeLifecycle = (context: HrRequestContext, employeeId: string, eventId: string) =>
  hrRequest<EmployeeLifecycle>(context, `${path(employeeId)}/${eventId}/cancel`, { method: "PUT" })

/** An HR master data list (grade, pay group, separation reason): its active records, no menu needed. */
export const loadMasterOptions = (kind: "grade" | "pay-group" | "separation-reason") => (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, `/hr/${kind}`, (row) => String(row.name ?? row.code ?? ""), {
    name: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })
