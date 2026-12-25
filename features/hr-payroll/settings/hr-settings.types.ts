export type HrSettingsRecord = {
  id?: string | null
  /** The company whose own settings they are; null = the shared ones (also the answer to a company without its own). */
  companyId?: string | null
  timezone: string
  currency: string
  leaveApprovalLevels: number
  attendanceRoundingMinutes: number
  overtimeCapMinutes?: number | null
  /** Settings with no field here: sent back as they were read. */
  settings?: Record<string, unknown> | null
  rowVersion?: string | null
  updatedByName?: string | null
  updatedDate?: string | null
  createdByName?: string | null
  createdDate?: string | null
}

export type HrSettingsFormValues = {
  timezone: string
  currency: string
  leaveApprovalLevels: string
  attendanceRoundingMinutes: string
  overtimeCapMinutes: string
}

export function settingsValuesOf(record: HrSettingsRecord): HrSettingsFormValues {
  return {
    timezone: record.timezone,
    currency: record.currency,
    leaveApprovalLevels: String(record.leaveApprovalLevels),
    attendanceRoundingMinutes: String(record.attendanceRoundingMinutes),
    overtimeCapMinutes: record.overtimeCapMinutes == null ? "" : String(record.overtimeCapMinutes),
  }
}

/** The request body, or what is wrong (the API's HrSettingsValidator has the same rules). */
export function settingsPayload(record: HrSettingsRecord, values: HrSettingsFormValues, companyId: string): Record<string, unknown> | string {
  const currency = values.currency.trim().toUpperCase()
  const rounding = Number(values.attendanceRoundingMinutes)
  const cap = values.overtimeCapMinutes.trim() ? Number(values.overtimeCapMinutes) : null
  if (!values.timezone) return "Pick the timezone."
  if (!/^[A-Z]{3}$/.test(currency)) return "Currency must be a 3-letter code, for example BDT."
  if (!Number.isInteger(rounding) || rounding < 1 || rounding > 60) return "Attendance rounding must be 1 to 60 minutes."
  if (cap !== null && (!Number.isInteger(cap) || cap < 0)) return "Overtime cap must be whole minutes, 0 or more."
  return {
    companyId: companyId || null,
    timezone: values.timezone,
    currency,
    leaveApprovalLevels: Number(values.leaveApprovalLevels),
    attendanceRoundingMinutes: rounding,
    overtimeCapMinutes: cap,
    settings: record.settings ?? {},
    rowVersion: record.rowVersion ?? null,
  }
}
