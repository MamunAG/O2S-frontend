// A page's settings, kept in the database (SUP_PAGE_CONFIGURATION_INFO) as key / value rows, not in the browser.
// GET /api/v1/{organizationId}/support/page-configuration?keyPrefix=&companyId= answers one value per key: the
// caller's most specific row (user in the company > user > company > organization). A page reads its keys with
// usePageConfiguration on load and saves with useSavePageConfiguration; "user" rows are the caller's own, any member
// saves them, while rows for everyone, a company or another user are the organization admins' (403 otherwise).
// Values are text: a page turns them into its own types (e.g. gmt-costing.settings.ts).

"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { request, type ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { readSelectedCompanyId } from "@/lib/company-selection"

export type PageConfigurationScope = "user-company" | "user" | "company" | "organization"

export type PageConfigurationRow = {
  id: string
  key: string
  value: string | null
  userId: string | null
  companyId: string | null
  scope: PageConfigurationScope | null
  updatedDate: string | null
  updatedByName: string | null
}

export type PageConfigurationSave = {
  key: string
  value: string | null
  /** "user" / "user-company" without userId = the caller; the company of "user-company" / "company" is companyId. */
  scope: PageConfigurationScope
  userId?: string | null
  companyId?: string | null
}

const PATH = "/support/page-configuration"

/** How a page's settings are read: the caller's most specific row (default), or the organization's row only. */
export type PageConfigurationReadOptions = { scope?: "organization" }

export function fetchPageConfiguration(ctx: ApiContext, keyPrefix: string, companyId: string, options?: PageConfigurationReadOptions) {
  return request<PageConfigurationRow[]>(ctx, PATH, {
    query: options?.scope ? { keyPrefix, scope: options.scope } : { keyPrefix, companyId },
    fallback: "The page settings could not be loaded.",
  })
}

export function savePageConfiguration(ctx: ApiContext, row: PageConfigurationSave) {
  return request<PageConfigurationRow>(ctx, PATH, {
    method: "PUT",
    body: { id: "", ...row },
    fallback: "The page setting could not be saved.",
  })
}

/**
 * The React Query key of a page's settings: they differ per organization and selected company; the organization's
 * own rows (scope "organization") do not depend on the company.
 */
export function pageConfigurationQueryKey(organizationId: string, companyId: string, keyPrefix: string, scope?: "organization") {
  return ["page-configuration", organizationId, scope ?? companyId, keyPrefix] as const
}

/**
 * The values of every key starting with keyPrefix (key -> value), fetched once per page load and shared. With
 * `{ scope: "organization" }` only the rows for everyone count: one value for every member of the organization.
 */
export function usePageConfiguration(ctx: ApiContext, keyPrefix: string, options?: PageConfigurationReadOptions) {
  const companyId = readSelectedCompanyId(ctx.organizationId)
  const query = useQuery({
    queryKey: pageConfigurationQueryKey(ctx.organizationId, companyId, keyPrefix, options?.scope),
    queryFn: async () => {
      const rows = await fetchPageConfiguration(ctx, keyPrefix, companyId, options)
      return Object.fromEntries((rows ?? []).map((row) => [row.key, row.value])) as Record<string, string | null>
    },
    enabled: Boolean(ctx.apiUrl && ctx.organizationId),
  })
  return { ...query, companyId }
}

/**
 * Saves values under keyPrefix as one scope (default: the caller's own; with `{ scope: "organization" }` the rows for
 * everyone, which only an organization admin may write: 403 otherwise). The cached values change at once, the rows
 * are written one by one, and the cache goes back to the server's answer if a write fails.
 */
export function useSavePageConfiguration(ctx: ApiContext, keyPrefix: string, options?: PageConfigurationReadOptions) {
  const client = useQueryClient()
  const companyId = readSelectedCompanyId(ctx.organizationId)
  const queryKey = pageConfigurationQueryKey(ctx.organizationId, companyId, keyPrefix, options?.scope)

  return useMutation({
    mutationFn: async ({ values, scope = options?.scope ?? "user" }: { values: Record<string, string | null>; scope?: PageConfigurationScope }) => {
      const companyOfScope = scope === "user-company" || scope === "company" ? companyId || null : null
      for (const [key, value] of Object.entries(values)) {
        await savePageConfiguration(ctx, { key, value, scope, companyId: companyOfScope })
      }
    },
    onMutate: async ({ values }) => {
      await client.cancelQueries({ queryKey })
      const previous = client.getQueryData<Record<string, string | null>>(queryKey)
      client.setQueryData<Record<string, string | null>>(queryKey, { ...(previous ?? {}), ...values })
      return { previous }
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) client.setQueryData(queryKey, context.previous)
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  })
}
