import type { Metadata } from "next"

import { SalarySheetReport } from "@/features/hr-payroll/payroll/salary-sheet/salary-sheet-report"

export const metadata: Metadata = { title: "Salary Sheet" }

// A payroll run's salary sheet on a blank page (no menu), opened in a new tab from Salary Processing. The API checks
// the Payroll menu and the selected company; middleware.ts sends a signed-out visitor to /sign-in.
export default async function Page({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params
  return <SalarySheetReport apiUrl={process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"} runId={runId} />
}
