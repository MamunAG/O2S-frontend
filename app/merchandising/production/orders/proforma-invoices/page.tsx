import { ProformaInvoiceWorkspace } from "@/features/merchandising/proforma-invoices/proforma-invoice-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  return <ProformaInvoiceWorkspace apiUrl={apiUrl} />
}
