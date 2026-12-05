import { DeliveryTermWorkspace } from "@/features/merchandising/delivery-terms/delivery-term-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <DeliveryTermWorkspace apiUrl={apiUrl} />
}
