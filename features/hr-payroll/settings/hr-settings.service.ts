import { hrRequest, type HrRequestContext } from "../shared/hr-api"
import type { HrSettingsRecord } from "./hr-settings.types"

const PATH = "/api/v1/hr/settings/current"

/** The organization's HR settings; the API answers its defaults until they are saved the first time. */
export const fetchHrSettings = (context: HrRequestContext) => hrRequest<HrSettingsRecord>(context, PATH)

export const saveHrSettings = (context: HrRequestContext, payload: Record<string, unknown>) =>
  hrRequest<HrSettingsRecord>(context, PATH, { method: "PUT", body: JSON.stringify(payload) })
