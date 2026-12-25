import { NextRequest, NextResponse } from "next/server"

import { AUTH_COOKIE_NAME } from "@/lib/auth-session"
import { isPageWithoutCompany, splitCompanyPath } from "@/lib/company-path"

export function middleware(request: NextRequest) {
  const authCookie = request.cookies.get(AUTH_COOKIE_NAME)?.value
  // /{companyId}/page is served by /page; the browser keeps the company in its URL.
  const { companyId, path: pathname } = splitCompanyPath(request.nextUrl.pathname)

  if (pathname === "/login") {
    const signInUrl = new URL("/sign-in", request.url)
    return NextResponse.redirect(signInUrl)
  }

  if (
    pathname === "/" ||
    pathname === "/account" ||
    pathname === "/profile" ||
    pathname === "/reminders" ||
    pathname === "/approvals" ||
    pathname.startsWith("/reports/")
  ) {
    if (!authCookie) {
      const signInUrl = new URL("/sign-in", request.url)
      return NextResponse.redirect(signInUrl)
    }
  }

  if (pathname === "/sign-in" && authCookie) {
    const homeUrl = new URL("/", request.url)
    return NextResponse.redirect(homeUrl)
  }

  if (companyId) {
    const url = request.nextUrl.clone()
    url.pathname = pathname
    return isPageWithoutCompany(pathname) ? NextResponse.redirect(url) : NextResponse.rewrite(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/",
    "/account",
    "/profile",
    "/reminders",
    "/approvals",
    "/reports/:path*",
    "/login",
    "/sign-in",
    // a company id (GUID) first: checked exactly in splitCompanyPath
    "/:companyId([0-9a-fA-F]+-[0-9a-fA-F-]+)/:path*",
  ],
}
