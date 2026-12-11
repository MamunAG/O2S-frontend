import { type ReactNode } from "react"

import { ModuleSidebarWorkspace } from "@/components/module-sidebar-workspace"

export function MerchandisingWorkspace({ children }: { children?: ReactNode }) {
  return <ModuleSidebarWorkspace moduleKey="merchandising">{children}</ModuleSidebarWorkspace>
}
