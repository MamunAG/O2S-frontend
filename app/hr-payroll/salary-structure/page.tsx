import { SalaryStructureWorkspace } from "@/features/hr-payroll/salary-structure/salary-structure-workspace"
export default function Page() { return <SalaryStructureWorkspace apiUrl={process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"} /> }

