// Merchandiser Team (backlog M-20): a team leader, the merchandisers in the team (employees) and the buyers it looks after,
// as the O2S routes under /merchandising/merchandiser-team answer and take it (MerchandiserTeamDto, MerchandiserTeamMemberDto,
// MerchandiserTeamBuyerDto). Members and buyers are reconciled by id; an employee and a buyer are on one live team only.
// A job is its buyer's team's (Job Entry and the Merchandising Dashboard filter by the team).

import type { AppComboboxOption } from "@/components/app-combobox"
import { newKey } from "@/features/merchandising/export-lcs/export-lc.types"

export type { PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

/** An employee picker option: "code - name", with "designation · factory" under it. */
export type EmployeeOption = AppComboboxOption & { description?: string }

export type MerchandiserTeamMember = {
  id: string
  employeeId: string
  employeeCode?: string | null
  employeeName?: string | null
  designationName?: string | null
  factoryName?: string | null
  responsibility?: string | null
  isLeader?: boolean
}

export type MerchandiserTeamBuyer = {
  id: string
  buyerId: string
  buyerName?: string | null
}

export type MerchandiserTeamRecord = {
  id: string
  name: string
  description?: string | null
  teamLeaderId?: string | null
  teamLeaderName?: string | null
  isActive?: boolean
  remarks?: string | null
  members: MerchandiserTeamMember[]
  buyers: MerchandiserTeamBuyer[]
  memberCount: number
  buyerCount: number
  memberNames?: string | null
  buyerNames?: string | null
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** MerchandiserTeamParams: name contains; employeeId = a member; buyerId = a buyer of the team; isActive "true" / "false". */
export type MerchandiserTeamFilterValues = {
  name: string
  employeeId: string
  buyerId: string
  isActive: string
}

export const EMPTY_FILTERS: MerchandiserTeamFilterValues = { name: "", employeeId: "", buyerId: "", isActive: "" }

export const ACTIVE_OPTIONS = [
  { value: "true", label: "Active" },
  { value: "false", label: "Inactive" },
]

export type MemberValues = {
  key: string
  id: string
  employee: EmployeeOption | null
  responsibility: string
  // read only: the stored member's, or the picked option's description
  details: string
}

export type BuyerValues = {
  key: string
  id: string
  buyer: AppComboboxOption | null
}

export type MerchandiserTeamFormValues = {
  name: string
  description: string
  /** The leader's employee id: one of the members (empty = none). */
  teamLeaderId: string
  isActive: boolean
  remarks: string
  members: MemberValues[]
  buyers: BuyerValues[]
}

/** What the form shows of the stored team (read only). */
export type MerchandiserTeamFormInfo = {
  id: string
  memberCount: number
  buyerCount: number
}

export const emptyMember = (): MemberValues => ({ key: newKey("team-member"), id: "", employee: null, responsibility: "", details: "" })

export const emptyBuyer = (): BuyerValues => ({ key: newKey("team-buyer"), id: "", buyer: null })

export function emptyFormValues(): MerchandiserTeamFormValues {
  return { name: "", description: "", teamLeaderId: "", isActive: true, remarks: "", members: [emptyMember()], buyers: [emptyBuyer()] }
}

export const memberLabel = (member: Pick<MerchandiserTeamMember, "employeeCode" | "employeeName" | "employeeId">) =>
  [member.employeeCode, member.employeeName].filter(Boolean).join(" - ") || member.employeeId

export function recordToFormValues(record: MerchandiserTeamRecord): MerchandiserTeamFormValues {
  return {
    name: record.name ?? "",
    description: record.description ?? "",
    teamLeaderId: record.teamLeaderId ?? "",
    isActive: record.isActive !== false,
    remarks: record.remarks ?? "",
    members: (record.members ?? []).map((member) => ({
      key: newKey("team-member"),
      id: member.id,
      employee: { value: member.employeeId, label: memberLabel(member) },
      responsibility: member.responsibility ?? "",
      details: [member.designationName, member.factoryName].filter(Boolean).join(" · "),
    })),
    buyers: (record.buyers ?? []).map((buyer) => ({
      key: newKey("team-buyer"),
      id: buyer.id,
      buyer: { value: buyer.buyerId, label: buyer.buyerName || buyer.buyerId },
    })),
  }
}

export const recordToFormInfo = (record: MerchandiserTeamRecord): MerchandiserTeamFormInfo => ({
  id: record.id,
  memberCount: record.memberCount ?? 0,
  buyerCount: record.buyerCount ?? 0,
})

/** The checks MerchandiserTeamValidator and the save make that the form can make first. */
export function formErrors(values: MerchandiserTeamFormValues) {
  const errors: string[] = []
  if (!values.name.trim()) errors.push("The team name is required.")
  const employeeIds = values.members.map((member) => member.employee?.value).filter((id): id is string => Boolean(id))
  if (new Set(employeeIds).size !== employeeIds.length) errors.push("An employee is in the team more than once.")
  const buyerIds = values.buyers.map((buyer) => buyer.buyer?.value).filter((id): id is string => Boolean(id))
  if (new Set(buyerIds).size !== buyerIds.length) errors.push("A buyer is in the team more than once.")
  if (values.teamLeaderId && !employeeIds.includes(values.teamLeaderId)) errors.push("The team leader must be one of the members.")
  return errors
}

export function buildMerchandiserTeamPayload(values: MerchandiserTeamFormValues) {
  const members = values.members.filter((member) => member.employee)
  return {
    name: values.name.trim().replace(/\s+/g, " "),
    description: values.description.trim() || null,
    teamLeaderId: members.some((member) => member.employee?.value === values.teamLeaderId) ? values.teamLeaderId : null,
    isActive: values.isActive,
    remarks: values.remarks.trim() || null,
    members: members.map((member) => ({
      id: member.id || null,
      employeeId: member.employee?.value,
      responsibility: member.responsibility.trim() || null,
    })),
    buyers: values.buyers
      .filter((buyer) => buyer.buyer)
      .map((buyer) => ({ id: buyer.id || null, buyerId: buyer.buyer?.value })),
  }
}

export const teamLabel = (record?: Pick<MerchandiserTeamRecord, "name"> | null) => record?.name || "This merchandiser team"
