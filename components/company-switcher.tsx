"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { ArrowLeftRight, ChevronDown, Factory as CompanyIcon, Loader2, Send, Star } from "lucide-react"
import { toast } from "sonner"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { CompanySwitcherSkeleton } from "@/components/nav-skeletons"
import { saveMyDefaultCompany } from "@/features/iam/user-company-permissions/user-company-permission.service"
import type { MyCompaniesRecord } from "@/features/iam/user-company-permissions/user-company-permission.types"
import { RequestCompanyPermissionDialog } from "@/features/onboarding/request-company-permission-dialog"
import { SwitchOrganizationDialog } from "@/features/onboarding/switch-organization-dialog"
import { fetchCurrentUserOrganizations } from "@/features/organization/organization.service"
import { openCompany, readRememberedCompanyId, readSelectedCompanyId, writeSelectedCompanyId } from "@/lib/company-selection"
import { loadMyCompanies, rememberMyCompanies } from "@/lib/my-companies"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"
import { cn } from "@/lib/utils"

type Loaded = { organizationId: string; organizationName: string; mine: MyCompaniesRecord | null }

const subscribeNothing = () => () => {}

/**
 * The top bar's company menu (it replaces the organization combobox): the company the user works in, then "Set
 * selected company as default" (saved on the user, selected on their next sign-in), "Request company permission" for
 * a non-admin, and "Switch organization". Companies are added from Company Setup.
 * The company-based screens show only the selected company's records and the left menu hides those the user may not
 * use in it; a user with no company sees no module at all. Switching loads the page again under the new company's URL.
 */
export function CompanySwitcher({ className }: { className?: string }) {
  const [organizationId, setOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false)
  const [dialog, setDialog] = useState<"switch" | "request" | null>(null)
  const [savingDefault, setSavingDefault] = useState(false)

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()
      setOrganizationId(next || "")
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [])

  useEffect(() => {
    if (!organizationId) return
    let cancelled = false
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? ""
    const accessToken = window.localStorage.getItem("access_token") ?? ""

    Promise.all([
      loadMyCompanies(organizationId),
      fetchCurrentUserOrganizations({ apiUrl, accessToken }).catch(() => []),
    ]).then(([mine, organizations]) => {
      if (cancelled) return
      const organizationName = organizations.find((organization) => organization.id === organizationId)?.name ?? "Organization"
      setLoaded({ organizationId, organizationName, mine })
      if (!mine) return

      // The URL's company is remembered once it is known to be theirs. None yet (a new sign-in clears it), or one the
      // user does not have here: the remembered one, else their default company (the backend sends it only while it
      // is one of theirs here), else the first (admins too; there is no "all companies").
      const stored = readSelectedCompanyId(organizationId)
      const valid = stored ? mine.companies.some((company) => company.id === stored) : mine.companies.length === 0
      if (!valid) {
        const remembered = readRememberedCompanyId(organizationId)
        const next =
          mine.companies.find((company) => company.id === remembered)?.id || mine.defaultCompanyId || mine.companies[0]?.id || ""
        if (next !== stored) openCompany(next, { replace: true })
      } else if (stored) {
        writeSelectedCompanyId(stored, organizationId)
      }
    })

    return () => {
      cancelled = true
    }
  }, [organizationId])

  const current = loaded?.organizationId === organizationId ? loaded : null
  // The server cannot see the selected organization: render nothing until hydrated, as it did (no mismatch).
  if (!hydrated || !organizationId) return null
  // Same size as the switcher, so the top bar shows something is loading instead of a gap.
  if (!current) return <CompanySwitcherSkeleton className={className} />

  const mine = current.mine
  const isAdmin = Boolean(mine?.isUnrestricted)
  const companies = mine?.companies ?? []
  const selected = readSelectedCompanyId(organizationId)
  const selectedCompany = companies.find((company) => company.id === selected)
  const selectedLabel = selectedCompany
    ? selectedCompany.displayName || selectedCompany.name
    : companies.length === 0
      ? "No company"
      : "Choose a company"
  const defaultCompanyId = mine?.defaultCompanyId ?? ""
  const selectedIsDefault = Boolean(selectedCompany) && selectedCompany?.id === defaultCompanyId

  async function setSelectedAsDefault() {
    if (!selectedCompany || selectedIsDefault || savingDefault) return
    setSavingDefault(true)
    try {
      const next = await saveMyDefaultCompany({
        apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
        accessToken: window.localStorage.getItem("access_token") ?? "",
        organizationId,
        companyId: selectedCompany.id,
      })
      rememberMyCompanies(organizationId, next)
      setLoaded((previous) => (previous?.organizationId === organizationId ? { ...previous, mine: next } : previous))
      toast.success(`${selectedCompany.displayName || selectedCompany.name} is now your default company.`)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Unable to set the default company right now.")
    } finally {
      setSavingDefault(false)
    }
  }

  return (
    <>
      {/* modal={false}: a dialog opened from an item would otherwise leave the page without pointer events. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Company and organization"
            className={cn(
              "flex h-9 w-[15rem] max-w-[min(15rem,calc(100vw-7rem))] items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-left transition hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 dark:border-white/10 dark:bg-white/5 dark:hover:border-white/20",
              className,
            )}
          >
            <CompanyIcon className={cn("size-3.5 shrink-0", companies.length === 0 ? "text-amber-600" : "text-slate-500")} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">{current.organizationName}</span>
              <span className={cn("block truncate text-xs font-medium", companies.length === 0 ? "text-amber-700 dark:text-amber-300" : "text-slate-900 dark:text-white")}>
                {selectedLabel}
              </span>
            </span>
            <ChevronDown className="size-3.5 shrink-0 text-slate-400" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Company</DropdownMenuLabel>
          {companies.length === 0 ? (
            <DropdownMenuItem disabled className="text-xs">
              {isAdmin ? "No company in this organization yet" : "You have no company yet"}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuRadioGroup
              value={selected}
              onValueChange={(companyId) => {
                if (!companyId || companyId === selected) return
                openCompany(companyId)
              }}
            >
              {companies.map((company) => (
                <DropdownMenuRadioItem key={company.id} value={company.id} className="text-xs">
                  <span className="min-w-0 flex-1 truncate">{company.displayName || company.name}</span>
                  {company.id === defaultCompanyId ? (
                    <span className="shrink-0 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                      Default
                    </span>
                  ) : null}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          )}
          <DropdownMenuSeparator />
          {selectedCompany ? (
            <DropdownMenuItem
              className="text-xs"
              disabled={selectedIsDefault || savingDefault}
              onSelect={() => void setSelectedAsDefault()}
            >
              {savingDefault ? <Loader2 className="size-3.5 animate-spin" /> : <Star className={cn("size-3.5", selectedIsDefault && "fill-amber-400 text-amber-500")} />}
              {selectedIsDefault ? "Selected company is your default" : "Set selected company as default"}
            </DropdownMenuItem>
          ) : null}
          {isAdmin ? null : (
            <DropdownMenuItem className="text-xs" onSelect={() => setDialog("request")}>
              <Send className="size-3.5" />
              Request company permission
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className="text-xs" onSelect={() => setDialog("switch")}>
            <ArrowLeftRight className="size-3.5" />
            Switch organization
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SwitchOrganizationDialog open={dialog === "switch"} onOpenChange={(open) => setDialog(open ? "switch" : null)} />
      <RequestCompanyPermissionDialog
        open={dialog === "request"}
        organizationName={current.organizationName}
        onOpenChange={(open) => setDialog(open ? "request" : null)}
      />
    </>
  )
}
