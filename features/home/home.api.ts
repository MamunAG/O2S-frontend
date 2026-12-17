// O2S calls of the home page: GET /api/v1/{organizationId}/home/summary/{section} through GMT costing's `request`, which
// lib/o2s passes through (R11). One call per card, side by side, so a slow card holds up no other.

import { request, type ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type { HomeSummary } from "./home.types"

export type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"

/** The cards, each loaded on its own (only that section of the answer is filled). */
export const HOME_SECTIONS = ["overview", "attention", "pipeline", "commercial", "quality", "sourcing", "hr", "activity"] as const
export type HomeSection = (typeof HOME_SECTIONS)[number]

export const fetchHomeSection = (ctx: ApiContext, section: HomeSection) =>
  request<HomeSummary>(ctx, `/home/summary/${section}`, { fallback: "Unable to load this part of the home page." })
