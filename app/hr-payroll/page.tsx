import { HrHomeWorkspace } from "@/features/hr-payroll/home/hr-home-workspace"

// The module's home page: the HR & Payroll overview (what is waiting, workforce, attendance, leave, payroll, coming up and
// every HR page the user may open).
export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <HrHomeWorkspace apiUrl={apiUrl} />
}
