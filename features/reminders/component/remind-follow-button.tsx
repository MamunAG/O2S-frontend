"use client"

// The top bar's "Remind / follow" menu, on every page: set a reminder or follow a record from wherever the user is. On
// a screen whose records can be followed (a job, an L/C, a shipment ...) the dialog starts on that record type, and a
// reminder opens this page again.

import { useState } from "react"
import Link from "@/components/app-link"
import { usePathname } from "@/lib/navigation"
import { BellPlus, BellRing, Eye, Loader2 } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { splitCompanyPath } from "@/lib/company-path"
import { cn } from "@/lib/utils"

import { REMINDERS_PAGE } from "../reminders.types"
import { recordTypeOfPath } from "../reminders.utils"
import { useRecordTypes, useRemindersContext } from "../use-reminders"
import { useSubscriptionDialogs } from "./subscription-dialogs"

const ITEM_CLASS = "gap-2 text-xs"

export function RemindFollowButton() {
  const pathname = usePathname()
  const { ctx, organizationId } = useRemindersContext(process.env.NEXT_PUBLIC_API_URL ?? "")
  const [open, setOpen] = useState(false)
  // Read once the menu is opened (then kept for 5 minutes): the type of the page the user is on.
  const [wanted, setWanted] = useState(false)
  const types = useRecordTypes(ctx, wanted)
  const { openReminder, openFollow, dialogs } = useSubscriptionDialogs(ctx)

  const pageType = recordTypeOfPath(types.data ?? [], pathname)
  // The page to open from the reminder (O2S keeps up to 500 characters; a long query string is dropped).
  const here = () => {
    const { path } = splitCompanyPath(window.location.pathname)
    const full = `${path}${window.location.search}`
    return full.length <= 500 ? full : path.slice(0, 500)
  }

  if (!organizationId) return null

  return (
    <>
      <DropdownMenu
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (next) setWanted(true)
        }}
      >
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Remind or follow"
            title="Set a reminder or follow a record"
            className={cn(
              "inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-white/20 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-white/20",
              open ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900" : "",
            )}
          >
            <BellPlus className="size-3.5" aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {types.isLoading ? (
              <span className="inline-flex items-center gap-1">
                <Loader2 className="size-3 animate-spin" /> Reading this page...
              </span>
            ) : pageType ? (
              `On this page: ${pageType.title}`
            ) : (
              "Remind / follow"
            )}
          </DropdownMenuLabel>
          <DropdownMenuItem
            className={ITEM_CLASS}
            onSelect={() => openReminder({ entityType: pageType?.code ?? "", link: here() })}
          >
            <BellPlus className="size-3.5" />
            {pageType ? `Remind me about a ${pageType.title.toLowerCase()}` : "Set a reminder"}
          </DropdownMenuItem>
          <DropdownMenuItem className={ITEM_CLASS} onSelect={() => openFollow({ entityType: pageType?.code ?? "" })}>
            <Eye className="size-3.5" />
            {pageType ? `Follow a ${pageType.title.toLowerCase()}` : "Follow a record"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild className={ITEM_CLASS}>
            <Link href={REMINDERS_PAGE}>
              <BellRing className="size-3.5" />
              My reminders &amp; follows
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {dialogs}
    </>
  )
}
