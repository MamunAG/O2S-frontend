import { CommercialInvoiceWorkspace } from "@/features/merchandising/commercial-invoices/commercial-invoice-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <CommercialInvoiceWorkspace apiUrl={apiUrl} />
}
