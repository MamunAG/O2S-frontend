import { EntryTopNav } from "@/components/entry-top-nav"
import { ScrollArea } from "@/components/ui/scroll-area"
import { AccountDashboard } from "@/features/account/account-dashboard"

export default function Page() {
  return (
    <main className="h-svh overflow-hidden bg-slate-50 text-slate-950 dark:bg-slate-950 dark:text-slate-100">
      <EntryTopNav current="account" />
      <div className="h-full pt-16">
        <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
          <AccountDashboard />
        </ScrollArea>
      </div>
    </main>
  )
}
