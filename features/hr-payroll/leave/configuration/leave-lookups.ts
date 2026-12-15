"use client"

import type { AppComboboxOption } from "@/components/app-combobox"
import type { MasterDataRecord } from "../../master-data/master-data.types"
import { hrRequest } from "../../shared/hr-api"
import type { HrRequestContext } from "../../shared/hr-api"
import type { HrOption } from "../../shared/hr.types"

/** The organization's master-data records of one kind (at most 100), as select options "CODE · Name". */
export async function loadConfigOptions(context: HrRequestContext, apiPath: string, activeOnly = false): Promise<HrOption[]> {
  const page = await hrRequest<{ items: MasterDataRecord[] }>(context, `/api/v1/hr/master-data/${apiPath}`, {
    query: { page: 1, limit: 100, isActive: activeOnly ? "true" : undefined },
  })
  return (page.items ?? []).map((item) => ({ value: item.id, label: `${item.code} · ${item.name}` }))
}

export function optionLabel(options: HrOption[], id: unknown) {
  const value = id == null ? "" : String(id)
  return options.find((option) => option.value === value)?.label ?? (value || "-")
}

export function asComboboxOption(options: HrOption[], id: unknown): AppComboboxOption | null {
  const value = id == null ? "" : String(id)
  return value ? { value, label: optionLabel(options, value) } : null
}
