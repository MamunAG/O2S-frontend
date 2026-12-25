// next/navigation with the company segment handled (lib/company-path.ts): usePathname answers the page's path without
// it, and useRouter adds it to every page it opens. Use these instead of next/navigation's (eslint enforces it).

import { useMemo } from "react"
// eslint-disable-next-line no-restricted-imports
import { usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation"

import { splitCompanyPath } from "@/lib/company-path"
import { withSelectedCompany } from "@/lib/company-selection"

export { useSearchParams } from "next/navigation"

export function usePathname() {
  return splitCompanyPath(useNextPathname()).path
}

export function useRouter(): ReturnType<typeof useNextRouter> {
  const router = useNextRouter()
  return useMemo(
    () => ({
      ...router,
      push: (href, options) => router.push(withSelectedCompany(href), options),
      replace: (href, options) => router.replace(withSelectedCompany(href), options),
      prefetch: (href, options) => router.prefetch(withSelectedCompany(href), options),
    }),
    [router],
  )
}
