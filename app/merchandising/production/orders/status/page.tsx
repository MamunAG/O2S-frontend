import { OrderStatusWorkspace } from "@/features/merchandising/order-status/order-status-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <OrderStatusWorkspace apiUrl={apiUrl} />
}
