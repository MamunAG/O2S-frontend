"use client"

import { useEffect, useState } from "react"

import { readSelectedCompanyId } from "@/lib/company-selection"
import { loadMyCompanies } from "@/lib/my-companies"

// Every HR & Payroll record belongs to one company: a list shows the company of the page's URL and a new record is made
// for it (the API takes it from x-company-id), so no form has a Company field and no list a Company column.

export type SetupCompany = { id: string; name: string }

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
