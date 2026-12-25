import { hrRequest, type HrRequestContext } from "../shared/hr-api"
import type { HrSettingsRecord } from "./hr-settings.types"

const PATH = "/api/v1/hr/settings/current"

/**
 * The shared HR settings (the API answers its defaults until they are saved the first time), or a company's own: one that
 * has none gets the shared values with an empty `companyId`.
 */
export const fetchHrSettings = (context: HrRequestContext, companyId = "") => hrRequest<HrSettingsRecord>(context, PATH, { query: { companyId } })

/** The company follows the shared settings again. */
export const deleteCompanyHrSettings = (context: HrRequestContext, companyId: string) =>
  hrRequest(context, PATH, { method: "DELETE", query: { companyId }, allowEmpty: true })

export const saveHrSettings = (context: HrRequestContext, payload: Record<string, unknown>) =>
  hrRequest<HrSettingsRecord>(context, PATH, { method: "PUT", body: JSON.stringify(payload) })
