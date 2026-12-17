// The signed-in user's companies in the selected organization (GET .../user-company-permission/mine), shared by
// the company switcher, the module menu, the menu search and the module pages. A user with none sees no module
// and no menu until an admin gives them a company (or, as an admin, adds one).

import { fetchMyCompanies } from "@/features/iam/user-company-permissions/user-company-permission.service"
import type { MyCompaniesRecord } from "@/features/iam/user-company-permissions/user-company-permission.types"
import { readSelectedOrganizationId } from "@/lib/organization-selection"

const CACHE_MS = 60_000
const cache = new Map<string, { at: number; result: Promise<MyCompaniesRecord | null> }>()

/** The user's companies in the organization; null when it can't be read (no session, no organization, offline). */
export function loadMyCompanies(organizationId = readSelectedOrganizationId()): Promise<MyCompaniesRecord | null> {
  if (typeof window === "undefined") return Promise.resolve(null)
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? ""
  const accessToken = window.localStorage.getItem("access_token") ?? ""
  if (!apiUrl || !accessToken || !organizationId) return Promise.resolve(null)

  const cached = cache.get(organizationId)
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.result

  const result = fetchMyCompanies({ apiUrl, accessToken, organizationId }).catch(() => {
    cache.delete(organizationId)
    return null
  })
  cache.set(organizationId, { at: Date.now(), result })
  return result
}

/** Replaces the cached answer (e.g. with the one "Set as default company" returns). */
export function rememberMyCompanies(organizationId: string, mine: MyCompaniesRecord) {
  cache.set(organizationId, { at: Date.now(), result: Promise.resolve(mine) })
}

/** True when the user may work in at least one company of the organization (modules and menus are shown). */
export async function hasAnyCompany(organizationId = readSelectedOrganizationId()) {
  const mine = await loadMyCompanies(organizationId)
  return Boolean(mine && mine.companies.length > 0)
}
