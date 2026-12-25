// The company in the URL: /{companyId}/hr-payroll/rosters. The pages themselves live at /hr-payroll/rosters: the
// middleware drops the company segment before routing, so routes, menus and permission checks never see it.
// Pure functions only: middleware.ts imports this file.

const COMPANY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Pages opened without a company: signing in, emailed links, and an account that has no organization yet. */
const PAGES_WITHOUT_COMPANY = [
  "/sign-in",
  "/login",
  "/register",
  "/forgot-password",
  "/confirm-email",
  "/set-password",
  "/unsubscribe",
  "/organization-access-request",
  "/o2s-api",
]

/** Splits "/{companyId}/page?x=1" into the company ("" = none) and "/page?x=1". */
export function splitCompanyPath(path: string): { companyId: string; path: string } {
  const [, first = "", rest = ""] = /^\/([^/?#]*)(.*)$/.exec(path) ?? []
  if (!COMPANY_ID.test(first)) return { companyId: "", path }
  // One leading slash only: "//host" would be another site.
  return { companyId: first.toLowerCase(), path: `/${rest.replace(/^\/+/, "")}` }
}

export function isPageWithoutCompany(path: string) {
  const pathname = path.split(/[?#]/)[0]
  return PAGES_WITHOUT_COMPANY.some((page) => pathname === page || pathname.startsWith(`${page}/`))
}

/** The path under the company, replacing one it already has ("" = the path with no company). */
export function joinCompanyPath(companyId: string, path: string) {
  const plain = splitCompanyPath(path).path
  if (!companyId || isPageWithoutCompany(plain)) return plain
  if (plain === "/") return `/${companyId}`
  return plain.startsWith("/?") || plain.startsWith("/#") ? `/${companyId}${plain.slice(1)}` : `/${companyId}${plain}`
}
