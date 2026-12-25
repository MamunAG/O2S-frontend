"use client"

import { useSyncExternalStore, type ComponentProps } from "react"
// eslint-disable-next-line no-restricted-imports
import NextLink from "next/link"

import { withSelectedCompany } from "@/lib/company-selection"

const subscribeNothing = () => () => {}

/**
 * next/link that keeps the selected company in the URL (/{companyId}/page). Use it for every link inside the app.
 * The server does not know the company, so the first render has the plain href and hydration adds the company.
 */
export default function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const resolved = useSyncExternalStore(
    subscribeNothing,
    () => (typeof href === "string" ? withSelectedCompany(href) : href),
    () => href,
  )
  return <NextLink href={resolved} {...props} />
}
