import { ShipmentWorkspace } from "@/features/merchandising/shipments/shipment-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <ShipmentWorkspace apiUrl={apiUrl} />
}
