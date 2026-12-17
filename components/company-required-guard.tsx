"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Factory as CompanyIcon, Loader2, Plus, Send } from "lucide-react"

import { Button } from "@/components/ui/button"
import { CompanyQuickEntryDialog } from "@/features/app-config/company/company-quick-entry-dialog"
import { RequestCompanyPermissionDialog } from "@/features/onboarding/request-company-permission-dialog"
import { loadMyCompanies } from "@/lib/my-companies"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

type Checked = { organizationId: string; hasCompany: boolean; isAdmin: boolean }

/**
 * A module (its left menu and pages) opens only for a user with at least one company in the selected organization.
 * Without one it shows how to get there: an admin adds a company, anyone else asks the admins for permission.
 */
export function CompanyRequiredGuard({ children }: { children: ReactNode }) {
  const [organizationId, setOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )
  const [checked, setChecked] = useState<Checked | null>(null)
  const [dialog, setDialog] = useState<"add" | "request" | null>(null)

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
    loadMyCompanies(organizationId).then((mine) => {
      if (cancelled) return
      setChecked({ organizationId, hasCompany: Boolean(mine && mine.companies.length > 0), isAdmin: Boolean(mine?.isUnrestricted) })
    })
    return () => {
      cancelled = true
    }
  }, [organizationId])

  if (checked?.organizationId !== organizationId) {
    return (
      <div role="status" className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
        <Loader2 className="size-5 animate-spin text-sky-500" />
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Preparing your workspace…</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">Checking your companies and permissions</p>
      </div>
    )
  }

  if (checked.hasCompany) return <>{children}</>

  return (
    <div className="flex h-full items-center justify-center p-4">
      <div className="flex max-w-md flex-col items-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-amber-500 text-white">
          <CompanyIcon className="size-5" />
        </div>
        <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">No company yet</h3>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
          {checked.isAdmin
            ? "Modules and menus appear once this organization has a company."
            : "Modules and menus appear once an admin gives you a company in this organization."}
        </p>
        <p lang="bn" className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
          {checked.isAdmin
            ? "একটি কোম্পানি যোগ করলেই মডিউল ও মেনু দেখা যাবে।"
            : "অ্যাডমিন আপনাকে কোম্পানির অনুমতি দিলে মডিউল ও মেনু দেখা যাবে।"}
        </p>
        {checked.isAdmin ? (
          <Button type="button" className="mt-6 rounded-xl" onClick={() => setDialog("add")}>
            <Plus className="size-3.5" />
            Add company
          </Button>
        ) : (
          <Button type="button" className="mt-6 rounded-xl" onClick={() => setDialog("request")}>
            <Send className="size-3.5" />
            Request company permission
          </Button>
        )}
      </div>

      <RequestCompanyPermissionDialog
        open={dialog === "request"}
        organizationName="this organization"
        onOpenChange={(open) => setDialog(open ? "request" : null)}
      />
      {dialog === "add" ? (
        <CompanyQuickEntryDialog
          open
          organizationId={organizationId}
          onOpenChange={(open) => setDialog(open ? "add" : null)}
          onCreated={() => window.location.reload()}
        />
      ) : null}
    </div>
  )
}
