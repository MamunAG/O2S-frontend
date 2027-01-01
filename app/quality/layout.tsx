import { type ReactNode } from "react"

import { CompanyRequiredGuard } from "@/components/company-required-guard"
import { ModuleShell } from "@/components/module-shell"
import { ModuleSidebarWorkspace } from "@/components/module-sidebar-workspace"
import { PagePermissionGuard } from "@/components/page-permission-guard"

export default function QualityLayout({
  children,
}: {
  children: ReactNode
}) {
  return (
    <ModuleShell
      current="quality"
      mainClassName="bg-[radial-gradient(circle_at_top_left,_rgba(244,63,94,0.14),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.14),_transparent_28%),linear-gradient(180deg,_#fff1f2_0%,_#f8fafc_48%,_#ffffff_100%)] dark:bg-[radial-gradient(circle_at_top_left,_rgba(244,63,94,0.2),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.2),_transparent_28%),linear-gradient(180deg,_#020617_0%,_#111827_48%,_#020617_100%)]"
    >
      {/* No company in the organization: no left menu and no page, only how to get one. */}
      <CompanyRequiredGuard>
        <ModuleSidebarWorkspace moduleKey="quality">
          <PagePermissionGuard>{children}</PagePermissionGuard>
        </ModuleSidebarWorkspace>
      </CompanyRequiredGuard>
    </ModuleShell>
  )
}
