import { ResetHrPayrollWorkspace } from "@/features/iam/reset-hr-payroll/reset-hr-payroll-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <ResetHrPayrollWorkspace apiUrl={apiUrl} />
}
