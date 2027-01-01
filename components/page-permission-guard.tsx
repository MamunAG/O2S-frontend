"use client"

// Inside every module's layout: a page opens only with View on its menu (the sidebar's rule, lib/module-navigation.ts).
// Otherwise AccessNotice names the menu and the permission to ask for, e.g. after a link from the help assistant or a colleague.
// A courtesy only: the API checks every request itself, so when the permissions can't be read the page opens as before.

import { useEffect, useState, type ComponentProps, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"

import { AccessNotice } from "@/components/access-notice"
import { formatAuditDateTime } from "@/components/app-audit-columns"
import { fetchMenuPermissions, requestMenuAccess } from "@/features/iam/menu-permissions/menu-permission.service"
import { fetchMyPageAccessRequests } from "@/features/iam/page-access-requests/page-access-requests.api"
import { isGlobalAdmin, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedCompanyId } from "@/lib/company-selection"
import { isOrganizationAdmin } from "@/lib/iam-access"
import { findNavigationPage, mayOpenPage, type NavigationPermissionRecord } from "@/lib/module-navigation"
import { loadMyCompanies } from "@/lib/my-companies"
import { usePathname } from "@/lib/navigation"
import { toO2sMenuName } from "@/lib/o2s/menus"
import { readSelectedOrganizationId } from "@/lib/organization-selection"
import { pageScope } from "@/lib/page-scope"

type Access = { everything: boolean; permissions: NavigationPermissionRecord[]; isAdmin: boolean; companyName: string }

const EVERYTHING: Access = { everything: true, permissions: [], isAdmin: true, companyName: "" }

async function loadAccess(): Promise<Access> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL
  const accessToken = window.localStorage.getItem("access_token")
  const user = parseStoredAuthUser(window.localStorage.getItem("auth_user"))
  const organizationId = readSelectedOrganizationId()
  if (isGlobalAdmin(user) || !apiUrl || !accessToken || !user?.id || !organizationId) return EVERYTHING
  try {
    const [permissions, isAdmin, mine] = await Promise.all([
      fetchMenuPermissions({ apiUrl, accessToken, userId: user.id, organizationId }),
      isOrganizationAdmin({ apiUrl, accessToken, user, organizationId }).catch(() => false),
      loadMyCompanies(organizationId),
    ])
    const companyId = readSelectedCompanyId(organizationId)
    const company = mine?.companies.find((item) => item.id === companyId)
    return { everything: false, permissions, isAdmin, companyName: company?.name ?? "" }
  } catch {
    return EVERYTHING
  }
}

/** The notice of a menu that can be asked for, with what became of the user's last request for it. */
function MenuAccessNotice({ menuName, onCheckAgain, ...notice }: { menuName: string } & ComponentProps<typeof AccessNotice>) {
  const organizationId = readSelectedOrganizationId()
  // Only a help: when it can't be read, the page is as without a request.
  const last = useQuery({
    queryKey: ["my-page-access-requests", organizationId, menuName],
    queryFn: () => fetchMyPageAccessRequests({ apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "", organizationId }, menuName),
    retry: false,
  })
  const request = last.data?.[0]
  const note = request?.reviewNote ? ` Note: ${request.reviewNote}` : ""
  return (
    <AccessNotice
      {...notice}
      lastRequest={
        request?.status === "PENDING"
          ? { tone: "waiting", text: `You asked for this on ${formatAuditDateTime(request.createdDate)}. It is waiting for an admin.` }
          : request?.status === "REJECTED"
            ? { tone: "declined", text: `${request.reviewedByName || "An admin"} declined your request on ${formatAuditDateTime(request.reviewedDate)}.${note}` }
            : null
      }
      onCheckAgain={() => {
        void last.refetch()
        onCheckAgain?.()
      }}
    />
  )
}

// Another organization or company is a new page load, so what was read holds until then or "Check again".
export function PagePermissionGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [access, setAccess] = useState<Access | null>(null)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    let cancelled = false
    void loadAccess().then((next) => {
      if (!cancelled) setAccess(next)
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function checkAgain() {
    setChecking(true)
    setAccess(await loadAccess())
    setChecking(false)
  }

  if (!access) {
    return (
      <div role="status" className="flex h-full items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
        <Loader2 className="size-4 animate-spin" />
        Checking your permission
      </div>
    )
  }

  const page = findNavigationPage(pathname)
  if (access.everything || !page || mayOpenPage(page, access.permissions, access.isAdmin)) return <>{children}</>

  if (!page.permissionMenuName) {
    return (
      <AccessNotice
        title={`You do not have permission to open "${page.label}"`}
        description={page.organizationAdmins
          ? "This page is for the admins of the organization. It cannot be given on a menu."
          : "This page is for the system administrators only, because it affects every organization."}
        descriptionBn={page.organizationAdmins
          ? "এই পেজটি শুধু অর্গানাইজেশনের অ্যাডমিনদের জন্য।"
          : "এই পেজটি শুধু সিস্টেম অ্যাডমিনদের জন্য, কারণ এটি সব অর্গানাইজেশনে প্রভাব ফেলে।"}
        steps={["Ask an administrator to make the change for you."]}
        onCheckAgain={() => void checkAgain()}
        checking={checking}
      />
    )
  }

  // The names the admins see on User menu access, where the permission is given.
  const menuName = toO2sMenuName(page.permissionMenuName)
  const companyName = pageScope(pathname) === "company" ? access.companyName : ""
  return (
    <MenuAccessNotice
      menuName={menuName}
      title={`You do not have permission to open "${page.label}"`}
      // another page's notice starts afresh: its own message, nothing sent yet
      key={menuName}
      description={<>To open this page you need the <strong>View</strong> permission on the menu <strong>{menuName}</strong>.</>}
      descriptionBn={`এই পেজ খুলতে "${menuName}" মেনুতে View অনুমতি লাগবে। নিচের Request access বাটন চেপে অ্যাডমিনের কাছে অনুমতি চাইতে পারেন।`}
      facts={[
        { label: "Page", value: page.label },
        { label: "Required menu", value: menuName },
        { label: "Required permission", value: "View" },
        ...(companyName ? [{ label: "Selected company", value: companyName }] : []),
      ]}
      steps={[
        <>Press <strong>Request access</strong>. The admins of your organization get a notification and an email.</>,
        <>An admin approves it on IAM → Page access requests, and you get a notification. To add or change records you also need Create or Update: say so in the message.</>,
        <>Press <strong>Check again</strong>.{companyName ? " If you have this permission in another company, switch to it in the top bar." : ""}</>,
      ]}
      onRequest={(message) =>
        requestMenuAccess({
          apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
          accessToken: window.localStorage.getItem("access_token") ?? "",
          menuName,
          message,
          pagePath: pathname,
        })
      }
      onCheckAgain={() => void checkAgain()}
      checking={checking}
    />
  )
}
