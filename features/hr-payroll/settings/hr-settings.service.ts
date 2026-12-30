import { hrRequest, type HrRequestContext } from "../shared/hr-api"
import type { HrSettingsRecord } from "./hr-settings.types"

const PATH = "/api/v1/hr/settings/current"

/** A company's HR settings; one that has not saved them gets the usual values with an empty `id`. */
export const fetchHrSettings = (context: HrRequestContext, companyId = "") => hrRequest<HrSettingsRecord>(context, PATH, { query: { companyId } })

export const saveHrSettings = (context: HrRequestContext, payload: Record<string, unknown>) =>
  hrRequest<HrSettingsRecord>(context, PATH, { method: "PUT", body: JSON.stringify(payload) })
