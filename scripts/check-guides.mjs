// Lists the sidebar pages the help assistant has no guide for, and the guides whose page no longer exists (new-page skill, R37).
// Run: node scripts/check-guides.mjs [path to O2S-backend]   (default: ../O2S-backend). Reads files only.
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const guides = join(resolve(process.argv[2] ?? join(root, "../O2S-backend")), "O2S/Assets/Guides")
if (!existsSync(guides)) {
  console.error(`No guides at ${guides}: give the O2S-backend folder.`)
  process.exit(2)
}

const described = new Map()
for (const file of readdirSync(guides).filter((name) => name.endsWith(".md"))) {
  for (const line of readFileSync(join(guides, file), "utf8").split(/\r?\n/)) {
    if (line.startsWith("page:")) described.set(line.split("|")[1]?.trim(), file)
  }
}
const navigation = readFileSync(join(root, "lib/module-navigation.ts"), "utf8")
const pages = new Set([...navigation.matchAll(/href: "(\/[^"?#]*)"/g)].map((match) => match[1]))

const pageFile = (page) => join(root, "app", page ?? "?", "page.tsx")
// The sidebar also names groups and placeholders (no page), and modules' home pages, which need no guide of their own.
const isPage = (page) => page.split("/").length > 2 && existsSync(pageFile(page)) && !/\bredirect\(/.test(readFileSync(pageFile(page), "utf8"))

// No guide on purpose: landing pages, and tools only the system's administrators see.
const NO_GUIDE = ["/hr-payroll/core", "/iam/identity/users", "/iam/security/test-push", "/iam/security/device-tokens"]

const missing = [...pages].filter((page) => isPage(page) && !NO_GUIDE.includes(page) && !described.has(page))
const gone = [...described].filter(([page]) => !existsSync(pageFile(page)))
for (const page of missing) console.log(`No guide: ${page}`)
for (const [page, file] of gone) console.log(`No such page: ${page} (${file})`)
console.log(`${[...pages].filter(isPage).length} sidebar pages, ${missing.length} without a guide; ${gone.length} guide links to a page that is gone.`)
process.exit(missing.length + gone.length > 0 ? 1 : 0)
