import { HrSettingsWorkspace } from "@/features/hr-payroll/settings/hr-settings-workspace"

export default function Page() {
  return <HrSettingsWorkspace apiUrl={process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"} />
}
