// Copying answers of the help assistant as plain text, for a mail or a chat that does not read markdown.

import type { ChatMessage } from "./assistant-store"

/** An answer as the panel shows it: no ** or `, and a link as its label with the full address. */
export function plainAnswer(text: string) {
  return text
    .replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) =>
      /^\/(?![/\\])/.test(href) ? `${label} (${window.location.origin}${href})` : label,
    )
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .trim()
}

/** The whole conversation, each message under who wrote it. */
export function plainChat(messages: ChatMessage[]) {
  return messages
    .map((message) => {
      if (message.role === "user") return `You:\n${message.text}${message.errorText ? `\n(Error: ${message.errorText})` : ""}`
      return `Ask O2S:\n${message.role === "assistant" ? plainAnswer(message.text) : message.text}`
    })
    .join("\n\n")
}

/** False when the browser refuses. `navigator.clipboard` is missing on a plain http address, so the old way is the fallback. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const focused = document.activeElement
    const area = document.createElement("textarea")
    area.value = text
    area.readOnly = true
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px"
    document.body.appendChild(area)
    area.select()
    area.setSelectionRange(0, text.length)
    let copied = false
    try {
      copied = document.execCommand("copy")
    } catch {
      // Refused: the caller says so.
    }
    area.remove()
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true })
    return copied
  }
}
