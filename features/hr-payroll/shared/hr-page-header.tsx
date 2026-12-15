"use client"

import { ModulePageHeader, type ModulePageHeaderProps } from "@/components/module-page-header"

/** Every HR page's header: the shared `ModulePageHeader` (R1, R13) with the module's eyebrow. */
export function HrPageHeader({
  eyebrow = "HR & Payroll",
  ...props
}: Omit<ModulePageHeaderProps, "eyebrow"> & { eyebrow?: string }) {
  return <ModulePageHeader eyebrow={eyebrow} {...props} />
}
