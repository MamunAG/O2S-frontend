import { PayGroupAssignmentWorkspace } from "@/features/hr-payroll/pay-group-assignment/pay-group-assignment-workspace"

export default function Page() {
  return <PayGroupAssignmentWorkspace apiUrl={process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"} />
}
