"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Loader2 } from "lucide-react"

import { AccessNotice } from "@/components/access-notice"
import { parseStoredAuthUser } from "@/lib/auth-session"
import { canOpenIam } from "@/lib/iam-access"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

/** Shows the IAM pages only to the selected organization's admins (and global admins). */
export function IamAccessGuard({ children }: { children: ReactNode }) {
  const [organizationId, setOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )
  // Which organization the last check was for, so "checking" is derived rather than set in the effect.
  const [checked, setChecked] = useState<{ organizationId: string; allowed: boolean } | null>(null)

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()
      setOrganizationId(next || "")
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [])

  useEffect(() => {
    let cancelled = false
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? ""
    const accessToken = window.localStorage.getItem("access_token") ?? ""
    const user = parseStoredAuthUser(window.localStorage.getItem("auth_user"))
    const check = apiUrl && accessToken ? canOpenIam({ apiUrl, accessToken, user, organizationId }) : Promise.resolve(false)

    check
      .catch(() => false)
      .then((allowed) => {
        if (!cancelled) setChecked({ organizationId, allowed })
      })

    return () => {
      cancelled = true
    }
  }, [organizationId])

  if (checked?.organizationId !== organizationId) {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
        <Loader2 className="size-4 animate-spin" />
        Checking access
      </div>
    )
  }

  if (!checked.allowed) {
    return (
      <AccessNotice
        title="IAM is for the admins of the organization"
        description="Users, permissions and access are managed here. To open these pages you must be an admin of the selected organization."
        descriptionBn="এখানে ব্যবহারকারী ও অনুমতি নিয়ন্ত্রণ করা হয়। এই পেজগুলো খুলতে আপনাকে অর্গানাইজেশনের অ্যাডমিন হতে হবে।"
        facts={[{ label: "Required role", value: "Organization admin" }]}
        steps={["Ask an admin of the organization to make the change you need, or to give you the admin role on IAM → Organization Access."]}
      />
    )
  }

  return <>{children}</>
}
