import { ExternalLink } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * The small link icon after a lookup combobox's label: opens that lookup's list page
 * (its route in lib/module-navigation.ts) in a new tab, so the user can add or fix a
 * record there without losing the form they are filling in.
 */
export function AppListPageLink({
  href,
  label,
  className,
}: {
  href: string
  label: string
  className?: string
}) {
  const title = `Open the ${label} list in a new tab`

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      aria-label={title}
      className={cn(
        "inline-flex size-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <ExternalLink className="size-3.5" aria-hidden="true" />
    </a>
  )
}
