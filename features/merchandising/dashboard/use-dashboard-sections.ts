"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { errorMessage } from "@/features/merchandising/payments/use-payment-documents"

import {
  fetchDashboardSection,
  SUMMARY_SECTIONS,
  type ApiContext,
  type SummarySection,
} from "./dashboard.api"
import type { DashboardFilterValues, DashboardSummary } from "./dashboard.types"

/** One card's answer: its data (the last one stays shown while the next loads), whether it is loading, its error. */
export type SectionState = {
  data: DashboardSummary | null
  loading: boolean
  error: string
}
export type DashboardSections = Record<SummarySection, SectionState>

type Loaded = { key: string; data: DashboardSummary | null; error: string }

const FALLBACK = "Unable to load this part of the dashboard."

/**
 * Loads every overview card from its own call, side by side: each card shows as soon as its answer arrives, and a slow
 * or failed one holds up no other. R2: no setState for "loading" inside the effect: a card is loading while its last
 * answer is for an older `requestKey`; a newer key cancels the older answers. `retry(section)` loads one card again.
 */
export function useDashboardSections(
  ctx: ApiContext,
  filters: Partial<DashboardFilterValues>,
  requestKey: string,
  onError: (message: string) => boolean
) {
  const [loaded, setLoaded] = useState<Partial<Record<SummarySection, Loaded>>>(
    {}
  )
  // The key the effect last loaded for: a retry that ends after the filters changed is dropped.
  const latestKey = useRef(requestKey)

  const settle = useCallback(
    (
      section: SummarySection,
      key: string,
      data: DashboardSummary | null,
      error: string
    ) => {
      setLoaded((current) => ({
        ...current,
        [section]: { key, data: data ?? current[section]?.data ?? null, error },
      }))
    },
    []
  )

  useEffect(() => {
    latestKey.current = requestKey
    let cancelled = false
    SUMMARY_SECTIONS.forEach((section) => {
      fetchDashboardSection(ctx, section, filters)
        .then((data) => {
          if (!cancelled) settle(section, requestKey, data, "")
        })
        .catch((caught: unknown) => {
          if (cancelled) return
          const message = errorMessage(caught, FALLBACK)
          if (onError(message)) return
          settle(section, requestKey, null, message)
        })
    })
    return () => {
      cancelled = true
    }
  }, [ctx, filters, onError, requestKey, settle])

  // An event handler, not an effect: marks the card as loading (a key no answer has), then loads it again.
  const retry = useCallback(
    (section: SummarySection) => {
      const retryKey = `${requestKey}#retry`
      setLoaded((current) => ({
        ...current,
        [section]: {
          key: retryKey,
          data: current[section]?.data ?? null,
          error: "",
        },
      }))
      fetchDashboardSection(ctx, section, filters)
        .then((data) => {
          if (latestKey.current === requestKey)
            settle(section, requestKey, data, "")
        })
        .catch((caught: unknown) => {
          if (latestKey.current !== requestKey) return
          const message = errorMessage(caught, FALLBACK)
          if (!onError(message)) settle(section, requestKey, null, message)
        })
    },
    [ctx, filters, onError, requestKey, settle]
  )

  const sections = Object.fromEntries(
    SUMMARY_SECTIONS.map((section) => {
      const entry = loaded[section]
      const loading = entry?.key !== requestKey
      return [
        section,
        {
          data: entry?.data ?? null,
          loading,
          error: !loading && entry ? entry.error : "",
        },
      ]
    })
  ) as DashboardSections

  return { sections, retry }
}
