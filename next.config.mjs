/** @type {import('next').NextConfig} */

// The O2S API. Pages served over https (Vercel) cannot call an http API from the browser, so lib/o2s sends
// those requests to /o2s-api on this site and this rewrite forwards them to the API from the server.
const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "")

// Firebase web config: only the o2s_fb_* variables, set on the hosting (Vercel's Environment Variables; GitHub
// Actions secrets never reach its build). They are copied into the NEXT_PUBLIC_FIREBASE_* names the code reads;
// a NEXT_PUBLIC_FIREBASE_* variable on the hosting is ignored. Only these public web values reach the browser;
// the service account (o2s_fb_private_key, ...) is the backend's.
// Spaces, line breaks and wrapping quotes (a secret pasted as "1:...:web:...") are dropped: Firebase answers 400
// INVALID_ARGUMENT for such a value.
const firebase = (name) => (process.env[name] || "").trim().replace(/^["']+|["']+$/g, "").trim()

const nextConfig = {
  env: {
    NEXT_PUBLIC_FIREBASE_API_KEY: firebase("o2s_fb_apiKey"),
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: firebase("o2s_fb_authDomain"),
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: firebase("o2s_fb_projectId"),
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: firebase("o2s_fb_storageBucket"),
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: firebase("o2s_fb_messagingSenderId"),
    NEXT_PUBLIC_FIREBASE_APP_ID: firebase("o2s_fb_appId"),
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: firebase("o2s_fb_measurementId"),
    NEXT_PUBLIC_FIREBASE_VAPID_KEY: firebase("o2s_fb_webpushcertificates_keypair"),
  },
  // "Factory" became "Company" (2026-12-17): bookmarks and older links to the factory pages still land.
  async redirects() {
    const moved = [
      { source: "/app-config/core/factory", destination: "/app-config/core/company", permanent: false },
      { source: "/iam/access/user-factory-permissions", destination: "/iam/access/user-company-permissions", permanent: false },
      {
        source: "/merchandising/production/sourcing/factory-quotations",
        destination: "/merchandising/production/sourcing/company-quotations",
        permanent: false,
      },
      { source: "/hr-payroll/compensation", destination: "/hr-payroll/salary-structure", permanent: false },
      { source: "/hr-payroll/core/leave-type", destination: "/hr-payroll/leave/leave-type", permanent: false },
    ]
    // The same under a company (/{companyId}/..., lib/company-path.ts), which the redirect must keep.
    const company = "/:companyId([0-9a-fA-F]+-[0-9a-fA-F-]+)"
    return moved.flatMap((rule) => [
      rule,
      { ...rule, source: `${company}${rule.source}`, destination: `/:companyId${rule.destination}` },
    ])
  },
  async rewrites() {
    return apiUrl ? [{ source: "/o2s-api/:path*", destination: `${apiUrl}/:path*` }] : []
  },
}

export default nextConfig
