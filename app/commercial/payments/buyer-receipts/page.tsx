import { BuyerReceiptWorkspace } from "@/features/merchandising/buyer-receipts/buyer-receipt-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  return <BuyerReceiptWorkspace apiUrl={apiUrl} />
}
