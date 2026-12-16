// Calls of a module's home page (Commercial, Quality, and Merchandising without its dashboard). The tiles are plain O2S
// paginated lists asked for one row (`meta.total` is the count), so a home page needs no endpoint of its own; they go
// through GMT costing's `request`, which lib/o2s passes through (R11).

import { fetchMenuPermissions } from "@/features/iam/menu-permissions/menu-permission.service"
import { request, type ApiContext, type Page, type Query } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { isGlobalAdmin, parseStoredAuthUser } from "@/lib/auth-session"
import {
  filterModuleSidebarGroupsByPermissions,
  getModuleNavigation,
  type ModuleGroup,
  type ModuleNavigationItem,
  type ModuleNavItem,
} from "@/lib/module-navigation"

export type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"

function collectHrefs(items: ModuleNavItem[]): string[] {
  return items.flatMap((item) => [item.href, ...collectHrefs(item.children ?? [])]).filter(Boolean)
}

/** The module's sidebar groups this user sees (the sidebar's own rule): every group for a global admin. */
export async function loadVisibleGroups(moduleKey: ModuleNavigationItem["key"], ctx: ApiContext): Promise<ModuleGroup[]> {
  const appModule = getModuleNavigation(moduleKey)
  if (!appModule) return []

  const storedUser = parseStoredAuthUser(window.localStorage.getItem("auth_user"))
  if (isGlobalAdmin(storedUser)) return appModule.groups

  const accessToken = window.localStorage.getItem("access_token")
  if (!accessToken) throw new Error("Your session expired. Please sign in again.")
  if (!storedUser?.id || !ctx.organizationId) return []

  const permissions = await fetchMenuPermissions({
    apiUrl: ctx.apiUrl,
    accessToken,
    userId: storedUser.id,
    organizationId: ctx.organizationId,
  })
  return filterModuleSidebarGroupsByPermissions(appModule.groups, permissions, false)
}

export function visibleHrefs(groups: ModuleGroup[]) {
  return new Set(groups.flatMap((group) => collectHrefs(group.items)))
}

/** How many records an O2S list holds for these filters. */
export async function countRecords(ctx: ApiContext, path: string, query: Query = {}) {
  const page = await request<Page<unknown>>(ctx, path, {
    query: { pageNumber: 1, pageSize: 1, ...query },
    fallback: "Unable to load this count.",
  })
  return page?.meta?.total ?? 0
}
