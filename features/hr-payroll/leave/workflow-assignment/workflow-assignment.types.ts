import { DEPARTMENT_LIST_PAGE, DESIGNATION_LIST_PAGE, EMPLOYEE_LIST_PAGE, FACTORY_LIST_PAGE } from "../../shared/hr-options"

// The narrower the target, the earlier it wins (1 = employee).
export const TARGET_PRIORITY = { ORGANIZATION: 6, FACTORY: 5, DEPARTMENT: 4, SECTION: 3, DESIGNATION: 2, EMPLOYEE: 1 } as const
export type TargetType = keyof typeof TARGET_PRIORITY

/** The targets with a list to pick from; SECTION has none in O2S (an id is typed). */
export const TARGET_PICKERS: Partial<Record<TargetType, { label: string; page: { href: string; label: string } }>> = {
  FACTORY: { label: "Factory", page: FACTORY_LIST_PAGE },
  DEPARTMENT: { label: "Department", page: DEPARTMENT_LIST_PAGE },
  DESIGNATION: { label: "Designation", page: DESIGNATION_LIST_PAGE },
  EMPLOYEE: { label: "Employee", page: EMPLOYEE_LIST_PAGE },
}
