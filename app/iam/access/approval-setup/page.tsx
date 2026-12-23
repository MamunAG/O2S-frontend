import { ScrollArea } from "@/components/ui/scroll-area"
import { ApprovalSetupWorkspace } from "@/features/approvals/setup/approval-setup-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  // Inside the module's left-menu panel, which does not scroll: the page scrolls on its own.
  return (
    <div className="h-full min-h-0">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <ApprovalSetupWorkspace apiUrl={apiUrl} />
      </ScrollArea>
    </div>
  )
}
