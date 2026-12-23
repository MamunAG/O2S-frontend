import { EntryTopNav } from "@/components/entry-top-nav"
import { ScrollArea } from "@/components/ui/scroll-area"
import { HomeWorkspace } from "@/features/home/home-workspace"

// The app's home page (signed-in users only: middleware.ts sends everyone else to /sign-in): an overview of every module.
export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return (
    <main className="flex h-svh flex-col overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.14),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.12),_transparent_28%),linear-gradient(180deg,_#eff6ff_0%,_#f8fafc_40%,_#f8fafc_100%)] text-slate-900 dark:bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.20),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.14),_transparent_28%),linear-gradient(180deg,_#020617_0%,_#0b1220_48%,_#020617_100%)] dark:text-slate-100">
      <EntryTopNav current="home" />
      {/* The page scrolls inside this area, below the fixed top bar (49px), as the module pages do: not the window. */}
      <div className="min-h-0 flex-1 pt-[49px]">
        <ScrollArea
          className="h-full max-w-full min-w-0"
          viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full"
        >
          <HomeWorkspace apiUrl={apiUrl} />
        </ScrollArea>
      </div>
    </main>
  )
}
