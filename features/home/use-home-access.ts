"use client"

import { useCallback, useEffect, useState } from "react"

import { fetchMenuPermissions } from "@/features/iam/menu-permissions/menu-permission.service"
import { isGlobalAdmin, parseStoredAuthUser } from "@/lib/auth-session"
import { canOpenIam } from "@/lib/iam-access"
import {
  filterModuleSidebarGroupsByPermissions,
  MODULE_NAVIGATION,
  type ModuleGroup,
  type ModuleNavItem,
  type ModuleNavigationItem,
} from "@/lib/module-navigation"
import { hasAnyCompany } from "@/lib/my-companies"

/** A module the user sees, with only the groups / screens they may open (the sidebar's own rule). */
export type HomeModule = ModuleNavigationItem & { screenCount: number }

export type HomeAccessState = {
  modules: HomeModule[]
  hrefs: Set<string>
  /** The selected organization has no company the user may use: the app shows no module at all. */
  noCompany: boolean
  isAdmin: boolean
}

type Loaded = { key: string; access: HomeAccessState | null; error: string }

const EMPTY: HomeAccessState = { modules: [], hrefs: new Set(), noCompany: false, isAdmin: false }

function collectHrefs(items: ModuleNavItem[]): string[] {
  return items.flatMap((item) => [item.href, ...collectHrefs(item.children ?? [])]).filter(Boolean)
}

/** Screens of a module: its pages by path (a page's ?view= tabs count once). */
function countScreens(groups: ModuleGroup[]) {
  return new Set(groups.flatMap((group) => collectHrefs(group.items)).map((href) => href.split("?")[0])).size
}

async function loadAccess(apiUrl: string, organizationId: string): Promise<HomeAccessState> {
  const accessToken = window.localStorage.getItem("access_token")
  if (!accessToken) throw new Error("Your session expired. Please sign in again.")
  const user = parseStoredAuthUser(window.localStorage.getItem("auth_user"))
  const isAdmin = isGlobalAdmin(user)
  if (!organizationId || !user?.id) return { ...EMPTY, isAdmin }
  if (!(await hasAnyCompany(organizationId))) return { ...EMPTY, noCompany: true, isAdmin }

  let visible: ModuleNavigationItem[]
  if (isAdmin) {
    visible = MODULE_NAVIGATION
  } else {
    const [permissions, iamAllowed] = await Promise.all([
      fetchMenuPermissions({ apiUrl, accessToken, userId: user.id, organizationId }),
      canOpenIam({ apiUrl, accessToken, user, organizationId }).catch(() => false),
    ])
    visible = MODULE_NAVIGATION.flatMap((appModule) => {
      // IAM is for the organization's admins, whatever its menus' permissions say (lib/iam-access).
      if (appModule.key === "iam") return iamAllowed ? [appModule] : []
      const groups = filterModuleSidebarGroupsByPermissions(appModule.groups, permissions, false)
      return groups.length ? [{ ...appModule, groups }] : []
    })
  }
  const modules = visible.map((appModule) => ({ ...appModule, screenCount: countScreens(appModule.groups) }))
  const hrefs = new Set(modules.flatMap((appModule) => appModule.groups.flatMap((group) => collectHrefs(group.items))))
  return { modules, hrefs, noCompany: false, isAdmin }
}

/**
 * The modules and screens the user may open in the selected organization, for the home page's modules, quick actions and
 * links. R2: loading is derived from which key last finished; a newer key cancels the older answer.
 */
export function useHomeAccess(
  apiUrl: string,
  /** null while it is not known yet (the server render and hydration): nothing is loaded. */
  organizationId: string | null,
  requestKey: string,
  onError: (message: string) => boolean,
) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    if (organizationId == null) return
    let cancelled = false
    loadAccess(apiUrl, organizationId)
      .then((access) => {
        if (!cancelled) setLoaded({ key: requestKey, access, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = caught instanceof Error ? caught.message : "Unable to load your modules."
        setLoaded({ key: requestKey, access: null, error: onError(message) ? "" : message })
      })
    return () => {
      cancelled = true
    }
  }, [apiUrl, onError, organizationId, requestKey])

  const loading = loaded?.key !== requestKey
  const access = (loaded?.access ?? EMPTY) as HomeAccessState
  const canOpen = useCallback((href: string) => access.hrefs.has(href), [access])

  return { loading, error: loading ? "" : (loaded?.error ?? ""), access, canOpen }
}
