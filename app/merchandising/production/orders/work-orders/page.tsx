import { WorkOrderWorkspace } from "@/features/merchandising/work-orders/work-order-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <WorkOrderWorkspace apiUrl={apiUrl} />
}
