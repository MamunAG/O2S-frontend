"use client"

import Link from "@/components/app-link"
import { ArrowRight, Boxes } from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"
import type { ModuleNavItem } from "@/lib/module-navigation"
import { cn } from "@/lib/utils"

import { MODULE_LOOK, MODULE_ORDER } from "../home.links"
import type { HomeModule } from "../use-home-access"
import { EmptyNote, HomeCard } from "./home-ui"

const MODULE_NOTES: Record<HomeModule["key"], string> = {
  merchandising: "Buyers, styles, costing, enquiries to orders, samples, TNA and shipments.",
  commercial: "Export and back-to-back L/Cs, invoices, receipts, payments, commission and claims.",
  quality: "Inline, mid and final inspections with AQL results and defects.",
  "hr-payroll": "Employees, shifts, attendance, leave, loans and payroll runs.",
  "app-config": "Companies, currencies, rates, units, suppliers and materials.",
  iam: "Users, menu and company permissions, access requests and the audit log.",
}

function leaves(items: ModuleNavItem[]): ModuleNavItem[] {
  return items.flatMap((item) => (item.children?.length ? leaves(item.children) : item.href ? [item] : []))
}

/** Every module the user may open: what it is for, how many screens, and a few to jump into. */
export function HomeModules({ modules, loading }: { modules: HomeModule[]; loading: boolean }) {
  const ordered = [...modules].sort((a, b) => MODULE_ORDER.indexOf(a.key) - MODULE_ORDER.indexOf(b.key))
  return (
    <HomeCard
      title="Your modules"
      note="আপনার জন্য খোলা প্রতিটি মডিউল, তাতে কতগুলো স্ক্রিন আর দ্রুত যাওয়ার লিংক; বাকি স্ক্রিন উপরের মেনু বা Search menus থেকে খুঁজুন।"
      icon={Boxes}
    >
      {loading ? (
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-36 w-full rounded-xl" />
          ))}
        </div>
      ) : ordered.length === 0 ? (
        <EmptyNote text="No module is open to you in this organization yet. Ask an organization admin for menu permissions." />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.map((appModule) => {
            const look = MODULE_LOOK[appModule.key]
            const Icon = look.icon
            const links = leaves(appModule.groups.flatMap((group) => group.items))
              .filter((item, index, all) => all.findIndex((other) => other.href.split("?")[0] === item.href.split("?")[0]) === index)
              .slice(0, 6)
            return (
              <div
                key={appModule.key}
                className="flex min-w-0 flex-col gap-2 rounded-xl border border-slate-200/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.03]"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl ring-1", look.chip)}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">{look.label}</p>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums dark:bg-white/10 dark:text-slate-300">
                        {appModule.screenCount} screens
                      </span>
                    </div>
                    <p className="line-clamp-2 text-[11px] leading-4 text-slate-500 dark:text-slate-400">{MODULE_NOTES[appModule.key]}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {links.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="max-w-full truncate rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 transition hover:border-blue-300 hover:text-blue-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-blue-400/30 dark:hover:text-blue-300"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
                <Link
                  href={appModule.href}
                  className="mt-auto inline-flex items-center gap-0.5 self-start text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-300"
                >
                  Open {look.label}
                  <ArrowRight className="size-3" aria-hidden />
                </Link>
              </div>
            )
          })}
        </div>
      )}
    </HomeCard>
  )
}
