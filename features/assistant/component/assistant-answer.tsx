"use client"

// An answer's markdown, limited to what the assistant is told to write: paragraphs, numbered and bulleted lists, **bold**,
// `code` and links to pages of the app. Built as React elements, never as HTML, so nothing in an answer can run.

import type { ReactNode } from "react"

import Link from "@/components/app-link"

const INLINE = /\*\*([^*\n]+)\*\*|`([^`\n]+)`|\[([^\]\n]+)\]\(([^)\s]+)\)/g

function inline(text: string): ReactNode[] {
  const parts: ReactNode[] = []
  let from = 0
  for (const match of text.matchAll(INLINE)) {
    if (match.index > from) parts.push(text.slice(from, match.index))
    from = match.index + match[0].length
    const [whole, bold, code, label, href] = match
    if (bold) parts.push(<strong key={match.index} className="font-semibold">{inline(bold)}</strong>)
    else if (code) {
      parts.push(
        <code key={match.index} className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">
          {code}
        </code>,
      )
    } else if (/^\/(?![/\\])/.test(href)) {
      parts.push(
        <Link key={match.index} href={href} className="font-medium text-blue-700 underline underline-offset-2 dark:text-blue-300">
          {label.replaceAll("**", "")}
        </Link>,
      )
    } else parts.push(label ?? whole)
  }
  if (from < text.length) parts.push(text.slice(from))
  return parts
}

type Block = { kind: "p"; lines: string[] } | { kind: "ol" | "ul"; start: number; items: string[] }

function blocksOf(text: string) {
  const blocks: Block[] = []
  let open = false
  for (const raw of text.replaceAll("\r\n", "\n").split("\n")) {
    const line = raw.trim().replace(/^#{1,6}\s+/, "")
    if (!line) {
      open = false
      continue
    }
    const item = /^(?:(\d+|[০-৯]+)[.)।]|[-*•])\s+(.*)$/.exec(line)
    const last = blocks.at(-1)
    if (item) {
      const kind = item[1] ? "ol" : "ul"
      const number = Number((item[1] ?? "1").replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6)))
      if (last && last.kind === kind) last.items.push(item[2])
      else blocks.push({ kind, start: number, items: [item[2]] })
      open = true
    } else if (open && last) {
      if (last.kind === "p") last.lines.push(line)
      else last.items[last.items.length - 1] += ` ${line}`
    } else {
      blocks.push({ kind: "p", lines: [line] })
      open = true
    }
  }
  return blocks
}

export function AssistantAnswer({ text }: { text: string }) {
  return (
    <div className="space-y-2 wrap-break-word">
      {blocksOf(text).map((block, index) => {
        if (block.kind === "p") return <p key={index}>{inline(block.lines.join(" "))}</p>
        const List = block.kind
        return (
          <List
            key={index}
            {...(block.kind === "ol" ? { start: block.start } : {})}
            className={block.kind === "ol" ? "list-decimal space-y-1 pl-5" : "list-disc space-y-1 pl-5"}
          >
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{inline(item)}</li>
            ))}
          </List>
        )
      })}
    </div>
  )
}
