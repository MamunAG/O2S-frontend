import { MerchandisingDashboardWorkspace } from "@/features/merchandising/dashboard/dashboard-workspace"
import { ModuleHome } from "@/features/module-home/module-home"

// The module's home page is the Merchandising Dashboard; a user without its menu gets the pages they may open instead.
export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return (
    <MerchandisingDashboardWorkspace
      apiUrl={apiUrl}
      deniedFallback={
        <ModuleHome
          apiUrl={apiUrl}
          moduleKey="merchandising"
          eyebrow="Merchandising"
          title="Merchandising"
          description="মার্চেন্ডাইজিং মডিউলের যে পেজগুলো আপনি খুলতে পারেন; ড্যাশবোর্ড দেখতে Merchandising Dashboard মেনুর অনুমতি লাগে।"
        />
      }
    />
  )
}
