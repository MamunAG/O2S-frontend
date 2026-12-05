import { ShipModeWorkspace } from "@/features/merchandising/ship-modes/ship-mode-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <ShipModeWorkspace apiUrl={apiUrl} />
}
