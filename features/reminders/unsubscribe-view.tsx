"use client"

// The unsubscribe link of every reminder / follow email and notification: says what the link is for, then stops the
// emails or the whole reminder / follow. Anonymous (the signed token names the row), so it works from any mail app.

import Link from "@/components/app-link"
import { useMutation, useQuery } from "@tanstack/react-query"
import { BellOff, CheckCircle2, Loader2, MailX } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import { callUnsubscribe } from "./reminders.api"
import type { UnsubscribeInfo } from "./reminders.types"
import { channelText } from "./reminders.utils"
import { errorMessage } from "./use-reminders"

function describe(info: UnsubscribeInfo) {
  const record = [info.entityTypeTitle, info.entityLabel].filter(Boolean).join(" ")
  if (info.kind === "watch") return { what: "Your follow of", name: record || info.title }
  return { what: "Your reminder", name: info.title }
}

export function UnsubscribeView({ apiUrl, token }: { apiUrl: string; token: string }) {
  const info = useQuery({
    queryKey: ["unsubscribe", token],
    queryFn: () => callUnsubscribe(apiUrl, token),
    enabled: Boolean(token),
    retry: false,
    staleTime: Infinity,
  })
  const stop = useMutation({ mutationFn: (scope: "email" | "all") => callUnsubscribe(apiUrl, token, scope) })

  const current = stop.data ?? info.data
  const done = stop.data != null

  return (
    <Card className="mx-auto w-full max-w-lg gap-0 border-slate-200/70 bg-white/90 py-0 shadow-sm dark:border-white/10 dark:bg-slate-950/75">
      <CardContent className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
            {done ? <CheckCircle2 className="size-5" /> : <BellOff className="size-5" />}
          </span>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-slate-950 dark:text-white">{done ? "Done" : "Unsubscribe"}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">Reminders and follows</p>
          </div>
        </div>

        {!token ? (
          <p className="text-sm text-red-700 dark:text-red-300">This unsubscribe link is not valid (no token).</p>
        ) : info.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : info.error ? (
          <p className="text-sm text-red-700 dark:text-red-300">{errorMessage(info.error, "This unsubscribe link could not be read.")}</p>
        ) : current ? (
          <>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm dark:border-white/10 dark:bg-white/5">
              <p className="text-slate-600 dark:text-slate-300">{describe(current).what}</p>
              <p className="font-semibold break-words text-slate-950 dark:text-white">{describe(current).name}</p>
              {current.organizationName ? (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">in {current.organizationName}</p>
              ) : null}
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                {current.active ? `You are told by: ${channelText(current)}.` : "It sends you nothing any more."}
              </p>
            </div>

            {current.message ? <p className="text-sm text-slate-700 dark:text-slate-200">{current.message}</p> : null}
            {stop.error ? (
              <p className="text-sm text-red-700 dark:text-red-300">{errorMessage(stop.error, "Unable to unsubscribe.")}</p>
            ) : null}

            {current.active ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                {current.notifyEmail ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 flex-1 rounded-xl"
                    disabled={stop.isPending}
                    onClick={() => stop.mutate("email")}
                  >
                    {stop.isPending && stop.variables === "email" ? <Loader2 className="size-4 animate-spin" /> : <MailX className="size-4" />}
                    Stop the emails
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="destructive"
                  className="h-9 flex-1 rounded-xl"
                  disabled={stop.isPending}
                  onClick={() => stop.mutate("all")}
                >
                  {stop.isPending && stop.variables === "all" ? <Loader2 className="size-4 animate-spin" /> : <BellOff className="size-4" />}
                  {current.kind === "watch" ? "Unfollow" : "Cancel the reminder"}
                </Button>
              </div>
            ) : null}

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Signed in? Manage every reminder and follow on{" "}
              <Link href="/reminders" className="font-medium text-blue-700 hover:underline dark:text-blue-300">
                Reminders &amp; follows
              </Link>
              .
            </p>
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
