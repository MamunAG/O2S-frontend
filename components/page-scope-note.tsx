"use client"

import { usePathname } from "@/lib/navigation"
import { PAGE_SCOPE_TEXT, pageScope } from "@/lib/page-scope"

/** "Company wise · " / "Organization wise · " before a page's hero description (`ModulePageHeader` has it already). */
export function PageScopeNote() {
  const { label, hint } = PAGE_SCOPE_TEXT[pageScope(usePathname())]
  return (
    <span title={hint}>
      <span className="font-semibold text-slate-900 dark:text-slate-100">{label}</span>
      {" · "}
    </span>
  )
}
