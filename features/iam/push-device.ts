// Shared by the IAM push pages (Test Push, Device Tokens).

/** "Chrome on Windows" from a device's user agent; the first 60 characters when it is not recognised. */
export function browserName(userAgent?: string | null) {
  if (!userAgent) return "Unknown browser"
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /OPR\//.test(userAgent)
      ? "Opera"
      : /Chrome\//.test(userAgent)
        ? "Chrome"
        : /Firefox\//.test(userAgent)
          ? "Firefox"
          : /Safari\//.test(userAgent)
            ? "Safari"
            : null
  const system = /Windows/.test(userAgent)
    ? "Windows"
    : /Android/.test(userAgent)
      ? "Android"
      : /iPhone|iPad/.test(userAgent)
        ? "iOS"
        : /Mac OS X/.test(userAgent)
          ? "macOS"
          : /Linux/.test(userAgent)
            ? "Linux"
            : null
  return browser ? `${browser}${system ? ` on ${system}` : ""}` : userAgent.slice(0, 60)
}
