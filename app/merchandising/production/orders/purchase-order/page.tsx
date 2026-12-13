import { JobWorkspace } from "@/features/merchandising/jobs/job-workspace"

type PageProps = {
  // ?fromQuotation=<id>: Price Quotations' "Create job" opens a new job made from that accepted quotation.
  searchParams?: Promise<{ fromQuotation?: string | string[] }>
}

export default async function PurchaseOrderPage({ searchParams }: PageProps) {
  const fromQuotation = (await searchParams)?.fromQuotation

  return (
    <JobWorkspace
      apiUrl={process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"}
      fromQuotation={Array.isArray(fromQuotation) ? fromQuotation[0] : fromQuotation}
    />
  )
}
