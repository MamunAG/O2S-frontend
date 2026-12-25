"use client"

import { createElement, useEffect, useState } from "react"

import { readSelectedCompanyId } from "@/lib/company-selection"
import { loadMyCompanies } from "@/lib/my-companies"
import type { HrDisplayColumn } from "./hr-records-section"

// The optional company of the HR setups (shifts, pay groups, holiday calendars, salary structures, HR settings): empty =
// every company of the organization uses the record, else only the company of the page's URL. The API shows a company the
// shared records and its own, so there is no company list to pick from: "All companies" or "Only <this company>".

export type SetupCompany = { id: string; name: string }
export const ALL_COMPANIES = "All companies"
export const SETUP_COMPANY_HINT = "শুধু এই কোম্পানির জন্য, নাকি অর্গানাইজেশনের সব কোম্পানির জন্য।"

/** The company of the page's URL, with its name; null until it is read, or when the URL has none. */
export function useSetupCompany(organizationId: string): SetupCompany | null {
  const [company, setCompany] = useState<SetupCompany | null>(null)
  useEffect(() => {
    const id = organizationId ? readSelectedCompanyId(organizationId) : ""
    let current = true
    void (id ? loadMyCompanies(organizationId) : Promise.resolve(null)).then((mine) => {
      if (!current) return
      const found = mine?.companies.find((item) => item.id === id)
      setCompany(id ? { id, name: found?.displayName || found?.name || "this company" } : null)
    })
    return () => {
      current = false
    }
  }, [organizationId])
  return company
}

/** The select's choices; a record of another company (no company in the URL) keeps its own as a choice. */
export function setupCompanyOptions(company: SetupCompany | null, value = "", valueName?: string | null) {
  return [
    { value: "", label: ALL_COMPANIES },
    ...(company ? [{ value: company.id, label: `Only ${company.name}` }] : []),
    ...(value && value !== company?.id ? [{ value, label: `Only ${valueName || "another company"}` }] : []),
  ]
}

/** The list column: whose record it is. */
export function setupCompanyColumn<T extends { companyId?: string | null; companyName?: string | null }>(): HrDisplayColumn<T> {
  return {
    id: "company",
    header: "Company",
    render: (row) => createElement("span", { className: "text-xs" }, row.companyId ? row.companyName || "-" : ALL_COMPANIES),
  }
}
