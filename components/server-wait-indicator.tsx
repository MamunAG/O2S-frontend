"use client"

import { useEffect, useState } from "react"
import { CheckCircle2, Loader2, RotateCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { getServerActivity, subscribeServerActivity, type PendingRequest } from "@/lib/server-activity"
import { cn } from "@/lib/utils"

/** A thin bar at the top once any request takes longer than this. */
const BAR_AFTER_MS = 400
/** The card for a request that probably wakes the server (nothing answered for a long while). */
const COLD_CARD_AFTER_MS = 1_000
/** The card for a slow workspace request (session, organizations, factories, menus) on a running server. */
const STARTUP_CARD_AFTER_MS = 2_500
/** The "this is taking long" hint and a Reload button. */
const STUCK_AFTER_MS = 60_000
/** How long "Your workspace is ready" stays after the wait ends. */
const READY_FOR_MS = 1_400
/** Nothing pending for this long = the wait is over (the workspace steps follow one another with short gaps). */
const SETTLE_MS = 700

type Shown = { title: string; step: string; cold: boolean; startedAt: number }

type View = { showBar: boolean; card: Shown | null; ready: boolean; elapsedSeconds: number; stuck: boolean }

const IDLE: View = { showBar: false, card: null, ready: false, elapsedSeconds: 0, stuck: false }

function describe(waiting: PendingRequest[], since?: number): Shown {
  const cold = waiting.some((item) => item.coldLikely)
  const startup = waiting.filter((item) => item.isStartup)
  // The latest workspace step is what the user is waiting for now; the first request started the clock.
  const current = startup.at(-1) ?? waiting.at(-1)!
  return {
    title: startup.length > 0 ? "Preparing your workspace" : "Connecting to the server",
    step: current.label,
    cold,
    // The clock counts from the first step the card showed, not from each new request.
    startedAt: Math.min(since ?? Infinity, ...waiting.map((item) => item.startedAt)),
  }
}

/**
 * Tells the user the app is getting ready instead of leaving an empty top bar and menu: a thin progress bar while
 * any API request is slow, and a "Preparing your workspace" card (with the current step and, after a quiet spell,
 * why it takes long: the server is starting) while the session, organizations, factories or menus load.
 * Mounted once, in the root layout. Fed by lib/o2s/adapter.ts through lib/server-activity.ts.
 */
export function ServerWaitIndicator() {
  const [view, setView] = useState<View>(IDLE)

  // Driven by the activity store (a request starts or ends) and, while anything is pending or "ready" is on
  // screen, a half-second clock.
  useEffect(() => {
    let timer: number | null = null
    let lastCard: Shown | null = null
    let readyCard: Shown | null = null
    let readyUntil = 0
    let settleAt = 0

    function tick() {
      const now = Date.now()
      const pending = getServerActivity().pending
      const oldest = pending.length > 0 ? Math.min(...pending.map((item) => item.startedAt)) : now
      const waiting = pending.filter((item) => {
        // Once the card is up, the next workspace steps (factories after organizations, ...) keep it up at once.
        if (lastCard && item.isStartup) return true
        const after = item.coldLikely ? COLD_CARD_AFTER_MS : item.isStartup ? STARTUP_CARD_AFTER_MS : Infinity
        return now - item.startedAt >= after
      })
      let shown = waiting.length > 0 ? describe(waiting, lastCard?.startedAt) : null

      if (shown) {
        lastCard = shown
        readyCard = null
        settleAt = 0
      } else if (pending.length === 0 && lastCard) {
        // Nothing pending: wait a moment for the next step (one request often follows another) before "ready".
        settleAt ||= now + SETTLE_MS
        if (now < settleAt) {
          shown = lastCard
        } else {
          readyCard = lastCard
          readyUntil = now + READY_FOR_MS
          lastCard = null
          settleAt = 0
        }
      }
      const ready = !shown && readyUntil > now ? readyCard : null

      setView({
        showBar: pending.length > 0 && now - oldest >= BAR_AFTER_MS,
        card: shown ?? ready,
        ready: Boolean(ready),
        elapsedSeconds: shown ? Math.floor((now - shown.startedAt) / 1000) : 0,
        stuck: Boolean(shown) && now - shown!.startedAt >= STUCK_AFTER_MS,
      })

      if (pending.length === 0 && !shown && !ready && timer !== null) {
        window.clearInterval(timer)
        timer = null
      }
    }

    function onActivity() {
      tick()
      if (timer === null) timer = window.setInterval(tick, 500)
    }

    const unsubscribe = subscribeServerActivity(onActivity)
    // Requests sent before this mounted (the first effects of the page).
    if (getServerActivity().pending.length > 0) timer = window.setInterval(tick, 250)

    return () => {
      unsubscribe()
      if (timer !== null) window.clearInterval(timer)
    }
  }, [])

  const { showBar, card, ready: showReady, elapsedSeconds, stuck } = view

  return (
    <>
      <div
        aria-hidden
        className={cn(
          "pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden transition-opacity duration-300",
          showBar ? "opacity-100" : "opacity-0",
        )}
      >
        <div className="o2s-indeterminate h-full w-1/3 rounded-full bg-sky-500 dark:bg-sky-400" />
      </div>

      <div
        role="status"
        aria-live="polite"
        className={cn(
          "fixed bottom-4 left-1/2 z-[60] w-[22rem] max-w-[calc(100vw-2rem)] -translate-x-1/2 transition-all duration-300",
          card ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0",
        )}
      >
        {card ? (
          <div className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-[0_20px_60px_rgba(15,23,42,0.18)] backdrop-blur dark:border-white/10 dark:bg-slate-950/95 dark:shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
            <div className={cn("flex gap-3", showReady ? "items-center" : "items-start")}>
              <div
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-xl text-white",
                  showReady ? "bg-emerald-500" : "bg-sky-500",
                )}
              >
                {showReady ? <CheckCircle2 className="size-4" /> : <Loader2 className="size-4 animate-spin" />}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-950 dark:text-white">
                    {showReady ? (card.title === "Preparing your workspace" ? "Your workspace is ready" : "Connected") : card.title}
                  </p>
                  {!showReady && elapsedSeconds >= 3 ? (
                    <span className="shrink-0 text-[11px] tabular-nums text-slate-400 dark:text-slate-500">{elapsedSeconds}s</span>
                  ) : null}
                </div>

                {!showReady ? (
                  <>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{card.step}…</p>

                    {stuck ? (
                      <p className="mt-2 text-xs leading-5 text-amber-700 dark:text-amber-300">
                        This is taking longer than usual. Check your internet connection, or reload to try again.
                      </p>
                    ) : card.cold && elapsedSeconds >= 3 ? (
                      <>
                        <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                          The server was resting after a quiet period and is starting up. The first load can take up to a
                          minute — no need to reload.
                        </p>
                        <p lang="bn" className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                          সার্ভার চালু হচ্ছে, অনুগ্রহ করে একটু অপেক্ষা করুন।
                        </p>
                      </>
                    ) : elapsedSeconds >= 8 ? (
                      <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                        Almost there — this is taking a little longer than usual.
                      </p>
                    ) : null}

                    {stuck ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mt-3 h-8 rounded-lg"
                        onClick={() => window.location.reload()}
                      >
                        <RotateCw className="size-3.5" />
                        Reload
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </>
  )
}
