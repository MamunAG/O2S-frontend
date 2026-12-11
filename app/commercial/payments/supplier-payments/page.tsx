import { SupplierPaymentWorkspace } from "@/features/merchandising/supplier-payments/supplier-payment-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  return <SupplierPaymentWorkspace apiUrl={apiUrl} />
}
