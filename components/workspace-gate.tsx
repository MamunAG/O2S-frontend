"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "@/lib/navigation"

import { CompanyQuickEntryDialog } from "@/features/app-config/company/company-quick-entry-dialog"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { CreateOrganizationFlow } from "@/features/onboarding/create-organization-flow"
import { CompanyRequiredDialog } from "@/features/onboarding/company-required-dialog"
import { OnboardingChoiceDialog } from "@/features/onboarding/onboarding-choice-dialog"
import { RequestCompanyPermissionDialog } from "@/features/onboarding/request-company-permission-dialog"
import { SwitchOrganizationDialog } from "@/features/onboarding/switch-organization-dialog"
import { fetchCurrentUserOrganizations } from "@/features/organization/organization.service"
import { isPasswordChangeRequired, parseStoredAuthUser, SET_PASSWORD_PATH } from "@/lib/auth-session"
import { reloadForOrganization } from "@/lib/company-selection"
import { loadMyCompanies } from "@/lib/my-companies"
import { organizationIdOfToken, readSelectedOrganizationId, switchOrganization } from "@/lib/organization-selection"

/** Pages an account may still open without an organization or a company (the request form among them). */
const OPEN_PAGES = ["/organization-access-request", "/profile", "/account", "/notifications", "/reminders", "/approvals", "/unsubscribe"]

/** The selected organization, when the user has no company in it. */
type NoCompany = { organizationId: string; organizationName: string; isAdmin: boolean; canCreate: boolean }

type CompanyDialog = "create" | "request" | "switch" | null

/**
 * Makes sure the token carries an organization (the backend's choice: the last switched to, else the default, else
 * the first; reloads when another tab switches) and holds the user
 * at two steps until they are done: an account with no organization chooses to create one or to request access,
 * and a user with no company in the selected organization creates one or requests company permission. Mounted once,
 * in the top bar; it draws nothing else (the organization is switched from the company menu).
 */
export function WorkspaceGate() {
  const router = useRouter()
  const pathname = usePathname()
  const [noOrganization, setNoOrganization] = useState(false)
  const [creatingOrganization, setCreatingOrganization] = useState(false)
  const [noCompany, setNoCompany] = useState<NoCompany | null>(null)
  const [companyDialog, setCompanyDialog] = useState<CompanyDialog>(null)
  const [requestSent, setRequestSent] = useState(false)

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? ""
    const accessToken = window.localStorage.getItem("access_token") ?? ""
    const user = parseStoredAuthUser(window.localStorage.getItem("auth_user"))
    if (!apiUrl || !accessToken || !user?.id) return
    // A one-time password: a new one first (the backend refuses everything else meanwhile).
    if (isPasswordChangeRequired()) {
      window.location.replace(SET_PASSWORD_PATH)
      return
    }

    let cancelled = false

    async function check() {
      const organizations = await fetchCurrentUserOrganizations({ apiUrl, accessToken })
      if (cancelled) return
      setNoOrganization(organizations.length === 0)
      if (organizations.length === 0) return

      // The token says which organization the user works in (the backend picks it). A token without one (signed
      // in before joining, or before organizations were in tokens) gets one now: the default, else the first.
      const organization = organizations.find((item) => item.id === readSelectedOrganizationId())
      if (!organization) {
        const fallback = organizations.find((item) => item.isDefault) ?? organizations[0]
        await switchOrganization(fallback.id)
        if (!cancelled) reloadForOrganization()
        return
      }

      // null = could not be read (offline, ...): nothing is blocked on a guess.
      const mine = await loadMyCompanies(organization.id)
      if (cancelled || !mine || mine.companies.length > 0) return

      const canCreate =
        mine.isUnrestricted ||
        (await fetchCurrentMenuPermission({ apiUrl, accessToken, organizationId: organization.id, menuName: "Company" })
          .then((permission) => permission.canCreate)
          .catch(() => false))
      if (cancelled) return
      setNoCompany({ organizationId: organization.id, organizationName: organization.name, isAdmin: mine.isUnrestricted, canCreate })
    }

    check().catch(() => {
      // offline or signed out: the pages show their own errors
    })

    // Another tab switched organization (the token is shared): this page's data is the old organization's.
    function handleStorage(event: StorageEvent) {
      if (event.key !== "access_token" || !event.newValue) return
      if (organizationIdOfToken(event.newValue) !== organizationIdOfToken(event.oldValue)) reloadForOrganization()
    }
    window.addEventListener("storage", handleStorage)

    return () => {
      cancelled = true
      window.removeEventListener("storage", handleStorage)
    }
  }, [])

  const onOpenPage = OPEN_PAGES.some((path) => pathname === path || pathname.startsWith(`${path}/`))
  const blockedByOrganization = noOrganization && !onOpenPage
  const blockedByCompany = Boolean(noCompany) && !noOrganization && !onOpenPage

  useEffect(() => {
    // Module pages make no sense without an organization: the choice is shown on the home page.
    if (blockedByOrganization && pathname !== "/") router.replace("/")
  }, [blockedByOrganization, pathname, router])

  return (
    <>
      <OnboardingChoiceDialog
        open={blockedByOrganization && !creatingOrganization}
        onCreateOrganization={() => setCreatingOrganization(true)}
        onRequestAccess={() => router.push("/organization-access-request")}
      />
      <CreateOrganizationFlow open={creatingOrganization} onCancel={() => setCreatingOrganization(false)} />

      {noCompany ? (
        <>
          <CompanyRequiredDialog
            open={blockedByCompany && companyDialog === null}
            organizationName={noCompany.organizationName}
            isAdmin={noCompany.isAdmin}
            canCreate={noCompany.canCreate}
            requestSent={requestSent}
            onCreateCompany={() => setCompanyDialog("create")}
            onRequestPermission={() => setCompanyDialog("request")}
            onSwitchOrganization={() => setCompanyDialog("switch")}
          />
          {companyDialog === "create" ? (
            <CompanyQuickEntryDialog
              open
              organizationId={noCompany.organizationId}
              onOpenChange={(open) => setCompanyDialog(open ? "create" : null)}
              onCreated={() => window.location.reload()}
            />
          ) : null}
          <RequestCompanyPermissionDialog
            open={companyDialog === "request"}
            organizationName={noCompany.organizationName}
            onOpenChange={(open) => setCompanyDialog(open ? "request" : null)}
            onSent={() => setRequestSent(true)}
          />
          <SwitchOrganizationDialog open={companyDialog === "switch"} onOpenChange={(open) => setCompanyDialog(open ? "switch" : null)} />
        </>
      ) : null}
    </>
  )
}
