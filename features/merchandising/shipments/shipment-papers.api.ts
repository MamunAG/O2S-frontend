// What the Packing Lists and Commercial Invoices screens share (backlog M-15): the shipment picker of a new paper and the
// download of one paper's PDF / .xlsx. Both go through the O2S adapter (window.fetch), which adds the top bar's factory.

import {
  request,
  type ApiContext,
  type LoadParams,
  type Page,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { requireSelectedOrganizationId } from "@/lib/organization-selection"

type PickerOption = { id: string; name: string; description?: string | null }

/** The selected factory's shipments, not cancelled, without the paper yet ("SHP-12 · Buyer · Planned · 18-Dec-2026"). */
export async function loadShipmentPaperOptions(ctx: ApiContext, root: string, p: LoadParams) {
  const page = await request<Page<PickerOption>>(ctx, `${root}/shipment-options`, {
    query: { shipmentNo: p.query, pageNumber: p.page, pageSize: p.limit },
  })
  return {
    items: (page?.items ?? []).map((row) => ({
      value: String(row.id),
      label: row.description?.trim() ? `${row.name} - ${row.description.trim()}` : String(row.name ?? ""),
    })),
    hasNextPage: Boolean(page?.meta ? page.meta.page < page.meta.totalPages : false),
  }
}

/** One paper's PDF or .xlsx as a Blob; a JSON answer is the API's refusal, thrown with its message. */
export async function downloadPaperFile(ctx: ApiContext, root: string, id: string, kind: "pdf" | "excel", fallback: string) {
  const token = window.localStorage.getItem("access_token")
  if (!token) throw new Error("Your session expired. Please sign in again.")
  const organizationId = requireSelectedOrganizationId(ctx.organizationId)
  const url = new URL(`/api/v1/${encodeURIComponent(organizationId)}${root}/${encodeURIComponent(id)}/${kind}`, ctx.apiUrl)
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
  if (response.status === 401) throw new Error("Your session expired. Please sign in again.")
  const contentType = response.headers.get("Content-Type") ?? ""
  if (!response.ok || contentType.includes("json")) {
    let message = fallback
    try {
      const payload = (await response.json()) as { message?: string | string[] }
      const text = Array.isArray(payload.message) ? payload.message.join(" ") : payload.message
      if (text?.trim()) message = text
    } catch {
      // not JSON: keep the sentence above
    }
    throw new Error(message)
  }
  return response.blob()
}

/** A file name part from a document number ("PKL-12" stays, anything else becomes "-"). */
export function fileSafe(value?: string | null) {
  return (value || "draft").replace(/[^A-Za-z0-9-]+/g, "-")
}
