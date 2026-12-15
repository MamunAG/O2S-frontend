"use client"

import { useEffect, useState } from "react"

/**
 * Loads data for a request key (R2): one effect per key, a newer key discards an older request's result, and
 * `loading` / `error` are derived from which key last finished instead of being set inside the effect.
 * `key` null = nothing to load (no organization yet): the result is `empty`, not loading.
 */
export function useHrLoad<T>(
  key: string | null,
  load: () => Promise<T>,
  empty: T,
  onError: (error: unknown) => string,
) {
  const [result, setResult] = useState<{ key: string; data: T; error: string } | null>(null)

  useEffect(() => {
    if (key === null) return
    let cancelled = false
    load()
      .then((data) => {
        if (!cancelled) setResult({ key, data, error: "" })
      })
      .catch((caught: unknown) => {
        if (!cancelled) setResult((current) => ({ key, data: current?.data ?? empty, error: onError(caught) }))
      })
    return () => {
      cancelled = true
    }
    // `load`, `empty` and `onError` are read for the key they were given with: the key alone decides a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  if (key === null) return { data: empty, loading: false, error: "" }
  const finished = result?.key === key
  return {
    // the previous key's rows stay on screen while the next page loads (the table shows its skeleton)
    data: result ? result.data : empty,
    loading: !finished,
    error: finished ? result.error : "",
  }
}
