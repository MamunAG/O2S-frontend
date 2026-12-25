"use client"

import Link from "@/components/app-link"
import { AlertTriangle, ChevronRight, Workflow } from "lucide-react"

import { cn } from "@/lib/utils"

import { STAGE_LINKS } from "../home.links"
import { codeLabel, compactNumber, formatCount, type HomePipeline, type HomeStage } from "../home.types"
import type { SectionLoad } from "../use-section-loads"
import { EmptyNote, HomeCard, SectionBody } from "./home-ui"

// What "open" means on each stage, for the line under its number.
const OPEN_LABEL: Record<string, string> = {
  enquiries: "open or quoted",
  quotations: "draft, sent or countered",
  jobs: "not confirmed",
  samples: "with the buyer",
  approvals: "with the buyer",
  techPacks: "in draft",
  shipments: "planned or booked",
}

function StageCard({ stage, canOpen }: { stage: HomeStage; canOpen: (href: string) => boolean }) {
  const href = STAGE_LINKS[stage.key]
  const statuses = stage.statuses.filter((s) => s.count > 0).slice(0, 4)
  const body = (
    <>
      <p className="truncate text-[11px] font-semibold text-slate-600 dark:text-slate-300">{stage.label}</p>
      <p className="text-2xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">{compactNumber(stage.total)}</p>
      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
        <span className="font-medium text-slate-700 tabular-nums dark:text-slate-200">{formatCount(stage.open)}</span>{" "}
        {OPEN_LABEL[stage.key] ?? "open"}
      </p>
      {stage.overdue > 0 ? (
        <p className="flex items-center gap-1 truncate text-[11px] font-medium text-red-700 dark:text-red-300">
          <AlertTriangle className="size-3 shrink-0" aria-hidden />
          {formatCount(stage.overdue)} overdue
        </p>
      ) : (
        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
          +{formatCount(stage.recent)} in 30 days
        </p>
      )}
      {statuses.length ? (
        <div className="mt-1 flex flex-wrap gap-1">
          {statuses.map((s) => (
            <span
              key={s.status}
              className="rounded-md bg-slate-100 px-1.5 py-px text-[10px] text-slate-600 tabular-nums dark:bg-white/10 dark:text-slate-300"
            >
              {codeLabel(s.status)} {formatCount(s.count)}
            </span>
          ))}
        </div>
      ) : null}
    </>
  )
  const boxClass =
    "block h-full min-w-0 space-y-0.5 rounded-xl border border-slate-200/70 bg-white/75 p-2.5 dark:border-white/10 dark:bg-white/[0.03]"
  return href && canOpen(href) ? (
    <Link
      href={href}
      className={cn(boxClass, "transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-sm dark:hover:border-blue-400/30")}
    >
      {body}
    </Link>
  ) : (
    <div className={boxClass}>{body}</div>
  )
}

/** Order to ship, stage by stage: how many records each screen holds, how many are open, and what is late. */
export function HomePipelineCard({
  state,
  onRetry,
  canOpen,
}: {
  state: SectionLoad<HomePipeline>
  onRetry: () => void
  canOpen: (href: string) => boolean
}) {
  return (
    <HomeCard
      title="Order to ship pipeline"
      note="বায়ারের এনকোয়ারি থেকে শিপমেন্ট পর্যন্ত প্রতিটি ধাপে কতগুলো রেকর্ড, কতগুলো চলমান আর কতগুলো দেরি; কার্ডে ক্লিক করলে সেই স্ক্রিন খোলে।"
      icon={Workflow}
      iconClassName="bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-400/20"
    >
      <SectionBody state={state} onRetry={onRetry} skeleton="h-32">
        {(pipeline) =>
          pipeline.stages.length === 0 ? (
            <EmptyNote text="The order-to-ship screens are not in your menus." />
          ) : (
            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:flex xl:items-stretch xl:gap-1">
              {pipeline.stages.map((stage, index) => (
                <li key={stage.key} className="flex min-w-0 items-stretch gap-1 xl:flex-1">
                  <div className="min-w-0 flex-1">
                    <StageCard stage={stage} canOpen={canOpen} />
                  </div>
                  {index < pipeline.stages.length - 1 ? (
                    <ChevronRight className="hidden size-4 shrink-0 self-center text-slate-300 xl:block dark:text-slate-600" aria-hidden />
                  ) : null}
                </li>
              ))}
            </ol>
          )
        }
      </SectionBody>
    </HomeCard>
  )
}
