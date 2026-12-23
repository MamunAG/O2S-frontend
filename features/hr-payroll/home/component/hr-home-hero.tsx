"use client"

import { Building2, CalendarDays, Users } from "lucide-react"

import { ModuleHero, type ModuleHeroHeadline } from "@/components/module-hero"
import { formatDay } from "@/features/home/home.types"

import type { HrQuickAction } from "../hr-home.links"

export type HrHeadline = ModuleHeroHeadline

/**
 * The page's header: the module, the company and day it shows, four headline figures and the quick actions — the shared
 * module hero (components/module-hero.tsx), which Merchandising, Commercial and Quality use too.
 */
export function HrHomeHero({
  userName,
  companyName,
  today,
  headlines,
  quickActions,
  canOpen,
  refreshing,
  onRefresh,
}: {
  userName: string
  companyName: string | null | undefined
  today: string | undefined
  headlines: HrHeadline[]
  quickActions: HrQuickAction[]
  canOpen: (href: string) => boolean
  refreshing: boolean
  onRefresh: () => void
}) {
  return (
    <ModuleHero
      icon={Users}
      eyebrow="HR & Payroll"
      userName={userName}
      description="আপনার কর্মী, হাজিরা, ছুটি আর পে-রোল এক নজরে, আর কোন কাজ আপনার জন্য অপেক্ষা করছে; প্রতিটি সংখ্যায় ক্লিক করলে তার পেজ খোলে।"
      chips={[
        { key: "company", icon: Building2, label: companyName ?? "All your companies" },
        { key: "day", icon: CalendarDays, label: today ? formatDay(today) : "Today" },
      ]}
      headlines={headlines}
      quickActions={quickActions}
      canOpen={canOpen}
      refreshing={refreshing}
      onRefresh={onRefresh}
    />
  )
}
