// GMT Costing's calculation settings, kept in the database as page settings (lib/page-configuration.ts), one row per
// setting under the key gmtCosting.<setting>: "true" / "false" for the flags, the text for the name lists. A key with
// no row takes DEFAULT_SETTINGS. The row the caller gets is the most specific one: their own in the selected factory,
// their own, the factory's, then the organization's, so a setting can apply to one user, one factory or both. The
// Calculation popover saves the caller's own rows; GMT budget and booking read the same keys. The Fabric costing dialog's
// Configuration is the organization's instead (useGmtCostingOrganizationSettings): one row for everyone.

"use client"

import { useCallback, useMemo } from "react"
import { useQuery } from "@tanstack/react-query"

import { parseStoredAuthUser } from "@/lib/auth-session"
import { isOrganizationAdmin } from "@/lib/iam-access"
import { usePageConfiguration, useSavePageConfiguration } from "@/lib/page-configuration"

import { DEFAULT_SETTINGS, type GmtCostingSettings } from "./gmt-costing.calc"
import type { ApiContext } from "./gmt-costing.api"

export const GMT_COSTING_SETTINGS_PREFIX = "gmtCosting."

const keyOf = (setting: keyof GmtCostingSettings) => `${GMT_COSTING_SETTINGS_PREFIX}${setting}`

const flagOf = (value: string | null | undefined, fallback: boolean) => {
  const text = value?.trim().toLowerCase()
  if (text === "true" || text === "1") return true
  if (text === "false" || text === "0") return false
  return fallback
}

const textOf = (value: string | null | undefined, fallback: string) => (value?.trim() ? value.trim() : fallback)

/** The settings from the stored values; a missing or unreadable value keeps its default. */
export function settingsFromValues(values: Record<string, string | null> | undefined): GmtCostingSettings {
  const v = values ?? {}
  return {
    isFabricForwardCalculation: flagOf(v[keyOf("isFabricForwardCalculation")], DEFAULT_SETTINGS.isFabricForwardCalculation),
    isGmtForwardCalculation: flagOf(v[keyOf("isGmtForwardCalculation")], DEFAULT_SETTINGS.isGmtForwardCalculation),
    fabricMaterialGroupNames: textOf(v[keyOf("fabricMaterialGroupNames")], DEFAULT_SETTINGS.fabricMaterialGroupNames),
    knittingProcessNames: textOf(v[keyOf("knittingProcessNames")], DEFAULT_SETTINGS.knittingProcessNames),
    yarnDyeingProcessNames: textOf(v[keyOf("yarnDyeingProcessNames")], DEFAULT_SETTINGS.yarnDyeingProcessNames),
  }
}

/** The values of the settings that differ between `from` and `to`, ready to save. */
function changedValues(from: GmtCostingSettings, to: GmtCostingSettings) {
  const values: Record<string, string> = {}
  for (const setting of Object.keys(to) as (keyof GmtCostingSettings)[]) {
    if (from[setting] !== to[setting]) values[keyOf(setting)] = String(to[setting])
  }
  return values
}

/**
 * The settings of the GMT costing screens, fetched on page load (React Query, shared by every dialog that reads
 * them). `ready` is false until the first answer (or its failure: then the defaults hold). `save` stores the
 * changed settings as the caller's own and rejects with the server's message when a write fails.
 */
export function useGmtCostingSettings(ctx: ApiContext) {
  const query = usePageConfiguration(ctx, GMT_COSTING_SETTINGS_PREFIX)
  const mutation = useSavePageConfiguration(ctx, GMT_COSTING_SETTINGS_PREFIX)
  const settings = useMemo(() => settingsFromValues(query.data), [query.data])
  const { mutateAsync } = mutation

  const save = useCallback(
    async (next: GmtCostingSettings) => {
      const values = changedValues(settings, next)
      if (Object.keys(values).length > 0) await mutateAsync({ values, scope: "user" })
    },
    [mutateAsync, settings],
  )

  return {
    settings,
    ready: !query.isLoading,
    error: query.error,
    saving: mutation.isPending,
    save,
  }
}

// ---------- the organization's settings: one value for every member ----------

/** Fabric costing's Yarn picker lists only the materials of these groups (Configuration popover). */
export const FABRIC_COST_MATERIAL_GROUP_NAMES_KEY = `${GMT_COSTING_SETTINGS_PREFIX}fabricCostMaterialGroupNames`

/**
 * The GMT costing settings the whole organization shares, read from the organization's own row only (a user's or a
 * factory's row of the same key does not count). Only an organization admin (or a global admin) changes them:
 * `canEdit` says so (the API answers 403 to anyone else).
 *
 * `fabricCostMaterialGroupNames`: comma-separated group names, any part of the name, any case; empty = every
 * material. The API filters the Yarn picker by them, page by page (MaterialParams.materialGroupNames).
 */
export function useGmtCostingOrganizationSettings(ctx: ApiContext) {
  const options = { scope: "organization" } as const
  const query = usePageConfiguration(ctx, FABRIC_COST_MATERIAL_GROUP_NAMES_KEY, options)
  const mutation = useSavePageConfiguration(ctx, FABRIC_COST_MATERIAL_GROUP_NAMES_KEY, options)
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
  const fabricCostMaterialGroupNames = query.data?.[FABRIC_COST_MATERIAL_GROUP_NAMES_KEY]?.trim() ?? ""
  const { mutateAsync } = mutation

  const saveFabricCostMaterialGroupNames = useCallback(
    async (value: string) => {
      if (value.trim() !== fabricCostMaterialGroupNames) {
        await mutateAsync({ values: { [FABRIC_COST_MATERIAL_GROUP_NAMES_KEY]: value.trim() } })
      }
    },
    [fabricCostMaterialGroupNames, mutateAsync],
  )

  return {
    fabricCostMaterialGroupNames,
    ready: !query.isLoading,
    canEdit: admin.data === true,
    saving: mutation.isPending,
    saveFabricCostMaterialGroupNames,
  }
}
