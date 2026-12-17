"use client"

// The Reminders page's shared state: the API context (the selected organization, followed across tabs), the record
// types the caller may pick (React Query, read once per organization) and the query keys a save invalidates.

import { useMemo, useSyncExternalStore } from "react"
import { useQuery } from "@tanstack/react-query"

import { endSession } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { fetchRecordTypes, type ApiContext } from "./reminders.api"

/** Every query of the page starts with this key: a save invalidates them all (lists, summary, the home card). */
export const REMINDERS_QUERY_KEY = "reminders"

function subscribeOrganization(onChange: () => void) {
  window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

/** The API context of the selected organization ("" while the server renders or none is chosen). */
export function useRemindersContext(apiUrl: string) {
  const knownOrganizationId = useSyncExternalStore(subscribeOrganization, readSelectedOrganizationId, () => null)
  const organizationId = knownOrganizationId ?? ""
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId }), [apiUrl, organizationId])
  return { ctx, organizationId, knownOrganizationId }
}

/** The record types the caller may Read (the record picker's first list). */
export function useRecordTypes(ctx: ApiContext, enabled = true) {
  return useQuery({
    queryKey: [REMINDERS_QUERY_KEY, "record-types", ctx.organizationId],
    queryFn: () => fetchRecordTypes(ctx),
    enabled: enabled && Boolean(ctx.organizationId),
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
