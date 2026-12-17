"use client"

import { useCallback, useEffect, useRef, useState } from "react"

/** One card's answer: its data (the last one stays shown while the next loads), whether it is loading, its error. */
export type SectionLoad<T> = { data: T | null; loading: boolean; error: string }

type Loaded<T> = { key: string; data: T | null; error: string }

function messageOf(caught: unknown, fallback: string) {
  return caught instanceof Error && caught.message.trim() ? caught.message : fallback
}

/**
 * Loads each of `sections` from its own call, side by side: a card shows as soon as its answer arrives, and a slow or
 * failed one holds up no other. R2: no setState for "loading" inside the effect: a card is loading while its last answer
 * is for an older `requestKey`; a newer key cancels the older answers. `enabled` false loads nothing (and reports
 * nothing as loading). `retry(section)` loads one card again.
 */
export function useSectionLoads<S extends string, T>({
  sections,
  load,
  requestKey,
  enabled = true,
  onError,
  fallback,
}: {
  sections: readonly S[]
  load: (section: S) => Promise<T>
  requestKey: string
  enabled?: boolean
  /** True when it handled the message itself (an ended session): the card then shows no error. */
  onError: (message: string) => boolean
  fallback: string
}) {
  const [loaded, setLoaded] = useState<Partial<Record<S, Loaded<T>>>>({})
  const latestKey = useRef(requestKey)

  const settle = useCallback((section: S, key: string, data: T | null, error: string) => {
    setLoaded((current) => ({
      ...current,
      [section]: { key, data: data ?? current[section]?.data ?? null, error },
    }))
  }, [])

  useEffect(() => {
    latestKey.current = requestKey
    if (!enabled) return
    let cancelled = false
    sections.forEach((section) => {
      load(section)
        .then((data) => {
          if (!cancelled) settle(section, requestKey, data, "")
        })
        .catch((caught: unknown) => {
          if (cancelled) return
          const message = messageOf(caught, fallback)
          settle(section, requestKey, null, onError(message) ? "" : message)
        })
    })
    return () => {
      cancelled = true
    }
  }, [enabled, fallback, load, onError, requestKey, sections, settle])

  // An event handler, not an effect: marks the card as loading (a key no answer has), then loads it again.
  const retry = useCallback(
    (section: S) => {
      setLoaded((current) => ({
        ...current,
        [section]: { key: `${requestKey}#retry`, data: current[section]?.data ?? null, error: "" },
      }))
      load(section)
        .then((data) => {
          if (latestKey.current === requestKey) settle(section, requestKey, data, "")
        })
        .catch((caught: unknown) => {
          if (latestKey.current !== requestKey) return
          const message = messageOf(caught, fallback)
          settle(section, requestKey, null, onError(message) ? "" : message)
        })
    },
    [fallback, load, onError, requestKey, settle],
  )

  const state = Object.fromEntries(
    sections.map((section) => {
      const entry = loaded[section]
      const loading = enabled && entry?.key !== requestKey
      return [section, { data: entry?.data ?? null, loading, error: !loading && entry ? entry.error : "" }]
    }),
  ) as Record<S, SectionLoad<T>>

  return { state, retry }
}
