"use client"

import { useEffect } from "react"
// The browser's own path is needed here, company segment included.
// eslint-disable-next-line no-restricted-imports
import { usePathname } from "next/navigation"

import { withSelectedCompany } from "@/lib/company-selection"

/** A page opened without a company in its URL (a bookmark, a notification, a redirect) gets the remembered one. */
export function CompanyUrlSync() {
  const pathname = usePathname()

  useEffect(() => {
    // Deferred: on the first load Next hooks history.replaceState in a parent effect, which runs after this one.
    const timer = window.setTimeout(() => {
      const { pathname: path, search, hash } = window.location
      const current = `${path}${search}${hash}`
      const next = withSelectedCompany(current)
      if (next !== current) window.history.replaceState(null, "", next)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [pathname])

  return null
}
