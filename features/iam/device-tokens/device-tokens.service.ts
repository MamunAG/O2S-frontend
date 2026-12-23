// IAM → Device Tokens (global admins only): the saved push tokens of the selected organization's members, with their user.
// O2S: GET /{organizationId}/support/device-token/paginated-list, DELETE /{organizationId}/support/device-token/{id}.

import { request, type ApiContext, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"

export type { ApiContext }

export type DeviceTokenRecord = {
  id: string
  userId: string
  userName?: string | null
  fullName?: string | null
  email?: string | null
  isUserActive: boolean
  /** The membership of the organization: "admin" / "user", and whether it is active. */
  memberRole?: string | null
  isMemberActive: boolean
  /** The user's profile setting: off = nothing is pushed to this device. */
  notificationsEnabled: boolean
  platform?: string | null
  userAgent?: string | null
  token: string
  tokenEnd: string
  lastSeenDate: string
  createdDate: string
}

export type DeviceTokenSummary = {
  tokenCount: number
  userCount: number
  webCount: number
  androidCount: number
  iosCount: number
  notificationsOffCount: number
}

export type DeviceTokenFilters = {
  search: string
  platform: string
  /** "true" / "false", "" = all. */
  notificationsEnabled: string
}

export type DeviceTokenPage = Page<DeviceTokenRecord> & { metaData?: DeviceTokenSummary | null }

const ROUTE = "/support/device-token"

export const fetchDeviceTokens = (ctx: ApiContext, filters: DeviceTokenFilters, page: number, pageSize: number) =>
  request<DeviceTokenPage>(ctx, `${ROUTE}/paginated-list`, {
    query: {
      pageNumber: page,
      pageSize,
      search: filters.search.trim(),
      platform: filters.platform,
      notificationsEnabled: filters.notificationsEnabled,
    },
    fallback: "The device tokens could not be loaded.",
  })

export const deleteDeviceToken = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, `${ROUTE}/${encodeURIComponent(id)}`, {
    method: "DELETE",
    fallback: "The device token could not be removed.",
  })
