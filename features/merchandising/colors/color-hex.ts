const NEUTRAL_COLOR_SWATCH = "#9CA3AF"
const HEX_COLOR_PATTERN = /^#?[0-9A-Fa-f]{6}$/

/** "1e88e5" / "#1e88e5" -> "#1E88E5"; blank -> "". */
export function normalizeHexColorCode(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return ""

  return trimmed.startsWith("#") ? trimmed.toUpperCase() : `#${trimmed.toUpperCase()}`
}

export function isValidHexColorCode(value: string) {
  return HEX_COLOR_PATTERN.test(value.trim())
}

/** The color to paint: the code itself, or a neutral gray when there is none or it isn't a 6-digit one. */
export function getSwatchColor(hexCode?: string | null) {
  return hexCode && isValidHexColorCode(hexCode) ? normalizeHexColorCode(hexCode) : NEUTRAL_COLOR_SWATCH
}
