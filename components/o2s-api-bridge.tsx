"use client"

// Importing lib/o2s wraps window.fetch when this module loads in the browser, before any screen's effect
// calls the API. See lib/o2s/adapter.ts.
import "@/lib/o2s"

import { CompanyUrlSync } from "@/components/company-url-sync"

export function O2sApiBridge() {
  return <CompanyUrlSync />
}
