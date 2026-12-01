#!/usr/bin/env node
// Opens a page of the running frontend dev server with a fake signed-in session and mocked API answers, and
// screenshots it — for a UI preview where no O2S backend can run (no .NET SDK / database). Only the shell's
// calls are answered with data; every other API call gets an empty success, so lists show empty unless a
// fixture fills them.
//
//   node preview.js --route /app-config/data/materials [--out shot.png] [--click "New"] [--dialog]
//                   [--fixtures fixtures.json] [--width 1440] [--height 900] [--scale 2] [--wait 1500]
//
// --click   clicks the first button whose accessible name matches (case-insensitive) before the screenshot
// --dialog  also saves <out>-dialog.png of the open dialog
// --fixtures JSON object { "<O2S path suffix>": <Data> }, e.g. { "/configuration/material/paginated-list":
//           { "pageNumber": 1, "pageSize": 10, "totalItems": 1, "totalPages": 1, "data": [ { ... } ] } }.
//           The longest matching suffix wins; it overrides the defaults below.
// Prints every API call it answered with no data ("EMPTY GET /api/v1/..."), so you can see what to add.

const fs = require("fs")
const { chromium } = require("playwright")

const args = { route: "/", out: "preview.png", width: 1440, height: 900, scale: 2, wait: 1500 }
for (let i = 2; i < process.argv.length; i += 1) {
  const key = process.argv[i].replace(/^--/, "")
  if (key === "dialog") args.dialog = true
  else args[key] = process.argv[++i]
}

const FRONTEND = process.env.O2S_FRONTEND_URL ?? "http://localhost:3000"
const API = (process.env.O2S_API_URL ?? "http://localhost:5299").replace(/\/+$/, "")
const ORG = "0193a000-0000-7000-8000-000000000001"
const FACTORY = "0193a000-0000-7000-8000-0000000000f1"

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url")
const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "u1", organization_id: ORG, exp: 4102444800 })}.preview`

const emptyPage = { pageNumber: 1, pageSize: 10, totalItems: 0, totalPages: 0, data: [] }
const answers = {
  "/account/organizations": [
    { organizationId: ORG, organizationName: "Demo Garments Ltd", isOrganizationActive: true, isDefault: true, role: "admin" },
  ],
  "/user-factory-permission/mine": {
    isUnrestricted: true,
    defaultFactoryId: FACTORY,
    factories: [{ id: FACTORY, name: "Gazipur Unit 1", displayName: "Gazipur Unit 1", code: "GZ1" }],
  },
  "/notifications": { items: [], unreadCount: 0, pageNumber: 1, pageSize: 10, totalItems: 0, totalPages: 0 },
  "/paginated-list": emptyPage,
  "/select-options": [],
  ...(args.fixtures ? JSON.parse(fs.readFileSync(args.fixtures, "utf8")) : {}),
}
const suffixes = Object.keys(answers).sort((a, b) => b.length - a.length)

;(async () => {
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: Number(args.width), height: Number(args.height) },
    deviceScaleFactor: Number(args.scale),
  })
  await context.addCookies([{ name: "auth_session", value: "1", url: FRONTEND }])
  await context.addInitScript(([accessToken]) => {
    localStorage.setItem("access_token", accessToken)
    localStorage.setItem("auth_user", JSON.stringify({ id: "u1", userName: "demo", role: "admin", name: "Demo User" }))
  }, [token])
  await context.route(`${API}/**`, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const suffix = suffixes.find((s) => path.endsWith(s))
    if (!suffix) console.log("EMPTY", request.method(), path)
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ IsError: false, Data: suffix ? answers[suffix] : null }),
    })
  })

  const page = await context.newPage()
  page.on("console", (message) => {
    if (message.type() === "error") console.log("CONSOLE", message.text().slice(0, 300))
  })
  await page.goto(`${FRONTEND}${args.route}`, { waitUntil: "networkidle", timeout: 180000 })
  await page.waitForTimeout(Number(args.wait))
  if (args.click) {
    await page.getByRole("button", { name: new RegExp(args.click, "i") }).first().click()
    await page.waitForTimeout(800)
  }
  await page.screenshot({ path: args.out })
  console.log("SAVED", args.out)
  if (args.dialog) {
    const dialog = page.getByRole("dialog").first()
    const out = args.out.replace(/\.png$/, "") + "-dialog.png"
    await dialog.screenshot({ path: out })
    console.log("SAVED", out)
  }
  await browser.close()
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
