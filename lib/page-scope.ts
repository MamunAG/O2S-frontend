// Whose records a page shows, said before its hero description (components/page-scope-note.tsx). A new page is
// "organization" unless its path is listed here; the API decides, so keep this in step with its CompanyScope / CompanySetup.

export type PageScope = "company" | "organization" | "global" | "personal"

export const PAGE_SCOPE_TEXT: Record<PageScope, { label: string; hint: string }> = {
  company: { label: "Company wise", hint: "উপরের বারে বাছাই করা কোম্পানির রেকর্ডই এখানে দেখা যায় ও সেভ হয়।" },
  organization: { label: "Organization wise", hint: "অর্গানাইজেশনের সব কোম্পানির জন্য একই রেকর্ড; উপরের কোম্পানি বদলালে তালিকা বদলায় না।" },
  global: { label: "All organizations", hint: "সব অর্গানাইজেশনের জন্য একই রেকর্ড।" },
  personal: { label: "Only yours", hint: "শুধু আপনার নিজের রেকর্ড।" },
}

/** A path and every path under it; the longest match wins. */
const SCOPES: Array<[path: string, scope: PageScope]> = [
  ["/hr-payroll", "company"],
  // the audit log's events carry no company
  ["/hr-payroll/audit-log", "organization"],
  ["/app-config/core/department", "company"],
  ["/merchandising/production/orders/purchase-order", "company"],
  ["/merchandising/production/orders/order-placement", "company"],
  ["/merchandising/production/orders/work-orders", "company"],
  ["/merchandising/production/orders/status", "company"],
  ["/merchandising/production/orders/shipments", "company"],
  ["/merchandising/production/orders/packing-lists", "company"],
  ["/commercial/lc/commercial-invoices", "company"],
  ["/quality/inspections", "company"],
  ["/app-config/core/module-entry", "global"],
  ["/app-config/core/menu", "global"],
  ["/app-config/data/exchange-rates", "global"],
  ["/iam/security/test-push", "global"],
  ["/iam/reset/hr-payroll", "company"],
  ["/reminders", "personal"],
]

/** `path` without its company segment (`usePathname` of lib/navigation.ts). */
export function pageScope(path: string): PageScope {
  const found = SCOPES.filter(([prefix]) => path === prefix || path.startsWith(`${prefix}/`)).sort((a, b) => b[0].length - a[0].length)[0]
  return found?.[1] ?? "organization"
}
