// Merchandiser Team (backlog M-20): a team leader, the merchandisers in the team (users of the organization) and the buyers it looks after,
// as the O2S routes under /merchandising/merchandiser-team answer and take it (MerchandiserTeamDto, MerchandiserTeamMemberDto,
// MerchandiserTeamBuyerDto). Members and buyers are reconciled by id; a user and a buyer are on one live team only.
// A member of an active team sees only that team's buyers (the API limits every buyer-based screen).
// A job is its buyer's team's (Job Entry and the Merchandising Dashboard filter by the team).

import type { AppComboboxOption } from "@/components/app-combobox"
import { newKey } from "@/features/merchandising/export-lcs/export-lc.types"

export type { PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

/** A user picker option: the user's full name (else the login), with "login · email" under it. */
export type UserOption = AppComboboxOption & { description?: string }

export type MerchandiserTeamMember = {
  id: string
  userId: string
  userName?: string | null
  fullName?: string | null
  email?: string | null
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

/** MerchandiserTeamParams: name contains; userId = a member (a user); buyerId = a buyer of the team; isActive "true" / "false". */
export type MerchandiserTeamFilterValues = {
  name: string
  userId: string
  buyerId: string
  isActive: string
}

export const EMPTY_FILTERS: MerchandiserTeamFilterValues = { name: "", userId: "", buyerId: "", isActive: "" }

export const ACTIVE_OPTIONS = [
  { value: "true", label: "Active" },
  { value: "false", label: "Inactive" },
]

export type MemberValues = {
  key: string
  id: string
  user: UserOption | null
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
  /** The leader's user id: one of the members (empty = none). */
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

export const emptyMember = (): MemberValues => ({ key: newKey("team-member"), id: "", user: null, responsibility: "", details: "" })

export const emptyBuyer = (): BuyerValues => ({ key: newKey("team-buyer"), id: "", buyer: null })

export function emptyFormValues(): MerchandiserTeamFormValues {
  return { name: "", description: "", teamLeaderId: "", isActive: true, remarks: "", members: [emptyMember()], buyers: [emptyBuyer()] }
}

export const memberLabel = (member: Pick<MerchandiserTeamMember, "fullName" | "userName" | "userId">) =>
  member.fullName || member.userName || member.userId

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
      user: { value: member.userId, label: memberLabel(member) },
      responsibility: member.responsibility ?? "",
      details: [member.userName, member.email].filter(Boolean).join(" · "),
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
  const userIds = values.members.map((member) => member.user?.value).filter((id): id is string => Boolean(id))
  if (new Set(userIds).size !== userIds.length) errors.push("A user is in the team more than once.")
  const buyerIds = values.buyers.map((buyer) => buyer.buyer?.value).filter((id): id is string => Boolean(id))
  if (new Set(buyerIds).size !== buyerIds.length) errors.push("A buyer is in the team more than once.")
  if (values.teamLeaderId && !userIds.includes(values.teamLeaderId)) errors.push("The team leader must be one of the members.")
  return errors
}

export function buildMerchandiserTeamPayload(values: MerchandiserTeamFormValues) {
  const members = values.members.filter((member) => member.user)
  return {
    name: values.name.trim().replace(/\s+/g, " "),
    description: values.description.trim() || null,
    teamLeaderId: members.some((member) => member.user?.value === values.teamLeaderId) ? values.teamLeaderId : null,
    isActive: values.isActive,
    remarks: values.remarks.trim() || null,
    members: members.map((member) => ({
      id: member.id || null,
      userId: member.user?.value,
      responsibility: member.responsibility.trim() || null,
    })),
    buyers: values.buyers
      .filter((buyer) => buyer.buyer)
      .map((buyer) => ({ id: buyer.id || null, buyerId: buyer.buyer?.value })),
  }
}

export const teamLabel = (record?: Pick<MerchandiserTeamRecord, "name"> | null) => record?.name || "This merchandiser team"
