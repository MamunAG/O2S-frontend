import { SalaryAssignmentWorkspace } from "@/features/hr-payroll/salary-assignment/salary-assignment-workspace"
export default function Page() { return <SalaryAssignmentWorkspace apiUrl={process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"} /> }
