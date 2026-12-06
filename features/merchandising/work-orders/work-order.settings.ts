// The organization's Configuration of each work order type's dialog (R29): page settings for everyone in the
// organization, keyed "<workOrderType>-<setting>" (workOrderConfigKey), so every type keeps its own values.

import { useCallback } from "react"
import { useQuery } from "@tanstack/react-query"

import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { parseStoredAuthUser } from "@/lib/auth-session"
import { isOrganizationAdmin } from "@/lib/iam-access"
import { usePageConfiguration, useSavePageConfiguration } from "@/lib/page-configuration"

import { workOrderConfigKey, type WorkOrderType } from "./work-order.const"

/** The setting that narrows the Item picker: "accessories-work-order-item-group-names", "fabric-purchase-work-order-...". */
export const ITEM_GROUP_NAMES_SETTING = "item-group-names"

export function workOrderItemGroupNamesKey(type: WorkOrderType) {
  return workOrderConfigKey(type, ITEM_GROUP_NAMES_SETTING)
}

/**
 * The Item picker's material groups of one work order type: comma-separated group names, any part of the name, any case
 * (the API's MaterialParams.materialGroupNames); empty = every material. Read from the organization's own row only; only
 * an organization admin (or a global admin) changes it: `canEdit` says so (the API answers 403 to anyone else).
 */
export function useWorkOrderItemGroupNames(ctx: ApiContext, type: WorkOrderType) {
  const key = workOrderItemGroupNamesKey(type)
  const options = { scope: "organization" } as const
  const query = usePageConfiguration(ctx, key, options)
  const { mutateAsync, isPending } = useSavePageConfiguration(ctx, key, options)
  const admin = useQuery({
    queryKey: ["organization-admin", ctx.organizationId],
    queryFn: () =>
      isOrganizationAdmin({
        apiUrl: ctx.apiUrl,
        accessToken: window.localStorage.getItem("access_token") ?? "",
        user: parseStoredAuthUser(window.localStorage.getItem("auth_user")),
        organizationId: ctx.organizationId,
      }),
    enabled: Boolean(ctx.apiUrl && ctx.organizationId),
    staleTime: 60_000,
  })

  const value = query.data?.[key]?.trim() ?? ""
  const save = useCallback(
    async (next: string) => {
      if (next.trim() !== value) await mutateAsync({ values: { [key]: next.trim() } })
    },
    [key, mutateAsync, value],
  )

  return { value, canEdit: admin.data === true, saving: isPending, save }
}
