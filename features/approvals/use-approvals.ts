"use client"

// The Approvals page's shared state: the API context of the selected organization (followed across tabs), the
// document types (React Query, read once per organization) and the query key every decision invalidates.

import { useMemo, useSyncExternalStore } from "react"
import { useQuery } from "@tanstack/react-query"

import { endSession } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { fetchApprovalDocumentTypes, type ApiContext } from "./approvals.api"

/** Every approval query starts with this key: a submit or a decision invalidates them all. */
export const APPROVALS_QUERY_KEY = "document-approvals"

function subscribeOrganization(onChange: () => void) {
  window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

/** The API context of the selected organization ("" while the server renders or none is chosen). */
export function useApprovalsContext(apiUrl: string) {
  const knownOrganizationId = useSyncExternalStore(subscribeOrganization, readSelectedOrganizationId, () => null)
  const organizationId = knownOrganizationId ?? ""
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId }), [apiUrl, organizationId])
  return { ctx, organizationId, knownOrganizationId }
}

/** The kinds of document that go through approval. */
export function useApprovalDocumentTypes(ctx: ApiContext) {
  return useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "document-types", ctx.organizationId],
    queryFn: () => fetchApprovalDocumentTypes(ctx),
    enabled: Boolean(ctx.organizationId),
    staleTime: 5 * 60_000,
  })
}

/** The call failed because the session ended. */
export function isAuthFailure(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : ""
  return message.includes("session expired") || message.includes("unauthorized")
}

/** A failed call because the session ended: sign in again (true = handled). */
export function endSessionOnAuthFailure(error: unknown) {
  if (!isAuthFailure(error)) return false
  endSession()
  return true
}

export function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}
