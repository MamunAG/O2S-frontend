// The company the user works in is the first segment of the URL (/{companyId}/page, lib/company-path.ts) and is kept
// nowhere else, so each tab has its own. A URL without one opens the user's default company, else their first one,
// admins included: there is no "all companies" choice (components/company-url-sync.tsx). The O2S adapter sends it as
// x-company-id on every call, with the page's menu as x-menu-name: the backend hides and refuses the company-based
// screens (Employee Setup, Payroll Processing, Roster Management, Salary Assignment, Pay Group Assignment, Attendance
// Management, Loan Management, HR Reports, Job, Order Placement, Create Budget, Order Status, Work Order, Shipment, Packing
// List, Commercial Invoice, Quality Inspection) in a company the user may not use them in, and lists their records for the
// selected company only. Leave lists the selected company's too, but opens for everyone (their own leave).

import { isPageWithoutCompany, joinCompanyPath, splitCompanyPath } from "@/lib/company-path"
import { readSelectedOrganizationId } from "@/lib/organization-selection"
import { MODULE_NAVIGATION, type ModuleNavItem } from "@/lib/module-navigation"
import { toO2sMenuName } from "@/lib/o2s/menus"

// The organization this page was loaded in: the URL's company belongs to it, not to one switched to since.
let pageOrganizationId = ""

/** The company in the page's URL ("" = none, or the organization changed after the page was loaded). */
export function readSelectedCompanyId(organizationId = readSelectedOrganizationId()) {
  if (typeof window === "undefined" || !organizationId) return ""
  pageOrganizationId ||= readSelectedOrganizationId()
  return organizationId === pageOrganizationId ? splitCompanyPath(window.location.pathname).companyId : ""
}

/** An in-app path under the selected company; one that already names a company, or is not a path, is kept. */
export function withSelectedCompany(href: string) {
  if (!href.startsWith("/") || href.startsWith("//") || splitCompanyPath(href).companyId) return href
  return joinCompanyPath(readSelectedCompanyId(), href)
}

/** Loads this page again under the company's URL, so every screen follows it (home, from a page that has none). */
export function openCompany(companyId: string, { replace = false }: { replace?: boolean } = {}) {
  const { pathname, search } = window.location
  const url = joinCompanyPath(companyId, isPageWithoutCompany(pathname) ? "/" : `${pathname}${search}`)
  if (replace) window.location.replace(url)
  else window.location.assign(url)
}

/** Loads this page again after the organization changed: the URL's company was the old organization's. */
export function reloadForOrganization() {
  if (isPageWithoutCompany(window.location.pathname)) window.location.reload()
  else openCompany("", { replace: true })
}

function flatten(items: ModuleNavItem[]): ModuleNavItem[] {
  return items.flatMap((item) => [item, ...flatten(item.children ?? [])])
}

const MENU_ITEMS = MODULE_NAVIGATION.flatMap((module) => module.groups.flatMap((group) => flatten(group.items)))
  .filter((item) => item.permissionMenuName)
  .sort((a, b) => b.href.length - a.href.length)

/** The O2S menu name of the page open now (the sidebar item whose route it is under), or "". */
export function currentPageMenuName() {
  if (typeof window === "undefined") return ""
  const path = splitCompanyPath(window.location.pathname).path.replace(/\/+$/, "") || "/"
  const item = MENU_ITEMS.find((entry) => path === entry.href || path.startsWith(`${entry.href}/`))
  return item?.permissionMenuName ? toO2sMenuName(item.permissionMenuName) : ""
}
