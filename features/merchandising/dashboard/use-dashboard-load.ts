"use client"

import { useEffect, useState } from "react"

import { errorMessage } from "@/features/merchandising/payments/use-payment-documents"

/**
 * Loads one dashboard answer per `requestKey` (R2: no setState for "loading" inside the effect): `loading` / `error`
 * come from which key last finished, a newer key cancels the older request's result, and the last answer stays shown
 * while the next one loads. `load` must be memoized on what the key holds. `onError` answers true when it handled the
 * failure (an expired session); otherwise the message is the `error`.
 */
export function useDashboardLoad<T>(
  enabled: boolean,
  requestKey: string,
  load: () => Promise<T>,
  fallback: string,
  onError: (message: string) => boolean,
) {
  const [loaded, setLoaded] = useState<{ key: string; data: T | null; error: string } | null>(null)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    load()
      .then((data) => {
        if (!cancelled) setLoaded({ key: requestKey, data, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, fallback)
        if (onError(message)) return
        setLoaded((current) => ({ key: requestKey, data: current?.data ?? null, error: message }))
      })
    return () => {
      cancelled = true
    }
  }, [enabled, fallback, load, onError, requestKey])

  const loading = loaded?.key !== requestKey
  return { data: loaded?.data ?? null, loading, error: !loading && loaded ? loaded.error : "", loadedOnce: loaded !== null }
}
