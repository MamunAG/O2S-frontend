"use client"

import { useEffect } from "react"
// The browser's own path is needed here, company segment included.
// eslint-disable-next-line no-restricted-imports
import { usePathname } from "next/navigation"

import { isPageWithoutCompany, joinCompanyPath, splitCompanyPath } from "@/lib/company-path"
import { openCompany, readSelectedCompanyId } from "@/lib/company-selection"
import { loadMyCompanies } from "@/lib/my-companies"
import { readSelectedOrganizationId } from "@/lib/organization-selection"

/** The company this page was loaded for ("" until its URL has one). */
let pageCompanyId = ""

/** Opens one of the user's companies when the URL has none, or one that is not theirs. */
async function checkCompany(isCancelled: () => boolean) {
  const organizationId = readSelectedOrganizationId()
  const mine = await loadMyCompanies(organizationId)
  // null = could not be read (offline, signed out): nothing is changed on a guess.
  if (!mine || isCancelled() || organizationId !== readSelectedOrganizationId()) return

  const selected = readSelectedCompanyId(organizationId)
  if (selected && mine.companies.some((company) => company.id === selected)) return
  // Their default company (the backend sends it only while it is one of theirs here), else the first (admins too;
  // there is no "all companies").
  const next = mine.defaultCompanyId || mine.companies[0]?.id || ""
  if (next !== selected) openCompany(next, { replace: true })
}

/** Makes sure every page has a company of the user's in its URL, the only place it is kept (lib/company-selection.ts). */
export function CompanyUrlSync() {
  const pathname = usePathname()

  useEffect(() => {
    // The company was kept here before it moved to the URL.
    try {
      window.localStorage.removeItem("selected_company_ids")
    } catch {
      // storage blocked: nothing was kept
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    // Deferred: on the first load Next hooks history.replaceState in a parent effect, which runs after this one.
    const timer = window.setTimeout(() => {
      const { pathname: path, search, hash } = window.location
      if (isPageWithoutCompany(path)) return
      const current = splitCompanyPath(path).companyId
      // An in-app link to another company: the open screens hold the previous one's data.
      if (current && pageCompanyId && current !== pageCompanyId) {
        window.location.reload()
        return
      }
      // An in-app redirect that lost the company: this tab's one again.
      if (!current && pageCompanyId) {
        window.history.replaceState(null, "", joinCompanyPath(pageCompanyId, `${path}${search}${hash}`))
      }
      pageCompanyId = current || pageCompanyId
      void checkCompany(() => cancelled)
    }, 0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [pathname])

  return null
}
