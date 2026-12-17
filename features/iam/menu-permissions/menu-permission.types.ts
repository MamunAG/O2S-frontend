import type { MenuRecord } from "@/features/app-config/menu/menu.types"
import type {
  OrganizationMemberUserRecord,
  OrganizationMembershipRecord,
} from "@/features/organization/organization.types"

export type ApiResponse<T = unknown> = {
  success: boolean
  message: string
  data?: T
  timestamp?: string
}

export type UserOptionRecord = OrganizationMemberUserRecord & {
  role?: "admin" | "user"
  status?: string
}

export type ManageableUserMappingRecord = OrganizationMembershipRecord

export type MenuOrganizationMapRecord = {
  menuId: string
  organizationId: string
  menu?: MenuRecord
}

export type MenuPermissionRecord = {
  id: string
  organizationId: string
  userId: string
  menuId: string
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
  menu?: MenuRecord
  user?: OrganizationMemberUserRecord
}

export type MenuPermissionValue = {
  menuId: string
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
  /** Company-based screens only: the companies the user may use it in; [] = every company they have. */
  companyIds?: string[]
}

export type MenuCompanyChoice = {
  id: string
  name: string
  displayName: string
}

/** A user's per-company menu limits in one organization (O2S SEC_USER_MENU_COMPANY). */
export type MenuCompanyLimits = {
  /** The companies a limit can name: the user's own (all of the organization's for an admin). */
  choices: MenuCompanyChoice[]
  /** The menus that work per company (Employee Setup, Payroll Processing, Job, Order Placement, Create Budget, Order Status, Work Order). */
  scopedMenuIds: string[]
  /** menuId -> company ids; a missing or empty list = every company the user has. */
  limits: Record<string, string[]>
}
