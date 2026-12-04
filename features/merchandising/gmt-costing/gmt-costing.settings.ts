// GMT Costing's calculation settings, kept in the database as page settings (lib/page-configuration.ts), one row per
// setting under the key gmtCosting.<setting>: "true" / "false" for the flags, the text for the name lists. A key with
// no row takes DEFAULT_SETTINGS. GMT budget and booking read the same keys.
// - The two forward-calculation flags are the caller's (Calculation popover): the row the caller gets is the most
//   specific one (their own in the selected factory, their own, the factory's, then the organization's).
// - The name lists (fabric material groups, knitting / yarn dyeing process names) and the pickers' material groups are
//   the organization's (Configuration popovers, useGmtCostingOrganizationSettings): one row for everyone, read from the
//   organization's own row only; a user's or factory's row of the same key does not count.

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

/** The name lists set by the organization (Configuration), not by each user. */
export const ORGANIZATION_NAME_SETTINGS = ["fabricMaterialGroupNames", "knittingProcessNames", "yarnDyeingProcessNames"] as const
export type OrganizationNameSetting = (typeof ORGANIZATION_NAME_SETTINGS)[number]
const isOrganizationSetting = (setting: keyof GmtCostingSettings) =>
  (ORGANIZATION_NAME_SETTINGS as readonly string[]).includes(setting)

/** The name lists from the organization's rows; a missing or blank one keeps its default. */
function namesFromValues(organization: Record<string, string | null> | undefined): Pick<GmtCostingSettings, OrganizationNameSetting> {
  const o = organization ?? {}
  return {
    fabricMaterialGroupNames: textOf(o[keyOf("fabricMaterialGroupNames")], DEFAULT_SETTINGS.fabricMaterialGroupNames),
    knittingProcessNames: textOf(o[keyOf("knittingProcessNames")], DEFAULT_SETTINGS.knittingProcessNames),
    yarnDyeingProcessNames: textOf(o[keyOf("yarnDyeingProcessNames")], DEFAULT_SETTINGS.yarnDyeingProcessNames),
  }
}

/**
 * The settings from the stored values: the flags from the caller's rows (`values`), the name lists from the
 * organization's (`organization`); a missing or unreadable value keeps its default.
 */
export function settingsFromValues(
  values: Record<string, string | null> | undefined,
  organization?: Record<string, string | null>,
): GmtCostingSettings {
  const v = values ?? {}
  return {
    isFabricForwardCalculation: flagOf(v[keyOf("isFabricForwardCalculation")], DEFAULT_SETTINGS.isFabricForwardCalculation),
    isGmtForwardCalculation: flagOf(v[keyOf("isGmtForwardCalculation")], DEFAULT_SETTINGS.isGmtForwardCalculation),
    ...namesFromValues(organization),
  }
}

/** The values of the caller's own settings (the flags) that differ between `from` and `to`, ready to save. */
function changedValues(from: GmtCostingSettings, to: GmtCostingSettings) {
  const values: Record<string, string> = {}
  for (const setting of Object.keys(to) as (keyof GmtCostingSettings)[]) {
    if (!isOrganizationSetting(setting) && from[setting] !== to[setting]) values[keyOf(setting)] = String(to[setting])
  }
  return values
}

/**
 * The settings of the GMT costing screens, fetched on page load (React Query, shared by every dialog that reads
 * them). `ready` is false until both answers (the caller's rows and the organization's) are in, or have failed (then
 * the defaults hold). `save` stores the changed flags as the caller's own and rejects with the server's message when a
 * write fails; the name lists are saved through useGmtCostingOrganizationSettings.
 */
export function useGmtCostingSettings(ctx: ApiContext) {
  const query = usePageConfiguration(ctx, GMT_COSTING_SETTINGS_PREFIX)
  const organizationQuery = usePageConfiguration(ctx, GMT_COSTING_SETTINGS_PREFIX, { scope: "organization" })
  const mutation = useSavePageConfiguration(ctx, GMT_COSTING_SETTINGS_PREFIX)
  const settings = useMemo(() => settingsFromValues(query.data, organizationQuery.data), [organizationQuery.data, query.data])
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
    ready: !query.isLoading && !organizationQuery.isLoading,
    error: query.error ?? organizationQuery.error,
    saving: mutation.isPending,
    save,
  }
}

// ---------- the organization's settings: one value for every member ----------

/** Fabric costing's Yarn picker lists only the materials of these groups (its Configuration popover). */
export const FABRIC_COST_MATERIAL_GROUP_NAMES_KEY = `${GMT_COSTING_SETTINGS_PREFIX}fabricCostMaterialGroupNames`
/** The Details grid's Fabric / Item picker lists only the materials of these groups (the editor's Configuration popover). */
export const DETAILS_MATERIAL_GROUP_NAMES_KEY = `${GMT_COSTING_SETTINGS_PREFIX}detailsMaterialGroupNames`
/** Until the organization saves its own list, the Fabric / Item picker offers these groups. */
export const DEFAULT_DETAILS_MATERIAL_GROUP_NAMES = "Fabric, Accessories"

/**
 * The GMT costing settings the whole organization shares, read from the organization's own rows only (a user's or a
 * factory's row of the same key does not count), all under the gmtCosting. prefix in one read. Only an organization
 * admin (or a global admin) changes them: `canEdit` says so (the API answers 403 to anyone else).
 *
 * Both lists are comma-separated group names, any part of the name, any case; empty = every material. The API filters
 * the picker by them, page by page (MaterialParams.materialGroupNames):
 * - `fabricCostMaterialGroupNames`: Fabric costing's Yarn picker;
 * - `detailsMaterialGroupNames`: the Details grid's Fabric / Item picker; "Fabric, Accessories" until a row is saved.
 */
export function useGmtCostingOrganizationSettings(ctx: ApiContext) {
  const options = { scope: "organization" } as const
  const query = usePageConfiguration(ctx, GMT_COSTING_SETTINGS_PREFIX, options)
  const mutation = useSavePageConfiguration(ctx, GMT_COSTING_SETTINGS_PREFIX, options)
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
  // no row yet: the default groups; a row saved empty: every material
  const detailsMaterialGroupNames = (query.data?.[DETAILS_MATERIAL_GROUP_NAMES_KEY] ?? DEFAULT_DETAILS_MATERIAL_GROUP_NAMES).trim()
  const { mutateAsync } = mutation

  /** Writes one setting, only when it changed. */
  const saveText = useCallback(
    async (key: string, current: string, value: string) => {
      if (value.trim() !== current) await mutateAsync({ values: { [key]: value.trim() } })
    },
    [mutateAsync],
  )
  const saveFabricCostMaterialGroupNames = useCallback(
    (value: string) => saveText(FABRIC_COST_MATERIAL_GROUP_NAMES_KEY, fabricCostMaterialGroupNames, value),
    [fabricCostMaterialGroupNames, saveText],
  )
  const saveDetailsMaterialGroupNames = useCallback(
    (value: string) => saveText(DETAILS_MATERIAL_GROUP_NAMES_KEY, detailsMaterialGroupNames, value),
    [detailsMaterialGroupNames, saveText],
  )

  // the calculation's name lists (fabric groups, knitting / yarn dyeing processes): a blank one keeps its default
  const names = useMemo(() => namesFromValues(query.data), [query.data])
  const saveName = useCallback(
    (setting: OrganizationNameSetting, value: string) => saveText(keyOf(setting), names[setting], value),
    [names, saveText],
  )

  return {
    fabricCostMaterialGroupNames,
    detailsMaterialGroupNames,
    names,
    ready: !query.isLoading,
    canEdit: admin.data === true,
    saving: mutation.isPending,
    saveFabricCostMaterialGroupNames,
    saveDetailsMaterialGroupNames,
    saveName,
  }
}
