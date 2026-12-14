import { MerchandisingDashboardWorkspace } from "@/features/merchandising/dashboard/dashboard-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <MerchandisingDashboardWorkspace apiUrl={apiUrl} />
}
