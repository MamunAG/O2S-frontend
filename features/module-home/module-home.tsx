"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "@/components/app-link"
import { AlertTriangle, ArrowRight, BadgeCheck, CalendarDays, Landmark, LayoutGrid, Lock, Shirt, type LucideIcon } from "lucide-react"
import { toast } from "sonner"

import { ModuleHero, useHeroUserName, type ModuleHeroHeadline, type ModuleHeroQuickAction } from "@/components/module-hero"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import type { Query } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import { endSession } from "@/lib/auth-session"
import type { ModuleGroup, ModuleNavigationItem, ModuleNavItem } from "@/lib/module-navigation"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"
import { cn } from "@/lib/utils"

import { countRecords, loadVisibleGroups, visibleHrefs, type ApiContext } from "./module-home.api"
import { COMMERCIAL_ACTIONS, COMMERCIAL_TILES, QUALITY_ACTIONS, QUALITY_TILES } from "./module-home.tiles"

// The tile sets by name: a server page passes the name, since icons and filter functions cannot cross to the client.
const TILE_SETS = { commercial: COMMERCIAL_TILES, quality: QUALITY_TILES } satisfies Record<string, HomeTile[]>
const ACTION_SETS = { commercial: COMMERCIAL_ACTIONS, quality: QUALITY_ACTIONS } satisfies Record<keyof typeof TILE_SETS, ModuleHeroQuickAction[]>
const NO_TILES: HomeTile[] = []
const NO_ACTIONS: ModuleHeroQuickAction[] = []

const MODULE_ICONS: Partial<Record<ModuleNavigationItem["key"], LucideIcon>> = {
  merchandising: Shirt,
  commercial: Landmark,
  quality: BadgeCheck,
}

/** One number on a tile: an O2S list route and its filters (a function for filters worked out at load time). */
export type HomeTileCount = {
  label: string
  path: string
  query?: Query | (() => Query)
}

export type HomeTile = {
  key: string
  label: string
  /** The page the tile opens; the tile shows only when the user sees that page in the sidebar. */
  href: string
  icon: LucideIcon
  /** amber: waiting for someone; rose: gone wrong; emerald: done; sky: everything else. */
  tone?: "sky" | "amber" | "rose" | "emerald"
  /** One of the hero's headline figures instead of a tile under it. */
  headline?: boolean
  main: HomeTileCount
  secondary?: HomeTileCount
}

type TileResult = { tile: HomeTile; main: number | null; secondary: number | null; error: string }

type HomeData = { groups: ModuleGroup[]; tiles: TileResult[] }

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 py-0 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

const TONES: Record<NonNullable<HomeTile["tone"]>, { icon: string; number: string }> = {
  sky: {
    icon: "from-sky-50 to-cyan-50 text-sky-700 ring-sky-100 dark:from-sky-400/15 dark:to-cyan-400/5 dark:text-sky-300 dark:ring-sky-400/20",
    number: "text-slate-950 dark:text-white",
  },
  amber: {
    icon: "from-amber-50 to-orange-50 text-amber-700 ring-amber-100 dark:from-amber-400/15 dark:to-orange-400/5 dark:text-amber-300 dark:ring-amber-400/20",
    number: "text-amber-700 dark:text-amber-300",
  },
  rose: {
    icon: "from-rose-50 to-pink-50 text-rose-700 ring-rose-100 dark:from-rose-400/15 dark:to-pink-400/5 dark:text-rose-300 dark:ring-rose-400/20",
    number: "text-rose-700 dark:text-rose-300",
  },
  emerald: {
    icon: "from-emerald-50 to-teal-50 text-emerald-700 ring-emerald-100 dark:from-emerald-400/15 dark:to-teal-400/5 dark:text-emerald-300 dark:ring-emerald-400/20",
    number: "text-emerald-700 dark:text-emerald-300",
  },
}

const NUMBER_FORMAT = new Intl.NumberFormat(undefined)

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

/** The pages of a group: an item with children (a heading such as "Core") stands for its children. */
function leaves(items: ModuleNavItem[]): ModuleNavItem[] {
  return items.flatMap((item) => (item.children?.length ? leaves(item.children) : item.href ? [item] : []))
}

function queryOf(count: HomeTileCount) {
  return typeof count.query === "function" ? count.query() : (count.query ?? {})
}

async function loadHome(moduleKey: ModuleNavigationItem["key"], ctx: ApiContext, tiles: HomeTile[]): Promise<HomeData> {
  const groups = await loadVisibleGroups(moduleKey, ctx)
  const hrefs = visibleHrefs(groups)
  const shown = tiles.filter((tile) => hrefs.has(tile.href))

  const results = await Promise.all(
    shown.map(async (tile): Promise<TileResult> => {
      const [main, secondary] = await Promise.allSettled([
        countRecords(ctx, tile.main.path, queryOf(tile.main)),
        tile.secondary ? countRecords(ctx, tile.secondary.path, queryOf(tile.secondary)) : Promise.resolve(null),
      ])
      if (main.status === "rejected") {
        return { tile, main: null, secondary: null, error: errorMessage(main.reason, "Unable to load this count.") }
      }
      return { tile, main: main.value, secondary: secondary.status === "fulfilled" ? secondary.value : null, error: "" }
    }),
  )

  const authFailure = results.find((result) => isAuthFailure(result.error))
  if (authFailure) throw new Error(authFailure.error)

  return { groups, tiles: results }
}

function TileCard({ result }: { result: TileResult }) {
  const { tile, main, secondary, error } = result
  const Icon = tile.icon
  const tone = TONES[tile.tone ?? "sky"]

  return (
    <Link
      href={tile.href}
      className="group flex min-w-0 flex-col gap-2.5 rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-[0_8px_30px_rgba(15,23,42,0.05)] transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-[0_16px_40px_rgba(14,116,144,0.12)] focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:outline-none dark:border-white/10 dark:bg-slate-950/70 dark:hover:border-sky-400/30"
    >
      <div className="flex items-center gap-2.5">
        <div className={cn("flex size-8 shrink-0 items-center justify-center rounded-xl bg-linear-to-br ring-1 ring-inset", tone.icon)}>
          <Icon className="size-4" />
        </div>
        <p className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700 dark:text-slate-200">{tile.label}</p>
        <ArrowRight className="size-3.5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-sky-600 dark:text-slate-600 dark:group-hover:text-sky-300" />
      </div>

      {error ? (
        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <Lock className="size-3.5" />
          <span className="truncate" title={error}>
            Not available
          </span>
        </div>
      ) : (
        <>
          <div className="flex items-baseline gap-1.5">
            <span className={cn("text-2xl leading-none font-semibold tracking-tight tabular-nums", main ? tone.number : "text-slate-950 dark:text-white")}>
              {NUMBER_FORMAT.format(main ?? 0)}
            </span>
            <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">{tile.main.label}</span>
          </div>
          <p className="min-h-4 truncate text-[11px] text-slate-500 dark:text-slate-400">
            {tile.secondary && secondary !== null ? `${NUMBER_FORMAT.format(secondary)} ${tile.secondary.label}` : ""}
          </p>
        </>
      )}
    </Link>
  )
}

function GroupCard({ group }: { group: ModuleGroup }) {
  const pages = leaves(group.items)
  if (!pages.length) return null

  return (
    <Card className={CARD_CLASS}>
      <CardContent className="p-0">
        <div className="flex items-center gap-2 border-b border-slate-200/70 px-4 py-2.5 dark:border-white/10">
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{group.label}</p>
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-white/5 dark:text-slate-300">
            {pages.length} {pages.length === 1 ? "page" : "pages"}
          </span>
        </div>
        <ul className="divide-y divide-slate-200/70 dark:divide-white/10">
          {pages.map((page) => (
            // Label too: a submenu may link a page its group lists as well.
            <li key={`${page.label}|${page.href}`}>
              <Link
                href={page.href}
                className="group flex min-w-0 items-center gap-2 px-4 py-2 text-xs text-slate-700 transition hover:bg-slate-50 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-white"
              >
                <span className="min-w-0 flex-1 truncate">{page.label}</span>
                <ArrowRight className="size-3.5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-sky-600 dark:text-slate-600 dark:group-hover:text-sky-300" />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function HomeSkeleton({ tiles }: { tiles: number }) {
  return (
    <>
      {tiles ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: Math.min(tiles, 8) }, (_, index) => (
            <Skeleton key={index} className="h-[104px] rounded-2xl" />
          ))}
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-48 rounded-xl" />
        ))}
      </div>
    </>
  )
}

/** A headline tile as the hero's figure: null while loading, "-" when its count failed. */
function headlineOf(tile: HomeTile, result: TileResult | undefined, loading: boolean): ModuleHeroHeadline {
  const failed = !loading && (!result || Boolean(result.error))
  const main = result?.main ?? null
  const secondary = result?.secondary ?? null
  return {
    key: tile.key,
    label: tile.label,
    value: loading ? null : failed ? "-" : (main ?? 0),
    detail: failed
      ? "Not available"
      : `${tile.main.label}${tile.secondary && secondary !== null ? ` · ${NUMBER_FORMAT.format(secondary)} ${tile.secondary.label}` : ""}`,
    href: tile.href,
    tone: main ? (tile.tone === "amber" ? "amber" : tile.tone === "rose" ? "red" : undefined) : undefined,
  }
}

function todayLabel() {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date())
}

function SectionTitle({ title }: { title: string }) {
  return <h2 className="px-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
}

/**
 * A module's home page: the shared module hero (greeting, headline counts, quick actions), tiles with the other counts
 * (each only when the user sees its page) and a card per sidebar group with the pages the user may open. Used by Commercial and Quality, and by Merchandising for a user
 * without the Merchandising Dashboard.
 */
export function ModuleHome({
  apiUrl,
  moduleKey,
  eyebrow,
  title,
  description,
  tileSet,
}: {
  apiUrl: string
  moduleKey: ModuleNavigationItem["key"]
  eyebrow: string
  title: string
  description: string
  tileSet?: keyof typeof TILE_SETS
}) {
  const tiles = tileSet ? TILE_SETS[tileSet] : NO_TILES
  const actions = tileSet ? ACTION_SETS[tileSet] : NO_ACTIONS
  const userName = useHeroUserName()
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() => (typeof window === "undefined" ? "" : readSelectedOrganizationId()))
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])
  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = (event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()) || ""
      setSelectedOrganizationId(next)
    }
    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [])

  // Loading and error are derived from which request last finished (R2).
  const requestKey = JSON.stringify([selectedOrganizationId, refreshVersion])
  const [loaded, setLoaded] = useState<{ key: string; data: HomeData | null; error: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    loadHome(moduleKey, ctx, tiles)
      .then((data) => {
        if (!cancelled) setLoaded({ key: requestKey, data, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, `Unable to load the ${title} home page right now.`)
        if (isAuthFailure(message)) {
          endSession()
          return
        }
        toast.error(message)
        setLoaded({ key: requestKey, data: null, error: message })
      })
    return () => {
      cancelled = true
    }
  }, [ctx, moduleKey, requestKey, tiles, title])

  const ready = loaded?.key === requestKey
  const data = ready ? loaded.data : null
  const groups = data?.groups.filter((group) => leaves(group.items).length) ?? []
  const shownTiles = data?.tiles ?? []
  const attention = shownTiles.filter((result) => result.tile.tone === "amber" || result.tile.tone === "rose").reduce((sum, result) => sum + (result.main ?? 0), 0)
  const hrefs = useMemo(() => (data ? visibleHrefs(data.groups) : new Set<string>()), [data])
  const headlineTiles = tiles.filter((tile) => tile.headline && (!data || hrefs.has(tile.href)))
  const headlines = headlineTiles.map((tile) => headlineOf(tile, shownTiles.find((result) => result.tile.key === tile.key), !ready))
  const glanceTiles = shownTiles.filter((result) => !result.tile.headline)
  const quickActions = data ? actions.filter((action) => hrefs.has(action.href)) : []
  // Only the user's own visible pages count as "known": a figure for a page they cannot open is not a link.
  const canOpen = useCallback((href: string) => hrefs.has(href), [hrefs])

  return (
    <ScrollArea className="h-full" viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full">
      <div className={PAGE_CLASS}>
        <ModuleHero
          icon={MODULE_ICONS[moduleKey] ?? LayoutGrid}
          eyebrow={eyebrow}
          userName={userName}
          description={description}
          chips={[
            { key: "day", icon: CalendarDays, label: todayLabel() },
            ...(data && shownTiles.length
              ? [{ key: "attention", icon: AlertTriangle, label: attention ? `${NUMBER_FORMAT.format(attention)} need attention` : "Nothing waiting" }]
              : []),
          ]}
          headlines={headlines}
          quickActions={quickActions}
          canOpen={canOpen}
          refreshing={!ready}
          onRefresh={triggerRefresh}
        />

        {!ready ? (
          <HomeSkeleton tiles={tiles.filter((tile) => !tile.headline).length} />
        ) : loaded.error ? (
          <LcEmptyState title="Unable to load" description={loaded.error} actionLabel="Retry" onAction={triggerRefresh} icon={<AlertTriangle className="size-5" />} />
        ) : !groups.length ? (
          <LcEmptyState
            title="No pages yet"
            description={`নির্বাচিত অর্গানাইজেশনে ${title} মডিউলের কোনো মেনুর অনুমতি আপনার নেই। অনুমতির জন্য অর্গানাইজেশনের অ্যাডমিনকে বলুন।`}
            actionLabel="Retry"
            onAction={triggerRefresh}
            icon={<Lock className="size-5" />}
          />
        ) : (
          <>
            {glanceTiles.length ? (
              <section className="space-y-2">
                <SectionTitle title="At a glance" />
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {glanceTiles.map((result) => (
                    <TileCard key={result.tile.key} result={result} />
                  ))}
                </div>
              </section>
            ) : null}

            <section className="space-y-2">
              <div className="flex items-center gap-1.5 px-1">
                <LayoutGrid className="size-3.5 text-slate-500 dark:text-slate-400" />
                <SectionTitle title="Pages" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {groups.map((group) => (
                  <GroupCard key={group.label} group={group} />
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </ScrollArea>
  )
}
