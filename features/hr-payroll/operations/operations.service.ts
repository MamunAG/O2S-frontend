import { hrDownload, hrRequest, type HrRequestContext } from "../shared/hr-api"
import type { ReportResult, StatutoryRuleRecord } from "./operations.types"

export function listStatutoryRules(context: HrRequestContext) {
  return hrRequest<StatutoryRuleRecord[]>(context, "/api/v1/hr/statutory-rules")
}

export function createStatutoryRule(context: HrRequestContext, payload: Record<string, unknown>) {
  return hrRequest<StatutoryRuleRecord>(context, "/api/v1/hr/statutory-rules", { method: "POST", body: JSON.stringify(payload) })
}

export function seedBangladeshRules(context: HrRequestContext) {
  return hrRequest<StatutoryRuleRecord>(context, "/api/v1/hr/statutory-rules/bangladesh/default", { method: "POST" })
}

export function approveStatutoryRule(context: HrRequestContext, id: string) {
  return hrRequest<StatutoryRuleRecord>(context, `/api/v1/hr/statutory-rules/${id}/approve`, { method: "POST" })
}

export function getReport(context: HrRequestContext, type: string, query: Record<string, string | number | boolean | undefined>) {
  return hrRequest<ReportResult>(context, `/api/v1/hr/reports/${type}`, { query: { ...query, format: "json" } })
}

export function downloadReport(context: HrRequestContext, type: string, query: Record<string, string | number | boolean | undefined>) {
  return hrDownload(context, `/api/v1/hr/reports/${type}`, query)
}

export function downloadPayslips(context: HrRequestContext, runId: string, language: string, format: "pdf" | "xlsx" | string = "pdf") {
  return hrDownload(context, `/api/v1/hr/payslips/run/${runId}`, { language, format })
}
