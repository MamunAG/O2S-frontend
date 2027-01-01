---
name: new-page
description: >
  Build a new CRUD master-data screen in the O2S frontend (Next.js app router + shadcn/ui),
  modelled on the Company Setup page (/app-config/core/company): route page, feature folder
  (types, service, workspace, active table section, deleted table section, create/edit form
  dialog), sidebar navigation entry, O2S adapter rule and menu-name mapping. Use this whenever
  the user asks to add, scaffold, create or wire up a new page, screen, setup page, entry
  page, master-data page, list/table page, or CRUD UI for an entity in O2S-frontend — even if
  they only say "make a page for X", "frontend for the new X endpoints" or "add X setup to
  the sidebar". Also use for an Excel export of a list, and for ANY report screen or report dialog (TNA
  Report, HR Reports, PO Summary, salary sheet, …: R20's Export Excel + Print toolbar, R36's report design: a formal ruled document, a record's report in a new blank tab). Also use for ANY change to an existing CRUD page in O2S-frontend (Company,
  Designation, Materials, Units, Buyers, HR masters, …) — adding filters, columns, form
  fields, a lookup combobox or an image upload, restyling, fixing a bug, or refactoring —
  because ALL the rules (R1–R38 and every rule added later) apply to every page, whether the page is new or
  existing, on every request to create or modify it. Any HR & Payroll change also updates the
  Reset HR-Payroll page (R38).
---

# CRUD pages in O2S-frontend (new and existing)

A new page is **1 route file + 6 feature files**, and **2–3 edits** to shared files.

> **ALL RULES APPLY TO EVERY PAGE, WHETHER THE PAGE IS NEW OR EXISTING** (the user's standing rule, restated
> 2026-12-04). It has no exceptions:
> - **Every rule, every page.** All of "Rules (R1–R38)" below apply to a page you create **and** to an existing page
>   you modify. There are no "new pages only" rules, no rule only some pages follow, and an existing page is never
>   "grandfathered" in the way it was built.
> - **Every request.** Whatever you were asked to do to an existing page (a field, a column, a filter, a bug fix, a
>   restyle, one label), the whole page comes out of that change meeting every rule — not only the lines the
>   request touched (see "Applying the rules": audit the whole page, fix every break in the same change).
> - **Rules added later apply backwards.** A rule added to this skill after a page was built (R25–R34 on 2026-12-04, and
>   every rule after it) applies to that page the next time it is touched; "it was built before the rule" is never a
>   reason to leave it.
> - **No "later".** A break is fixed in the change that finds it, not noted for a future request. The only things
>   left as they are: a rule that cannot apply to the page (say why, e.g. no soft delete in the API), and a visible
>   control the user said to keep when asked (step 4 of "Applying the rules").
> - **Report it.** Every change to a page ends with the R1–R38 table (✅ met / 🔧 fixed / ⏸ left, with the reason), and
>   the page's row in "Known state of the reference pages" is updated.

The live reference is the Company Setup page — when this document and that code disagree, read both and ask:

| Piece | Reference file |
|---|---|
| Route | `app/app-config/core/company/page.tsx` |
| Feature folder | `features/app-config/company/` |
| Adapter rule | `lib/o2s/rules/configuration.ts` (`crudRules("company", …)`) |
| CRUD translation | `lib/o2s/crud.ts` |
| Sidebar | `lib/module-navigation.ts` |
| Menu names | `lib/o2s/menus.ts` |
| Sections built from the shared components | `features/app-config/designations/component/` |
| Lookup combobox example | `features/app-config/materials/` (unit, material group) |
| Backend slice | `../O2S-backend/O2S/Endpoints/Configuration/CompanyEndpoints.cs`, `Features/Configuration/Company/` |

All paths below are relative to `O2S-frontend/` unless they start with `O2S-backend/`.

## How the page talks to the backend (read once)

The screens were written for an older API ("code-crafter"). Every service still calls
`${apiUrl}/api/v1/<resource>` and reads `{ success, message, data }`. `lib/o2s/adapter.ts` wraps
`window.fetch` and, for each request, finds a rule in `lib/o2s/rules/*.ts` that rewrites it to the
O2S route `/api/v1/{organizationId}<o2sPath>` (organizationId = the selected organization). For a standard CRUD
resource one line does it all:

```ts
...crudRules("<resource>", "/<module-segment>/<thing-segment>", { label: "This <label>" }),
```

| Service calls | O2S receives |
|---|---|
| `GET /<resource>?page&limit&<filters>[&deletedOnly=true]` | `GET /paginated-list?pageNumber&pageSize&…` → `{ items, meta }` |
| `GET /<resource>/{id}` | `GET /{id}` |
| `POST /<resource>` | `POST /` |
| `PATCH /<resource>/{id}` | `GET /{id}`, merge, `PUT /{id}` (O2S replaces the whole record) |
| `DELETE /<resource>/{id}` | `DELETE /{id}` (soft delete) |
| `POST /<resource>/{id}/restore` | `POST /{id}/restore` |
| `DELETE /<resource>/{id}/permanent` | `DELETE /{id}/permanent` |
| `/<resource>/upload`, `/<resource>/template/upload` | **always an error** ("Excel upload is not available…") |

`crudRules` also adds the audit names the tables show (`created_at`, `updated_at`, `deleted_at`,
`created_by_user`, …) from O2S's `createdDate` / `createdBy` / `createdByName` etc. Numeric ids come back as strings.

## Before writing any code

Collect these. Read the backend slice first — most answers are there. Ask the user for anything still missing.

| Input | Where it comes from | Company example |
|---|---|---|
| **Thing** (singular / plural, Pascal + camel + kebab + human) | the user | `Company` / `Companies`, `company` / `companies`, `company`, "company" / "companies" |
| **Module + route** | the user, or the module the backend slice lives in | `app-config`, `/app-config/core/company` |
| **Sidebar group** | the existing groups of that module in `lib/module-navigation.ts` | App Config → Core |
| **Page title + eyebrow** | the user; title usually `<Thing> Setup` or `<Thing> Entry` | "Company Setup", "App configuration" |
| **Resource segment** | kebab-case code-crafter segment the service calls; usually the O2S thing segment | `company` |
| **O2S path** | `MapGroup(...)` in `O2S-backend/O2S/Endpoints/<Module>/<Thing>Endpoints.cs`, minus `/api/v{version}/{organizationId}` | `/configuration/company` |
| **O2S menu name** | `public const string menuName` on that endpoints class | `"Company"` |
| **Nav label / permission name** | the sidebar label; if it differs from the O2S menu name, it needs a `MENU_NAME_TO_O2S` entry | `"Company Setup"` → `"Company"` |
| **Fields** | `O2S-backend/O2S/Features/<Module>/<Thing>/Dto/<Thing>.Dto.cs` — name, kind (see table below), required? | `name`*, `displayName`*, `code`, `contact`, `email`, `address`, `remarks`, `isActive`, `imageId` |
| **Required fields** | `<Thing>.Validator.cs` (`NotEmpty()` rules) | `name`, `displayName` |
| **Filters** | properties of `<Thing>.Params.cs` — **only these** | `name`, `displayName`, `code`, `isActive` |
| **Table columns** | the user; default: identity column + 3–4 short fields + Status + Created + Updated (R27: who over when) + Actions | |
| **Lookups** | DTO properties named `<x>Id` pointing at another entity; their picker source is that entity's `/select-options` route or its existing frontend service | material → unit, material group |
| **Image?** | DTO has `imageId` | yes |

> **No backend slice yet?** Stop and say so. The backend is built with the `production-feature`
> skill in `O2S-backend`; this page needs its routes (`paginated-list`, `{id}`, POST, PUT, DELETE and
> `SoftDeleteRoutes.Map<…>` for the deleted list / restore / permanent delete).

> **Filters must exist in `<Thing>Params`.** The list handler forwards every non-empty query key to
> O2S; a key O2S does not bind is silently ignored, so the filter box appears to do nothing.
> Strings filter with case-insensitive *contains*, bools and numbers exactly.

### Field kinds

Every field appears in up to 6 places. Use the row for its kind:

| Kind | `<Thing>Record` | `<Thing>FormValues` / default | Edit-load (`rec` → form) | Payload (`build<Thing>Payload`) | Form control | Table cell |
|---|---|---|---|---|---|---|
| Required text | `x: string` | `string` / `""` | `rec.x ?? ""` | `values.x.trim()` + a check in `submitEditor` | `Input` + `FieldLabel required` | text |
| Optional text | `x?: string \| null` | `string` / `""` | `rec.x ?? ""` | `optionalString(values.x)` | `Input` (`type="email"` for email) | `x \|\| "-"` |
| Long text | `x?: string \| null` | `string` / `""` | `rec.x ?? ""` | `optionalString(values.x)` | `Textarea rows={4}` | usually not shown |
| Number | `x?: number \| null` | `string` / `""` | `rec.x != null ? String(rec.x) : ""` | `optionalNumber(values.x)` | `Input type="number" inputMode="decimal"` | number, right-aligned |
| Date | `x?: string \| null` | `string` / `""` (`yyyy-MM-dd`) | `rec.x?.slice(0, 10) ?? ""` | `optionalString(values.x)` | `AppDatePicker` | `formatDate(x)` |
| Active flag | `isActive?: boolean` | `boolean` / `true` | `rec.isActive !== false` | `values.isActive` | `Switch` in a bordered row | Status badge |
| Lookup | `xId?: string \| null` + `x?: { id, name } \| null` | `xId: string` / `""` | `rec.xId ?? ""` | `values.xId \|\| null` | `AppCombobox` + `AppListPageLink` after the label (R18) — see `references/add-ons.md` | `row.original.x?.name ?? "-"` |
| Image | `imageId?: string \| null` + `image?: FileSummary \| null` | `imageId: string` / `""` | `rec.imageId ?? ""` | `values.imageId \|\| null` | upload box — see `references/add-ons.md` | thumbnail in the identity column |

The field names on the screen are the **O2S DTO's camelCase names** (`displayName`, `isActive`, `unitId`).
Then `crudRules` needs no `fromO2s` / `toO2s` mapping. Only rename when an existing shared service forces it.

## Steps

Templates for every file are in **`references/templates.md`**; optional pieces (lookup combobox, image
upload, Excel upload) are in **`references/add-ons.md`**. Write each file from its template, replacing the
`__tokens__` and expanding the `FIELDS` markers using the field-kind table above.

1. **Types** — `features/<module>/<file>/<file>.types.ts`
2. **Service** — `features/<module>/<file>/<file>.service.ts`
3. **Active section** — `features/<module>/<file>/component/active-<file>-section.tsx`
4. **Deleted section** — `features/<module>/<file>/component/deleted-<file>-section.tsx`
5. **Form dialog** — `features/<module>/<file>/component/<file>-form-dialog.tsx`
6. **Workspace** — `features/<module>/<file>/<file>-workspace.tsx`
7. **Route** — `app/<route>/page.tsx` (a server component that only reads `NEXT_PUBLIC_API_URL` and renders the workspace)
8. **Adapter rule** — add `...crudRules("<resource>", "<o2sPath>", { label: "This <label>" }),` to the module's
   rule file: `lib/o2s/rules/configuration.ts` (App Config / IAM), `merchandising.ts` (uses the `MERCH`
   prefix constant), `hr.ts`, or `account.ts`. Put it next to its neighbours. **Skip only if a rule for that
   resource already exists** — grep `lib/o2s/rules` for the resource first.
9. **Sidebar** — add the item to the right group in `lib/module-navigation.ts`:
   ```ts
   { label: "<Title>", href: "<route>", permissionMenuName: "<Title>" },
   ```
   **Always set `permissionMenuName`.** An item without one is shown only to global admins
   (`filterSidebarItemsByPermissions` drops it for everyone else).
10. **Menu name** — if `<Title>` is not exactly the O2S `menuName`, add `"<Title>": "<O2S menuName>",`
    to `MENU_NAME_TO_O2S` in `lib/o2s/menus.ts`. Without it, non-admin users with the O2S permission
    still don't see the item.

## Rules (R1–R38) — one set for every page

Every CRUD page follows all of these, new or existing, on every request to create or modify it. The templates
already meet them; a page built another way is brought to them in the same change — see "Applying the rules".

**R1 — Shared components, never hand-written equivalents.**

| Part of the page | Shared component |
|---|---|
| Page header: eyebrow, title, description, badges, **Refresh** and **New** buttons | `ModulePageHeader` (`components/module-page-header.tsx`), which renders `AppRefreshButton` / `AppAddNewButton` |
| Table card: filters, desktop table, mobile cards, skeletons, pager (no header bar on the active section, R15) | `AppDataSection` (`components/app-data-section.tsx`) |
| Filter fields + **Reset** button | `AppDataFilterForm` (`components/app-data-filter-form.tsx`), passed as `AppDataSection`'s `filters`, with `debounceMs={FILTER_DEBOUNCE_MS}` |
| Selects, lookups | `AppSelect`, `AppCombobox` |
| Template download / upload dropdown (only when asked for, R4) | `AppBulkUploadMenu` (`components/app-bulk-upload-menu.tsx`) |
| A report's Export Excel / Print toolbar (R20) | `AppReportToolbar` (`components/app-report-toolbar.tsx`) |
| A report of one record on its own page (R36): fixed toolbar, paper, company heading, approval stamp, facts, signatures, footer; the body is the report's | `AppReportDocument` + `AppReportTotals` and the `APP_REPORT_*` table classes (`components/app-report-document.tsx`) |
| Dates (form fields, filters, grid cells) | `AppDatePicker` (`components/app-date-picker.tsx`) — never `<Input type="date">` |

`AppDatePicker` is shadcn's Date Picker (outline Button + Popover + Calendar, `captionLayout="dropdown"`): `value` /
`onValueChange` are `yyyy-MM-dd` strings (`""` = none), with `min` / `max`, `required` (no clearing), `readOnly`,
`disabled`, `placeholder`, and the classes the Input had. An optional date clears by clicking the selected day again or
with Backspace / Delete. Ref, `onKeyDown`, `onFocus` and `data-*` go to its Button, so in a keyboard grid widen the
handler types to `HTMLElement` and call `select()` only on real inputs.

A control the shared components lack goes in `ModulePageHeader`'s `actions` (R15), the template download / upload
dropdown in its `leadingActions`, before Refresh (R4); `AppDataSection`'s `headerActions` only on a section that keeps its header (the deleted one). No hand-written `<Card>` table sections, filter `<form>`s,
Search / Reset / New / Refresh `<Button>`s or mobile pagers. Live examples: Company and Designation sections.

**R1a — Filters apply on their own; no Search button; New only in the header** (active *and* deleted sections).
- Pass `debounceMs={FILTER_DEBOUNCE_MS}` (400 ms) and **no `onSubmit`** to `AppDataFilterForm`: a text filter
  applies once typing pauses; a **select** or **combobox** filter applies **at once** on selection (a
  combobox is a `kind: "custom"` field whose `onValueChange` calls `onFilterChange` directly — never debounce it).
- The filter row has only **Reset**, placed directly after the last filter (`AppDataFilterForm` left-aligns
  its button cell when there is no `onSubmit`; don't add `xl:col-span-*` to push it to the row's end).
  Don't pass `onCreate` / `createLabel` to `AppDataFilterForm` — the
  **New** button lives in `ModulePageHeader` only, so the active section takes no `onCreate` prop.
- The workspace's `onFilterChange` sets the filters **and resets that list to page 1** in one handler.
- On mobile the filter row starts collapsed behind a "Filters" bar: R17.
- A page that still passes `onSubmit` (a Search button) breaks R1a: it is fixed in the change that modifies it.

**R2 — No setState in effects (`react-hooks/set-state-in-effect`).** One effect loads the active and the
deleted page in parallel, keyed by `requestKey`; `loading` / `error` are derived from which key last
finished; a newer request cancels the older one's result. The form dialog is controlled
(`values` / `onValuesChange`) — no draft copied from props in an effect. Same for lookup selections.

**R3 — Filters only for `<Thing>Params` properties.** Read `O2S-backend/.../<Thing>.Params.cs`; a filter O2S
doesn't bind is silently ignored. Status filter values are `"true"` / `"false"`, `""` = all.

**R4 — No Excel upload / template download unless the user asks for it and the backend has those routes.**
It stays available as an on-demand feature: add-on C in `references/add-ons.md` has the full code. Under plain
`crudRules` the routes always error. When the user asks for it, the template download / upload dropdown goes in the **page header,
before Refresh** (`ModulePageHeader`'s `leadingActions`; the order is template dropdown, Refresh, `actions`, New): never in
`actions`, never in the table section (R15). It is the shared `AppBulkUploadMenu` (`components/app-bulk-upload-menu.tsx`), shown to
everyone who can view the page. Reference for the whole feature: `features/app-config/suppliers/` (2026-12-01).
When it is added, it follows add-on C's rules **U1–U15** on every page, all of them. In short: the API generates the `.xlsx`
template on each request (U7), an upload only adds (U8) and drops nothing silently (U9), rows are checked by the form's own
rules (U10), the dialog works on a copy of the file (U11), the dropdown is the shared one (U13), the report's tables have small corners (U15).
**Every signed-in user with access to the page (Read) downloads the template, uploads a file and verifies it; only an organization
admin (or a global admin) saves the uploaded file**, whatever menu grants others hold (U1; the API's `OrganizationAdminFilter`
enforces it, and there is no upload menu). Step 1 (**verify**) saves nothing; a failed verify opens the **upload report dialog**
(missing records with row numbers + cell errors) whose **quick add** buttons show only where the user has Create / Update on
**that record's own menu**; step 2 (**save**) re-verifies on the server. Anyone but an organization admin gets the **upload
access notice** instead of Save (add-on C, U2): "This upload file is OK, but only an organization admin can save it." (the
server's answer is a 403).

**R5 — Navigation is permission-aware.** The sidebar item has `permissionMenuName`; if it differs from the
O2S `menuName`, `MENU_NAME_TO_O2S` maps it. Without both, non-admins don't see the page.

**R6 — The resource has an adapter rule** (`crudRules(...)` in `lib/o2s/rules/<module>.ts`), with
`imageFields` / lookup `fromO2s` + `toO2s` where the record has an image or lookups.

**R7 — Data handling.** Ids are GUID strings (never `Number(id)`); payloads send `null`, not `undefined`, to
clear a lookup or image; display-only objects (`unit`, `image`) are never sent back.

**R8 — Page behaviour.**
- The service: every function takes `{ apiUrl, accessToken, organizationId?, … }`, builds the URL with
  `new URL(path, apiUrl)`, sends `Authorization: Bearer` + `x-organization-id`, goes through `readJsonResponse`.
- Auth: `access_token` read from `localStorage` per call; "session expired" / "unauthorized" (the adapter already
  tried a token refresh) or no stored token calls `endSession()` (`lib/auth-session.ts`, in `handleAuthFailure`): it
  clears the tokens and login cookies, remembers the page and goes to `/sign-in`, and after the next sign-in
  `resolveReturnPath` (`lib/return-path.ts`) opens that page again when the user may still open it. Never a
  hand-written `router.replace("/sign-in")`: it forgets the page, and with the `auth_session` cookie still set the
  middleware sends `/sign-in` on to the home page.
- Organization: reload on `SELECTED_ORGANIZATION_CHANGED_EVENT`; pass `organizationId: selectedOrganizationId || undefined`.
  The adapter always sends a call to the organization selected **now**; a call whose `organizationId` differs (state
  kept from before a switch) is refused with a 409 "The selected organization changed. Close this form and try
  again." A screen that works on an organization the user picks names it in its own rule's path / body / query.
- Any mutation calls `triggerRefresh()`. Feedback through `toast.success` / `toast.error` (`sonner`); form errors also inside the dialog.
- Delete is soft first (confirm dialog → amber "recently deleted" banner with Restore / Delete permanently);
  the deleted section offers the same two actions per row.
- Active list 10 per page, deleted list 5, page-size options `[5, 10, 25, 50]`.

**R9 — Structure and style.** Feature folder `features/<module>/<kebab-thing>/`, components in `component/`;
the route imports `<file>-workspace` (no `<file>.workspace.tsx` re-export). The page container around the
header and sections (also the skeleton's and the error state's) is `space-y-4 p-2 sm:p-3 lg:p-4` — not the
older `space-y-6 p-4 sm:p-6 lg:p-8`. Class strings inside cells, mobile
cards, empty states, the banner and dialogs as in the templates (`h-8 py-1` cells, `text-xs` cell text,
`rounded-xl` buttons). 2-space indent, no semicolons in new files; keep an existing file's indent.

**R10 — Lint-clean.** `npm run typecheck` passes and `npx eslint` on every new or touched file reports no
errors and no warnings — no unused variables, imports, helpers or props. An `<img>` for an O2S file URL
carries `// eslint-disable-next-line @next/next/no-img-element` with a reason.

**R11 — Every outbound call goes through the service and the O2S adapter** (the frontend side of the
backend's rule that every outbound HTTP call is a Refit client).
- Components, dialogs and the workspace never call `fetch` (nor axios or another HTTP client): they call the
  feature's `<file>.service.ts` (or a shared `*-api.ts` helper), which calls `${apiUrl}/api/v1/...` as in R8 and
  so passes through `lib/o2s/adapter.ts` and its rule (R6).
- The browser calls only the O2S API. A third-party service (exchange rates, AI, a vendor, maps, …) is called by
  the backend through its own Refit client (`O2S-backend` CLAUDE.md, "Every outbound HTTP call goes through
  Refit"), behind an O2S endpoint the page calls; never from the page, and never with a key in `NEXT_PUBLIC_*`.
  No such endpoint yet → add it to the backend first (its `production-feature` skill), then the adapter rule.
- What the user sees of a failure is the adapter's `message` (`toast.error(...)`, the dialog's error): never the
  raw response text. The adapter already turns an HTML answer (the deploy's `app_offline.htm`, IIS error pages)
  or no answer at all into a plain sentence; don't read `response.text()` into a toast to get around it.

**R12 — Toast placement: a success at the bottom middle; errors and every other toast at the top middle.** Set
2026-12-17 at the user's request (before: errors / warnings top middle, the rest bottom right).
- A success (`toast.success(...)`) shows at the **bottom middle**. A failure the user must notice
  (`toast.error(...)`), a caution (`toast.warning(...)`), an info note, a loading toast and a plain `toast(...)` show at
  the **top middle**.
- This is set once in `components/ui/sonner.tsx` (the `Toaster` defaults to top center; `toast.success` defaults to
  bottom center) for every `import { toast } from "sonner"`, so a page passes **no `position`**. Never report an error
  with `toast.success` to change where it shows, and never pass `position` to move a toast against this rule.
- Don't add a second `<Toaster>`; the one in `app/layout.tsx` takes no `position` prop.

**R13 — Compact page header and table cards.** The spacing lives in the shared components, so every page gets
it by using them as they are (R1).
- **Page header** (`ModulePageHeader`): title, eyebrow and badges share one line, with
  `leadingActions` (the template dropdown, R4) / Refresh / `actions` / New on the right. The description is one line, cut off with `truncate` (the full text shows on hover), so keep it to
  one short sentence such as "Create, review, and maintain <label> records." Pass no second description line,
  extra wrapper `<Card>` or padding classes.
- **Every page's description says whose records it shows** (2026-12-30, the user's request): "Company wise · ", "Organization wise · ", "All organizations · " or
  "Only yours · " in bold before the text. `ModulePageHeader` renders it (`components/page-scope-note.tsx`) from the page's path in `lib/page-scope.ts`: a page
  not listed there is organization wise, so **a new company-wise or global page adds its path**. A page with a hero of its own puts `<PageScopeNote />` first in
  its description; never write the words into `description`.
- **Table card** (`AppDataSection`): the card has no padding of its own (`gap-0 py-0`). Its header bar is
  `px-3 py-2` with a `text-sm` title, the filter row `px-3 py-2`, and the pager under the table (`AppDataTable`)
  `px-3 py-2`. A page doesn't override any of these.
- **No `description` on `AppDataSection`** for the page summary: "Showing x–y of n" goes to `pageSummary` only,
  and the pager under the table already shows it. Pass a `description` only for a note the table can't show
  elsewhere; it's cut to one line too.
- **Header badges**: the deleted section's only badge is "N deleted" (`w-fit rounded-full px-2.5 py-0.5 text-[11px]`).
  No "Page X of Y" or "N active filters" badge anywhere — not in a section, not in the page header (the pager shows the
  page; the filter row shows the filters). The active section has no header at all (R15).
- **The workspace skeleton's header card** matches the compact header: `CardContent className="px-3 py-2 sm:px-4"`
  with a `h-6 w-56` title bar and a `h-4 max-w-md` description bar, not the old `p-6 sm:p-8` / `h-10` bars.
- **Filter row lines up**: every filter control and the Reset button are `h-7`, and Reset's bottom edge is level
  with the inputs' bottom edges. `AppDataFilterForm` makes its labels and text inputs `block` for this (an inline
  `<input>` leaves descender space under it, which pushes Reset a few px lower). A `kind: "custom"` control
  (`AppCombobox`, `AppDatePicker`) must also be block-level / flex and `h-7`; no wrapper that adds margin or height.

**R14 — The deleted section is collapsible and starts collapsed.** Pass `collapsible` and `defaultCollapsed` to the
deleted section's `AppDataSection`. Its header then shows a chevron button on the right (`ChevronDown`, rotates
when open, `aria-expanded`); clicking anywhere on the header or the chevron opens / closes the filters and table.
- The header (title and the "N deleted" badge) stays visible while collapsed, so the count is seen
  without opening it. Keep loading the deleted page as R2 says — don't skip the request while collapsed.
- The open / closed state lives inside `AppDataSection` (`useState`), not in the workspace; no prop from the page
  controls it, and nothing opens it from an effect (R2).
- `headerActions` clicks don't toggle the section (`AppDataSection` stops their propagation).
- The active section is never collapsible.

**R15 — The active table section has no header bar; no Page / active-filter badges; its dropdowns live in the page header.**
- Give the active section's `AppDataSection` **no `title`** (and no `headerBadges`, `headerActions`, `description` or
  `collapsible`): without a title it renders no header bar, so the card starts with the filter row.
- The page header's badges are Total / Active / Deleted (+ "Recently deleted"). The old table badges "Page X of Y" and
  "N active filters" are **not** moved there: they are dropped (the pager and the filter row already show both).
- Any dropdown or button that sat in the table header ("N selected" + Clear / Delete, Rerun, Export, …) goes into
  `ModulePageHeader`'s `actions` (shown between Refresh and New); a template download / upload menu goes into its
  `leadingActions` (shown before Refresh, R4). Its state (e.g. the selected
  rows) moves up to the workspace, or the section gets it as a prop.
- The deleted section keeps its header (title, "N deleted", chevron): R14 needs it to collapse.
- Row menus (the `…` per row) stay in the row.

**R16 — Dialogs: capped height on mobile (entry / edit forms 95%, the rest 90%); full-size footer buttons on mobile, compact on desktop.**
- An **entry / edit (Add new) form dialog** is at most **95% of the screen height on mobile**: `max-h-[95dvh]` below
  `sm`, its desktop cap after `sm:` (`max-h-[95dvh] sm:max-h-[calc(100vh-2rem)]` on the `<form>` inside
  `DialogContent`). **Every other** dialog (details, confirmations, pickers) is at most 90%: `max-h-[90dvh]`. Use
  `dvh`, not `vh` (the phone's address bar).
- Never `h-[100dvh]` / `max-h-[100dvh]` full-screen sheets on mobile: a big editor (Job, Style, Employee, …) is a
  centered 95% dialog too — `DialogContent` without `left-0 top-0 translate-x-0 translate-y-0 rounded-none`, with
  `h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] rounded-xl` before its `sm:` classes, and
  nothing inside it sized with `w-screen` / `100vw`.
- Header and footer stay put; only the body scrolls: `DialogContent` gets `overflow-hidden p-0`, the form is
  `flex flex-col` with the cap above, the body is `<ScrollArea className="min-h-0 flex-1">`, the footer sits in its own
  bordered `div` under it.
- Header and footer bars are compact: the header bar `border-b … py-1 pl-6 pr-10` (`pr-10` keeps the title clear of
  the close ✕) with `<DialogHeader className="gap-0.5">` and an error box `mt-2` under it; the footer bar
  `border-t … px-6 py-2` — not the older `px-6 pb-4 pt-6` / `px-6 py-4`.
- The footer's Save and Cancel are full-size buttons **on mobile only**; from `sm` up they go back to the compact
  default `Button` size (`h-7`, `px-2`, `text-xs`), as before 2026-11-27. Cancel
  `className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"`, Save
  `className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"` (the spinner
  `size-4 sm:size-3.5`). `DialogFooter` stacks them full width on mobile (Save on top) and puts them on the right on
  desktop.
- Reference: `features/app-config/company/component/company-form-dialog.tsx` (2026-11-28).
- **On mobile a dialog's description starts as one line with "Show more"** (2026-12-17, the user's request): the shared
  `DialogDescription` (`components/ui/dialog.tsx`) clamps itself to one line below `sm` and shows a "Show more" / "Show
  less" toggle under it while the text is cut (a page's own `truncate` included); from `sm` up it shows as before and the
  toggle is hidden. A page passes nothing for it and never builds its own toggle.

**R17 — On mobile the filters start collapsed behind a "Filters" bar with a down arrow.**
- Below `sm`, the filter row (active *and* deleted sections) shows only a full-width "Filters" bar with a
  `ChevronDown` on its right; the fields and Reset are hidden. Tapping the bar opens them and the chevron turns up
  (`rotate-180`, `aria-expanded` / `aria-controls` on the bar); tapping again closes them.
- From `sm` up the bar is hidden (`sm:hidden`) and the filters always show, laid out as R1a / R13 say.
- `AppDataFilterForm` (`components/app-data-filter-form.tsx`) does all of this: the open state is its own
  `useState(false)`, so every page starts collapsed on mobile. A page passes nothing for it, never wraps the filters
  in a toggle of its own, never opens it from an effect (R2), and never puts filters outside `AppDataFilterForm`
  (R1), or they would not collapse.
- Reference: `components/app-data-filter-form.tsx` (2026-11-27).

**R18 — Every combobox in an entry / edit form has a link icon after its label that opens that list's page in a new tab.**
- Each lookup `AppCombobox` in a form dialog gets the shared `AppListPageLink` (`components/app-list-page-link.tsx`:
  lucide `ExternalLink`, `size-3.5`, muted, `target="_blank"` + `rel="noopener noreferrer"`, title / aria-label
  "Open the <label> list in a new tab") **right after the label text** (after the required `*`), the two in one row:
  ```tsx
  <div className="flex items-center gap-1">
    <FieldLabel>Unit</FieldLabel>
    <AppListPageLink href="/app-config/data/units" label="unit" />
  </div>
  ```
- `href` is the looked-up entity's list (index) page: its route in `lib/module-navigation.ts`. The link sits beside
  the `<label>`, never inside it, and is a plain `<a>` (no `router.push`, no `window.open`): the form stays open and
  its values are kept. It shows whether or not the field is disabled; the opened page applies its own permissions.
- A form whose labels are `text-xs` (the merchandising editors: Job, Style, Order Placement, GMT costing / budget /
  booking) passes `className="size-3.5 [&>svg]:size-3"` so the icon matches the smaller text. A label that sits to
  the left of its combobox in one row (TNA's Buyer / Job) gets the link right after `</label>`, with `className="mr-1"`.
- A lookup with no list page in the frontend gets no icon (today: Employee's Gender, TNA's Task, which is kept in the TNA page's own task dialog). GMT costing's Technical Sheet
  picker is hidden; if it is shown again it links to `/merchandising/masters/technical-sheets`. Nor do filter-row comboboxes
  (`AppDataFilterForm`, workspace filters) or a combobox in a grid cell, which has no label of its own.
- Never a hand-written icon link: always `AppListPageLink` (R1).
- Coming back from that tab, the combobox shows what was added there: `AppCombobox` marks its options stale when the
  tab becomes visible / the window gets focus again, and the next open loads them again (a search typed then is
  reloaded too, and the first page once it is cleared). A page needs nothing for it; its `loadItems` must not cache.
- Reference: `features/app-config/materials/component/material-form-dialog.tsx` (unit, material group; 2026-12-01).

**R19 — Excel export of a list: on request, from the API, the list's own filters.** A list page gets an Export
button only when the user asks for one (unlike R20, where a report always has it). Reference: Job Entry (2026-12-03).
- **API first** (`production-feature` in `O2S-backend`): `GET .../<thing>/export`, `[AsParameters] <Thing>Params`,
  `PermissionFilter(menuName, CrudOperations.Read)`, the route's organization as the list's, and the selected company
  (`CompanyScope.Of(http)`) on a company-based screen, as the list. The filters are **the list's own**: move the
  paginated list's filter building into one static `<Thing>ListFilter.Build(p)` that both handlers call, so the two
  can never disagree. A row per record, or per detail line for a master / detail record (the master's columns
  repeated; a master without lines is one row with the line columns empty); a filter on a detail column (a PO number)
  keeps only the matching lines. Columns have the screen's labels, names instead of ids, real numbers and dates (no
  formatted text), in the screen's order. The file is `ReportFiles.Excel(sheet, rows, fileName)` (`Lib/ReportFiles.cs`,
  ClosedXML; several sheets: `ReportFiles.Excel([(name, rows), …], fileName)`). Nothing matches, or more rows than a
  cap (Job: 100 000 lines): an `ArgumentException` → 400 with a sentence that says what to do.
- **Adapter rule** (R6): `{ methods: ["GET"], match: /^\/api\/v1\/<resource>\/export$/, to: …/export, query: <the
  list's queryNames renames>, file: true }`, beside the resource's other rules.
- **Service** (R8, R11): `download<Things>Export({ apiUrl, accessToken, filters, organizationId })` builds the URL with
  the list's own `appendFilterParams`, sends `cache: "no-store"`, treats a JSON answer as the failure it is
  (`readJsonResponse` throws its message) and returns the `Blob`.
- **Workspace**: an **Export** `AppActionButton` (R35; `icon={<Download />}`, `loading` while it runs) in
  `ModulePageHeader`'s `actions` (R15), exporting **the active list's current filters**; the file is named by the page
  (`<things>-yyyy-MM-dd.xlsx`, the device's date), because a cross-origin answer's `Content-Disposition` is not readable
  (the API sends no `Access-Control-Expose-Headers`). `toast.success` when saved, the API's message on failure (R12).
- Deleted rows are not exported. Say in the summary what the file holds (rows, columns, which filters apply).

**R20 — Every report has Export Excel and Print in a sticky toolbar.** A report is any screen or dialog that shows
computed, read-only data rather than records to edit: today the TNA Report page, HR Reports and Job Entry's PO
Summary dialog, and every report added later. All of them, new or existing, always — not only on request. Not a home page: the Merchandising
home's Overview has no such bar (the user's choice, 2026-12-24).
- **One shared toolbar**: `AppReportToolbar` (`components/app-report-toolbar.tsx`; never a hand-written one, R1):
  `summary` (left: what is shown — "3 POs · 5 jobs · 42 lines", or what to do first), **Export Excel**
  (`onExportExcel`, `exporting`), **Print** (`onPrint`, default `window.print()`), `disabled` while there is nothing to
  export or print (no search yet, no rows, loading), and `children` for the report's other actions after Print (PDF,
  Email draft — in a "More" dropdown when there are several).
- **Sticky**: on a page it is the first child of the report's scroll area (`sticky top-0 z-20` is built in), so it stays
  at the top while the report scrolls; in a dialog it is its own row between the search / filters and the scrolling
  body (`grid-rows-[auto_auto_auto_minmax(0,1fr)_auto]`), so it never scrolls away. It is `print:hidden`.
- **Export Excel is a real .xlsx from the API** (`ReportFiles.Excel`, or ClosedXML for a laid-out report as
  `Tna.ReportExcel.cs`), never an HTML table saved as `.xls` (Excel warns that the format does not match), and holds
  exactly what the report shows: the same query (the backend handler calls the report's own query, e.g.
  `GetJobPoSummaryQuery`, `GetTnaReportQuery`) — every row, not only the page on screen. A report with a PDF keeps it
  beside Excel in `children`.
- **Print** prints only the report: its printable part carries `app-print-area` (rules in `app/globals.css`: everything
  that neither holds the area nor is inside it is not printed, so no blank pages; the elements around it lose their fixed
  heights, scrolling, transforms and dialog centring, and its own scroll areas open up, so a long report runs over as
  many pages as it needs, inside a dialog too; one `app-print-area` per screen). Things that only make sense on screen (filters, the dialog footer, row menus) are
  `print:hidden`; a title the screen shows elsewhere gets a `hidden print:block` heading inside the area. A wide
  report adds `@page { size: landscape }` in its own print style. A paged preview prints the page shown, and the
  toolbar's summary says so ("Print prints this page; Export Excel has every row").
- **How the body looks** (heading with the company, ruled table, totals, signatures) and where a report of one record opens (a new blank tab): R36.
- References: `features/merchandising/jobs/component/job-po-summary-dialog.tsx` (dialog),
  `features/merchandising/tna/tna-report-workspace.tsx` (page, with PDF and Email in "More"),
  `features/hr-payroll/reports/reports-workspace.tsx` (paged preview) — all 2026-12-03.

**R21 — Every Save button carries the save icon, in create and in update mode.** The entry / edit form dialog's submit
button (and any other button that saves a record: a dialog's "Save", "Save changes", "Save access", "Create user",
an upload's "Save suppliers") shows lucide **`FileText`** before its label, sized as its spinner, and swaps to the
`Loader2` spinner while saving — never `null`, never another icon (`Save`, `Plus`, `Check`):
```tsx
{submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
{mode === "create" ? "Save <label>" : "Save changes"}
```
- The same icon whatever the label: "Save <label>" when creating, "Save changes" / "Update" when editing.
- A button that only shows a done state ("Saved") shows its `Check` instead of the icon, never both.
- Not on buttons that do something else: Cancel, Search, Apply, a quick add's "Add" / "Activate".
- Reference: `features/merchandising/gmt-costing/component/gmt-costing-form-dialog.tsx` (2026-12-03).

**R22 — Big editors are compact: small section headers, tight field rows, row actions narrow and pinned.** A big
entry / edit dialog built from section cards (Job, Order Placement, Style, GMT costing / budget / booking, and every
new one) spends its height on fields, not on headers and gaps. Set 2026-12-03 at the user's request.
- **Section cards come from `components/app-form-section.ts`** (R1; never hand-written equivalents):
  `APP_FORM_SECTION_CARD_CLASS` on the `Card`, `APP_FORM_SECTION_HEADER_CLASS` on its `CardHeader` (or
  `APP_FORM_SECTION_HEADER_BORDERED_CLASS` for a header with a line under it), `APP_FORM_SECTION_BODY_CLASS` on a plain
  body. The card class carries `gap-0 py-0`: the shared `Card`'s own `gap-4 py-4` would add 16px above the title and
  16px under the header. Never `pt-3 pb-2` / `py-2.5` headers, never a card without `gap-0 py-0`.
- **One header row: the title on the left, the section's buttons level with it on the right** (`flex-wrap`, so on a
  phone they wrap under the title). The Calculation / settings popover, Export, template / upload menu, AI Assist,
  Add row … of a section live there, not in the dialog's top bar. When the user asks, a lower section's buttons move
  up to the first section's header (Job: PO Summary, AI Assist, the template / upload menu and, edit mode only,
  Export are in Basic Info's header).
- **Every section-header button has one size, GMT costing's Add row / Bulk actions** (set 2026-12-03 at the user's
  request): `variant="outline" size="sm"` (h-6, px-2, text-xs) with `className={APP_FORM_SECTION_BUTTON_CLASS}`
  (`rounded-lg`, from `components/app-form-section.ts`) and a `size-3` icon (its `Loader2` too), at every width — not
  full-width on mobile, never `h-7` / `h-8` / the default size. A colour may be added (Job's blue), never another size.
  The template / upload menu in a section header is `<AppBulkUploadMenu compact … />` (an h-6 `rounded-lg` trigger
  with a `size-3` icon; `triggerClassName` for the colour).
- **Add row sits in the header of the section whose rows it adds** (GMT costing's Details, Job's PO Details), not in
  another section's header, even when that section's other buttons moved up.
- **Basic Info is a tight grid**: `gap-x-3 gap-y-1.5`, each field `min-w-0 space-y-0.5` (label right on its input),
  every input `h-7` (read-only totals too). No extra line under a field repeating what it holds (a style's name under
  Style), no field the user said to hide (GMT costing's Technical Sheet and FOB).
- **Row actions are narrow and pinned**: a grid's or list table's `…` column has no heading text (`sr-only`
  "Actions"), is as narrow as its button (`w-8 px-0.5` in a grid), and is pinned to the right at every width
  (`sticky right-0 z-10` + the row background + `border-l`). The identity column (Cost Name, Style) is not pinned
  unless the user asks.
- **Rows the user orders by hand are dragged by a grip in the SL column**: `components/app-row-reorder.tsx`
  (`useRowReorder` + `AppRowDragHandle` + `moveItem`; pointer events, so mouse, touch and the arrow keys all work; the
  grip is hidden read-only). The order is the saved order: the backend keeps child rows in the order sent. GMT costing's
  details, other cost and commission use it (Job and TNA still have their own HTML5 drag, which touch cannot use).
- **A lookup column or field links to its list page** (`AppListPageLink`, opens a new tab) so a missing record can be
  added without leaving the form: GMT costing's GMT Parts column, Item-wise Supplier's Suppliers column.
- **Related small tables sit side by side on wide screens** when the user asks (GMT costing: Other Cost and
  Commission from `xl`), with their columns narrowed so each fits half the width.
- References: `components/app-form-section.ts`, `features/merchandising/gmt-costing/component/gmt-costing-form-dialog.tsx`,
  `features/merchandising/jobs/component/job-form-dialog.tsx` (2026-12-03).

**R23 — What a page remembers lives in the database, read with React Query — never in localStorage.** A page's
settings (GMT costing's Calculation popover, a default, a toggle that changes how the page works) are page settings:
key / value rows in `SUP_PAGE_CONFIGURATION_INFO` (backend `/{organizationId}/support/page-configuration`, columns key,
value, userId, companyId). Set 2026-12-03 at the user's request.
- Read and save them through `lib/page-configuration.ts` (`usePageConfiguration(ctx, "<page>.")`,
  `useSavePageConfiguration`); the page's own file turns the text values into its types with defaults for missing
  keys (model: `features/merchandising/gmt-costing/gmt-costing.settings.ts`, `useGmtCostingSettings`). Keys are
  `<pageKey>.<setting>` in camelCase; a flag is "true" / "false".
- The backend answers one value per key, the most specific row: the user in the selected company > the user > the
  company > the organization. A page saves the caller's own rows (`scope: "user"`); rows for everyone, a company or
  another user are the organization admins'.
- Wait for the settings before working out data that depends on them (the GMT costing editor's skeleton shows until
  they are read, then loads the costing); a failed read falls back to the defaults with one toast.
- A text setting saves on blur / Enter, never on every key. `localStorage` stays for per-browser conveniences only
  (the selected organization / company, a session token, a collapsed panel).

**R24 — Editable grids are driven from the keyboard: Enter / Shift+Enter move down / up a row, Tab / Shift+Tab
across a column.** Every table whose cells are inputs (a dialog's detail rows: Job's PO Details, GMT costing's
Details / Other Cost / Commission / GMT Wastage / Price, the "Add by style" sizes, and every new one) uses
`components/app-grid-keyboard.ts`. Set 2026-12-03 at the user's request.
- **Enter** = the same column, next row; **Shift+Enter** = the same column, previous row; **Tab** = the next cell
  (the row's next column, after the last one the next row's first); **Shift+Tab** = the previous cell. Enter never
  submits the form from a cell, even on the last row; Tab past the grid's last cell (Shift+Tab before its first) leaves
  the grid as the browser would.
- Spread `appGridCell("<grid id>", rowIndex, columnIndex)` on each cell's focusable control: an `Input` /
  `Textarea` / `AppDatePicker` gets it as props, an `AppCombobox` as `inputProps={appGridCell(...)}`, a cell component
  as a `gridCell` prop (GMT's `NumInput`, `LookupCombobox`, `TextCell`). Columns are numbered left to right from 0
  over the editable cells only. The desktop table and the mobile cards of the same rows share one grid id (only the
  visible cell is focused).
- **Only value cells join the grid**: inputs, comboboxes, date pickers. Read-only / computed cells (Total FOB, a
  calculated qty), disabled cells, checkboxes and buttons (a group picker, Cost..., row actions) get no attributes and
  are skipped, so Enter on a button still presses it. A cell that turns read-only leaves the grid on its own
  (`NumInput` adds `gridCell` only while it has `onValueChange`).
- An open combobox list keeps Enter (pick the option) and Tab; Ctrl / Cmd / Alt combinations are left alone (AI
  Assist's Ctrl+D fill down). No hand-written per-column `data-*` focus attributes and `onKeyDown` handlers.
- **Detail rows can be duplicated and bulk edited** when the user asks: a row's Duplicate (a copy below it, a new
  client id), and row checkboxes with a "N rows selected" bar above the grid (Change PO number / delivery date …,
  Duplicate, Remove, Clear) in R22's header-button size. Reference: Job's PO Details (2026-12-03).
- References: `components/app-grid-keyboard.ts`, `features/merchandising/jobs/component/job-form-dialog.tsx`,
  `features/merchandising/gmt-costing/component/gmt-details-grid.tsx`, `gmt-costing-sections.tsx`.

**R25 — Every page and dialog works from phone width up.** Set 2026-12-04 at the user's request ("page must be
responsive"). R16 (dialog heights), R17 (filters on mobile) and R22 (header buttons wrap) are parts of it; this rule
covers the rest, for every page, dialog and section, new or existing.
- **No sideways page scroll at 360px**: the page and every dialog fit the screen width. Content narrows, wraps or
  stacks; only a wide table or grid scrolls sideways, inside its own card (Pitfalls, "A table wider than the card":
  fixed column widths + `[contain:inline-size]`).
- **A `ScrollArea` around a dialog's or page's body is a block of its width**: Radix wraps the content in a
  `display: table; min-width: 100%` div that grows to the widest child (a tab row, a long line, a grid), which pushes
  the body past the dialog, clips it and stops inner `overflow-x` rows from scrolling. Always:
  ```tsx
  <ScrollArea
    className="min-h-0 w-full min-w-0 max-w-full flex-1"
    viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
  >
  ```
  Only a `ScrollArea` meant to scroll sideways (a tab or chip row, below) keeps Radix's table wrapper.
- **Field grids stack on a phone**: one column below `sm` / `md`, two or more from there (`grid gap-… sm:grid-cols-2`,
  `md:grid-cols-…`), never a fixed `grid-cols-2+` without a breakpoint. Every field, grid item and flex child that
  holds text or an input is `min-w-0`, so a long value or label can't widen its column; long words `break-words` /
  `truncate`.
- **Tab, chip and button rows that may overflow scroll sideways in the shadcn `ScrollArea`**, never with the browser's
  scrollbar (`overflow-x-auto`): `<ScrollArea type="auto" className="w-full">` → `<div className="flex w-max gap-1 pb-3">`
  … `</div>` + `<ScrollBar orientation="horizontal" />`; a clicked tab calls
  `scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" })` so it slides fully into view without
  moving the form. A short row that always fits wraps (`flex-wrap`) instead.
- **No viewport or fixed widths inside a dialog**: no `w-screen` / `100vw` (the dialog's own
  `w-[calc(100vw-1rem)]` excepted), no fixed pixel widths outside table columns and image boxes; use `w-full`,
  `max-w-*` and `sm:` / `md:` widths.
- **Labels sit right on their inputs (big editors and every form, as R22)**: each field `min-w-0 space-y-0.5` with a
  **block** label (`block text-sm font-medium`, or the label + `AppListPageLink` in a `flex items-center gap-1` row).
  An inline `<label>` takes no `space-y` gap, so fields side by side would sit at different heights.
- **Pop-ups are touch size on a phone**: `AppDatePicker`'s calendar has 36px day cells and `text-sm` below `sm`,
  24px cells from `sm` up (set in `components/app-date-picker.tsx`, 2026-12-04); a page never passes a smaller
  `--cell-size` or text size to it.
- **Toolbars and headers wrap**: a row of a title + buttons is `flex flex-wrap items-center justify-between gap-2`;
  buttons are full width on a phone only where R16 says so (dialog footers).
- **Check it** at 360px, 768px and desktop width when the user asks for a screenshot (the `dev-server` skill); without
  one, say in the summary that the layout was not looked at.
- References: `features/hr-payroll/employee/component/employee-form-dialog.tsx` (body `ScrollArea`, field gaps) and
  `employee-extended-profile-sections.tsx` (tab row), 2026-12-04; `features/merchandising/jobs/component/job-form-dialog.tsx`.

**R26 — One combobox dropdown look on every page: no header, small corners, the shared background.** Set 2026-12-04
at the user's request ("all page will follow this style"), from the Employee entry dialog. Every `AppCombobox` (form
dialogs, filter rows, grid cells, pickers), new or existing.
- **The look lives in `AppCombobox`**: `APP_COMBOBOX_CONTENT_CLASS` (`components/app-combobox.tsx`) is applied to
  every dropdown by default, so a page gets it by passing **nothing**:
  - **Background**: `bg-white/95` in light, `dark:bg-slate-950/95` in dark, with `backdrop-blur` — the list is this
    near-opaque white / slate-950 panel, never `bg-popover`, a tinted, transparent or page-specific colour.
  - **Corners**: `rounded-lg` (small) — never `rounded-xl` / `rounded-2xl` / `rounded-3xl`.
  - **Edge**: `border border-slate-200` (`dark:border-white/10`), `ring-1 ring-slate-950/5`, the soft shadow
    `shadow-[0_18px_45px_rgba(15,23,42,0.14)]` (`dark:shadow-[0_18px_45px_rgba(0,0,0,0.38)]`).
- **No header in the list**: never pass `header` to `AppCombobox` (no title / "Search and select …" block above the
  options); the field's label already names it, and the search box is the input itself. Remove any `header` (and
  its helper component, R10) when the page is touched.
- **No page-level copy of the look**: no `COMBOBOX_CONTENT_CLASS` / `COMBO_CONTENT_CLASS` constant with its own
  corners, colours or shadow, and no `contentClassName` that changes the background, corners, border or shadow.
  `contentClassName` is only for sizing (a wider list: `min-w-72`, `w-(--anchor-width)`); an old
  `contentClassName="rounded-lg"` is harmless and dropped when the page is touched. GMT's `COMBO_CONTENT_CLASS`
  (`gmt-ui.tsx`) now *is* `APP_COMBOBOX_CONTENT_CLASS`.
- **Options** keep `AppCombobox`'s item style (`px-3 py-2 text-xs font-medium`); `itemClassName` only for a
  grid cell's tighter rows.
- Reference: `features/hr-payroll/employee/component/employee-form-dialog.tsx` (Company, Designation, Department,
  Gender), 2026-12-04.

**R27 — Every index table has a Created and an Updated column: who on top, when (with its time) under it.** Set
2026-12-04 at the user's request (first as four columns, then, the same day, as two). Every page's list table — the
active section **and** the deleted section — new or existing.
- **Two columns, from the shared helper** (`components/app-audit-columns.tsx`, R1; never hand-written):
  `...appAuditColumns<<Thing>Record>()` after the record's own columns (and Status), before Actions; in the deleted
  section before its **Deleted At** column. Headers are exactly **"Created"** and **"Updated"**; never separate
  "Created By" / "Created At" / "Updated By" / "Updated At" columns. Spread `APP_AUDIT_COLUMN_CLASS_NAMES` into
  `columnClassNames`.
- **One cell, two lines**: **Created** shows Created By (the user's name, `text-xs font-medium`) and under it Created
  At (date and time, `text-[11px]` muted); **Updated** the same with Updated By over Updated At.
- **Mobile cards show them too**: `<AppAuditLines record={…} />` in `renderMobileItem` ("Created: name · date time",
  "Updated: name · date time"; the deleted card adds "Deleted At: …").
- **Dates with time**: Created At, Updated At, Deleted At — and any other date-time an index table shows — go through
  `formatAuditDateTime` ("Dec 4, 2026, 10:35 AM", the device's time zone); never a date without its time, never a
  page-local `formatDate`. A field that is only a day by nature (a delivery date, a date of birth, a joining date)
  stays a day.
- **Names, not ids**: the user's name (`created_by_user.name` from `crudRules`' `withAuditNames`, or O2S's
  `createdByName` on a screen with its own routes); "-" when there is none (a record never edited shows "-" / "-" in
  Updated, not "Not edited yet"). If the API sends no name (only an id), add the name to the backend DTO
  (`createdByName` / `updatedByName` from the user's navigation) — never show a GUID.
- **Shared HR table**: `HrRecordsSection` adds the two columns itself (before an `actions` column, else at the end); an HR page passes nothing for them.
- **No old columns**: a page's own "Created" / "Updated" / "Created By" … columns are replaced by the helper's, not
  kept beside them.
- The cells wrap (`wrap-break-word`), so the columns fit the `table-fixed` table without widening the page (R25).
- Reference: `features/app-config/company/component/active-company-section.tsx` and `deleted-company-section.tsx`
  (2026-12-04); the templates use the helper.

**R28 — Every table column can be resized: every table inside a page, no exceptions.** Set 2026-12-04 at the user's
request; restated 2026-12-05 ("all table inside page should have column resize option"). Every table on every page —
the index tables (active and deleted sections), and every table inside the page, its dialogs, editors, grids, reports,
upload reports, detail / summary / history tables and pickers — new or existing: the user drags a column's right edge
to make it wider or narrower.
- **What counts as a table**: anything rendered as rows and columns with a header row (`AppDataTable`, `<table>`,
  shadcn `<Table>`, a CSS grid laid out as a table). Editable or read-only, big or a three-row summary, on a page or in
  a dialog: each one resizes. Only a mobile card list (no columns) is not a table.
- **When a page is touched, every table in it is brought to R28** in the same change ("Applying the rules"), not only
  the table the request was about; a table that still can't resize is listed as a break in the page's report.
- **Index tables get it from the shared table** (R1): `AppDataSection` → `AppDataTable` has `enableColumnResizing`
  on by default, with a drag handle on each header, a min / max width, and the widths kept per page and column set
  in `localStorage` (`app-data-table:column-widths:…`). Never pass `enableColumnResizing={false}`.
- **Only `select` / `selection` / `actions` stay fixed** (`DEFAULT_NON_RESIZABLE_COLUMN_IDS`): a checkbox or the
  row's action menu has nothing to widen. Don't add other ids to `nonResizableColumnIds`.
- **Other tables use the shared table too**: a list or read-only grid in a dialog or a report is an `AppDataTable`
  (it resizes); a new hand-written `<table>` / shadcn `<Table>` without resize handles is never added. A table that must
  stay hand-written — an editable entry grid (keyboard grids such as GMT costing / budget details, Job's PO Details), or
  an existing read-only table whose layout `AppDataTable` cannot give (grouped headers, a report laid out for print) —
  gets the same handle from
  `components/app-grid-column-resize.tsx` (R1; never a hand-written one). The usual way: `<AppGridTable
  gridId="<grid id>" columns={COLUMNS}>` instead of `<table>` (it is `table-fixed`, sized by a `<colgroup>`, cuts a
  narrowed header with "…" and wraps long words in cells) and `<AppGridTh column="<id>">` instead of each `<th>`;
  `COLUMNS` is an `AppGridColumn[]` with each column's id and default width in px, in the header's order
  (`resizable: false` for a toggle / checkbox / the row actions); drop the cells' old `w-*` / `min-w-*` classes. A
  two-row header (GMT details' F. Req. Qty over Pcs / Dzn) lists the leaf columns; the `colSpan` group cells stay plain
  `<th>`. Columns built from data (a column per size, per task) are built in the list the same way. The hook itself
  (`useAppGridColumnWidths(id, COLUMNS)` → `tableStyle`, `colGroup`, `handle(id)`, `width(id)`) is for tables that share
  one set of widths (the TNA report: a table per TNA, one hook in the workspace). Widths are kept per grid id in
  `localStorage` (`app-grid:column-widths:v1:…`); double-click a handle for the default width. Never a grid whose
  columns can't be widened.
- **No switch-off**: `enableColumnResizing={false}` and a hand-written table without handles are R28 breaks.
- A pinned (sticky) column keeps its offset after a resize: compute `left` from the widths, not a fixed class. On
  `AppDataSection` / `AppDataTable` pass `pinnedLeftColumnIds={[…]}` (the columns keep their `sticky left-*` classes as
  the fallback until the widths are measured; Exchange Rates). In a hand-written grid, make the pinned columns before
  another pinned one `resizable: false` (GMT details' SL), or set `left` from `grid.width(id)`.
- Resizing never widens the page (R25): the table scrolls sideways inside its card.
- References: `components/app-data-table.tsx` (the handle, limits and saved widths); any index table, e.g. Company;
  for a hand-written grid, `features/merchandising/jobs/component/job-form-dialog.tsx` (`AppGridTable`, 2026-12-05) and
  `features/merchandising/gmt-costing/component/gmt-details-grid.tsx` (two-row header, pinned SL / Fabric).
- **Met everywhere since 2026-12-05** (at the user's request): every table in `app/`, `features/` and `components/`
  resizes. A new table that doesn't is an R28 break.

**R29 — A Configuration popover: the organization's settings for a page or dialog, on request.** Set 2026-12-04 at the
user's request, from GMT costing's Fabric costing dialog. When the user asks for a "Configuration" (or "configuration
option") on a page, a dialog or a section — a setting that changes what the screen lists or how it works for everyone
(which material groups a picker offers, which buyers / suppliers / units it lists, a default) — build it this way.
- **The button**: in a **dialog**, on the footer's **left side**, first in the footer's left group (before any totals
  badges), styled as the footer's Cancel (R16's `CANCEL_BUTTON_CLASS`, `variant="outline"`, lucide `Settings2`
  `size-4 sm:size-3.5`, label **Configuration**), its popover opening upward (`side="top" align="start"`) — set
  2026-12-04 at the user's request, moved there from the Yarns section header. On a **page**, in `ModulePageHeader`'s
  `actions` (R15), the popover `align="end"`. Popover content: `w-80 max-w-[calc(100vw-2rem)] space-y-3 p-3 text-xs`,
  titled "<Screen> settings (for the whole organization)" — the same look as GMT costing's Calculation
  popover.
- **On mobile the dialog's Configuration is an icon beside its title** (2026-12-17, the user's request): the footer's
  button shows from `sm` up only, and below `sm` the same popover sits right after the `DialogTitle` as an outline icon
  (`Settings2`, `size-7`, opening downward). Both come from `components/app-configuration-trigger.tsx`
  (`DocumentNumberFormatPopover` / `ConfigurationPopover` take `placement="footer"` (default) or `"header"`); the dialog
  renders the popover twice: `placement="header"` in a `flex min-w-0 items-center gap-1.5` row with the title (beside
  it, not inside the `<h2>`), and the footer one as before. A popover with children (Work Order's item groups) or a
  settings list builds them once (`renderConfiguration(placement)`, a `configurationSettings` const) for both.
- **The fields**: one text setting per row with the shared `SettingText` (`features/merchandising/gmt-costing/component/
  gmt-ui.tsx`: a block label, an `h-7` input, a muted hint under it; typed into a draft and saved on blur / Enter, never
  on every key — R23). The first page outside GMT that needs it moves `SettingText` to `components/` (R1) and imports it
  from there. A flag is a `Checkbox` row as Calculation's. The hint (in Bangla, R34) says what the value does, its
  format and what empty means ("… কমা দিয়ে আলাদা, নামের যেকোনো অংশ, ছোট-বড় অক্ষর যেকোনো (fabric, accessories)। খালি রাখলে:
  সব ম্যাটেরিয়াল।"). A setting with a default says so in its hint ("খালি রাখলে: Fabric।") or, when "no row yet" and "saved
  empty" mean different things, reads the default only while there is no row (`value ?? DEFAULT`) so a saved empty value
  still means "every material". Several Configuration settings of one dialog share one popover, built from the shared
  `ConfigurationPopover` (`gmt-ui.tsx`: `title`, `canEdit`, a `settings` list of label / hint / value / onChange) and read
  in one `usePageConfiguration(ctx, "<pageKey>.", { scope: "organization" })` call by key prefix. A list that used to be
  per user and moves to Configuration is read from the organization's rows only, by every screen that uses it (GMT budget
  and booking read GMT costing's), and the user's own popover stops showing it.
- **Where it is kept: the organization's row** of the page settings (`SUP_PAGE_CONFIGURATION_INFO`, R23), one row for
  every member — not the user's own row (Calculation's personal settings stay R23's user rows). Key
  `<pageKey>.<setting>` in camelCase (`gmtCosting.fabricCostMaterialGroupNames`). Read it with
  `usePageConfiguration(ctx, key, { scope: "organization" })` — the API's `scope=organization` returns only the row for
  everyone, so a user's or a company's row of the same key never overrides it — and save it with
  `useSavePageConfiguration(ctx, key, { scope: "organization" })` (`lib/page-configuration.ts`). Wrap both in the page's
  settings file as one hook (model: `useGmtCostingOrganizationSettings` in `gmt-costing.settings.ts`) that returns the
  value (trimmed, `""` when there is no row), `ready`, `saving`, `canEdit` and a `save<Setting>` that writes only a
  changed value.
- **Only an organization admin (or a global admin) changes it**: `canEdit` from `isOrganizationAdmin` (`lib/iam-access.ts`,
  a React Query `["organization-admin", organizationId]`); everyone else sees the value read-only (`disabled`) with
  "Only an organization admin can change it." in amber under it. The API refuses anyone else's save (403) anyway.
- **A list filter is applied by the API, page by page** — never by loading everything and filtering in the browser
  (R11). The picker's loader passes the value to the lookup's own query (`loadMaterialOptions(ctx, p, groupNames)`); if
  the backend `<Thing>Params` has no such filter, add it first (`production-feature`): a comma-separated text matches
  **any** of its parts, case-insensitive *contains* (`MaterialParams.materialGroupNames`), in the list handler so the
  paginated list and `/select-options` both have it. Empty = no filter, which is the default (a guessed default could
  hide every record).
- **A change applies at once**: the loader is a `useCallback` on the value, so every `AppCombobox` using it reloads its
  first page (no remount, no effect); `toast.success` says what changed and for whom ("… for everyone in this
  organization."), `toast.error` the API's message (R12).
- **Tell the user where it is saved** (table, key, scope) in the summary, and add the setting to the page's row in
  "Known state of the reference pages".
- If the user wants the setting per user, per company, or for a user in a company instead, use that scope (R23's
  `scope: "user"`, `"company"`, `"user-company"`) and say so; ask when the request doesn't make it clear.
- Reference: `features/merchandising/gmt-costing/component/gmt-fabric-cost-dialog.tsx` (`ConfigurationPopover`, the footer's
  left side), `gmt-costing.settings.ts` (`useGmtCostingOrganizationSettings`), `lib/page-configuration.ts`; backend
  `MaterialParams.materialGroupNames`, `PageConfigurationInfoParams.scope` (2026-12-04).

**R30 — A dialog's footer buttons have a minimum width on desktop and grow with their label.** Changed 2026-12-25 at the
user's request ("fix a minimum width but width can be dynamic according to the content"); before, Cancel and the main button
had one fixed `sm:w-*`, which cut "Save company" off.
- From `sm` up every button is at least 80px (`sm:min-w-20`) and as wide as its label and icon need. **Never a fixed
  width** (`sm:w-16`, `sm:w-20`, `sm:w-28`, …) on a dialog button, and never `sm:min-w-0`.
- The shared `DialogFooter` and `AlertDialogFooter` (`components/ui/`) give their direct buttons this minimum, so a confirm
  dialog with default buttons has it too. A button inside a group in the footer carries `sm:min-w-20` itself (R16's classes).
- Mobile is untouched: R16's full-size `h-9 min-w-24` / `min-w-28` buttons stay, stacked full width.
- The HR kit's footers (`HR_DIALOG_BUTTONS_CLASS`) meet it with equal columns: at least 80px, as wide as the longest label.
- In view mode `AppRecordViewActions` gets the footer's Cancel / Save classes, never a spinner's.

**R31 — In a grid, only a cell the user can write is an input; every other cell is plain text.** Set 2026-12-04 at the
user's request, from GMT costing's Fabric costing dialog. A calculated value (Total Price, Total Qty, Price/Kg Fabric, a
line amount) is never a read-only / greyed `Input` or `NumInput` without `onValueChange`.
- A **calculated** number cell is `<td className={cn(TD_CLASS, "text-right tabular-nums")}>{formatNumber(value)}</td>`
  (`formatNumber`, 4 digits by default; 2 for percentages and money totals where the page already shows 2). It
  recalculates as the inputs change, as before.
- When the **whole grid is read-only** (a view-only dialog, a locked / approved record), every cell becomes text: numbers
  as above, a combobox's value as its label, a text box as its text — `cn(TD_CLASS, "truncate")` with the full text in
  `title`. Branch on `readOnly` at the cell, not with `disabled` / `readOnly` inputs. Badges and links in a cell stay.
- A cell that is read-only **only sometimes** (locked by another section: GMT details' "Set by the fabric costing")
  may stay a disabled input with a `title` saying why, when it is editable in the same grid at other times — the box
  tells the user the value is normally typed there.
- R31 cells join no keyboard grid (R24: they have no focusable control), and R28's column widths apply unchanged.
- Reference: `gmt-fabric-cost-dialog.tsx` (`NUM_CELL_CLASS` / `TEXT_CELL_CLASS`, `YarnRows`, `ProcessTable`; 2026-12-04).

**R32 — Save / Update never closes the entry dialog: it stays open on the saved record in view mode, read back from the
API, with Add New and Edit beside Close.** Set 2026-12-04 at the user's request (then: the saved record as its edit form);
changed 2026-12-25 at the user's request, from Salary Structure ("make it the rule for all dialogs"). Every entry / edit
(Add new) form dialog, small (Company) or big (Job, GMT costing, Employee).
- **After a successful Save (create or update)**: the dialog stays open and switches to **view mode** for that record —
  `setEditorMode("view")`, `setEditingId(savedId)` (a create's id from the stored record it returns; the service throws
  when it doesn't) — then reads it back with the same loader Edit uses (`loadEditor(id)`, the template's), so it shows
  what the server stored: generated codes and numbers, defaults, recalculated totals, child rows with their new ids,
  R27's Updated by / at — not the draft that was sent.
- **View mode is read only**: nothing can be typed or picked (inputs `disabled`, or shown as text; a grid's cells as text,
  R31), no Add row / Remove / upload buttons, no Save. A dialog that already has a read-only state (a locked or
  permission-less record) shows it: `readOnly = lockedByRecord || viewing`. One without: a disabled
  `<fieldset disabled={viewing} className="contents">` around the body disables every native control in it (a big
  editor's section nav stays outside it, so it still scrolls; Employee wraps only the fields above its profile tabs and
  passes `viewing` to the tabs' own `disabled`, so the tabs still switch). The title names the record ("<Label> details", or its code /
  name), the description says it is saved (Bangla, R34).
- **The view's footer: Close | Add New | Edit**, at least 80px each (R30; the HR kit's equal grid columns through
  `HrFormDialog`'s `footerActions`), stacked full width on a phone (R16) with Edit on top. **Add New** (outline, lucide
  `Plus`) opens the empty create form in the same dialog (`openCreateDialog()`); **Edit** (default variant, lucide
  `Pencil`) turns the view into the edit form of the same record (`setEditorMode("edit")`; the values are the ones just
  read). Edit is disabled, with a `title` saying why, while the record cannot be edited (locked, approved, used by a
  payroll) or the user has no Update; Add New is hidden without Create. Neither is a Save button, so neither carries
  R21's icon. A record that is never edited (a loan, a statutory rule pack, a submitted leave application, an exchange
  rate added by hand, edited inline in its list) passes no `onEdit`: Close | Add New only. Both buttons are the shared
  `AppRecordViewActions` (`components/app-record-view-actions.tsx`, R1), and the view's description its
  `APP_RECORD_VIEW_DESCRIPTION` unless the dialog's own description says more about the record.
- **A row's View** (where the list has one) opens the same view with the same footer.
- One loader: `loadEditor(id)` sets `editorLoading` and fills the form from `fetch<Thing>`; `openEditDialog` resets the
  form, opens the dialog and calls it. Don't clear the form before the reload after a save (no `EMPTY_FORM_VALUES`
  flash): the loading state covers it. Big editors with their own loader (a costing's details, child grids, React Query)
  refetch the record the same way — invalidate / refetch the record's query, or re-run its load — and keep their
  in-dialog UI state (open tab, expanded rows, scroll position) where the rows still exist.
- The list behind it refreshes too (`triggerRefresh()`, R8), and `toast.success` still says "<Label> created / updated
  successfully." (R12). A failed save keeps the form as typed, in its mode, with the error in the dialog.
- Only **Close / Cancel / ✕** close the dialog. A dirty-form warning, if the page has one, compares against the reloaded
  record.
- Not covered: picker / sub-dialogs that hand a value back to their parent form (GMT's Fabric costing **Set**, a lookup
  picker's **Set**, the salary formula dialog's **Set formula**, a quick-add from a combobox) — they still close; confirm
  dialogs (delete, restore, activate) and step / decision dialogs (approve, return, a status step, a claim decision, an
  inspection's complete); the Excel upload dialog (its own steps, add-ons U5); bulk dialogs that save many records at
  once (Salary Assignment's Bulk assign: no single record to show) — they close after saving. Also left as they are:
  User Setup's **create** (it ends on the one-time password dialog, which must show once; an update lands on the view),
  Company's quick entry (the required first company of a new organization), the Organization entry dialog (it leads into
  that step), Order Status's progress dialog (a day-by-day worksheet that already stays open on the stored day), the GMT
  cost scope manager (a list with an inline form), and the payroll run / leave adjustment dialogs (they already end on
  the stored result).
- References: `references/templates.md` (the form dialog's `mode: "view"` footer; the workspace's `loadEditor`,
  `openEditDialog`, `submitEditor`), `features/hr-payroll/salary-structure/` (the first page on it, 2026-12-25).
- **Met everywhere since 2026-12-25** (the user's request, "start switching all dialogs now"): every entry dialog in
  `features/` lands on the view after a save — the setup pages, the HR kit (`HrFormDialog`'s `view`, `useHrCrud`), the
  payment-shell pages (`PaymentEditorShell`'s `view`), the commercial editors (L/Cs, invoices, packing lists, shipments,
  work orders, approvals, sample requests), Job, Order Placement, Style, TNA, GMT costing / budget / booking, Employee,
  Company, Approval Setup, User Setup, reminders and follows, Salary / Pay Group Assignment. A new entry dialog that
  closes, or stays in its edit form, after a save is an R32 break.

**R33 — A big editor's left section nav follows the scroll, and the selected section's card is outlined in the nav's
blue.** Set 2026-12-04 at the user's request, from GMT costing's editor. Every editor with a left section nav (an
`<aside>` of section buttons beside a scrolling column of section cards: GMT costing, Job, Style, GMT booking, GMT budget,
Order placement, and every new one).
- **Scroll spy**: scrolling the main content moves the nav's selection. The selected section is the last one whose top
  has reached the scroll area's top (a 48px line under it); at the very bottom of the scroll it is the last rendered
  section (a short last section never reaches the top). Only rendered sections count (a section hidden by mode or
  data is skipped).
- **Wire it on the viewport, not in an effect** (R2): a `useCallback` ref callback passed as the `ScrollArea`'s
  `viewportRef`, which adds a passive `scroll` listener and returns its cleanup (React 19), and calls
  `setActiveSection` from the listener. Sections register through `ref={(el) => { sectionRefs.current[id] = el }}`.
- **A click** selects its section at once and smooth-scrolls to it (`scrollIntoView({ behavior: "smooth", block:
  "start" })`); the spy pauses for 1s (a `setTimeout` held in a ref, cleared and re-armed on each click — not
  `Date.now()`, which the React compiler lint refuses) so the selection does not run through the sections passed on
  the way.
- **The selected card's border**: `cn(SECTION_CARD_CLASS, "transition-[border-color,box-shadow]", active &&
  "border-blue-500/70 ring-2 ring-blue-500/30 dark:border-blue-400/60 dark:ring-blue-400/25")` — the card's 1px border
  turns blue and a 2px ring sits outside it (3px in all). The ring is a box-shadow, so nothing moves when the selection
  changes; never `border-2` (it shifts the content by 1px). Unselected cards keep R22's plain border.
- The nav button keeps its selected look (`border-l-2 border-blue-500 bg-blue-500/10 text-blue-700`); the nav is
  `hidden lg:block`, so below `lg` the card outline is the only sign of the selection, and it still follows the scroll.
- Reference: `features/merchandising/gmt-costing/component/gmt-costing-form-dialog.tsx` (`trackSections`, `scrollTo`,
  `sectionCard`; 2026-12-04).

**R34 — Every description is written in Bangla.** Set 2026-12-04 at the user's request ("all description will always be
bangla"). The help text that explains something is Bangla; the names of things stay English.
- **Bangla**: a page header's `description` (`ModulePageHeader`); every dialog's description line (`DialogDescription`,
  an entry form's, a picker's, a confirm dialog's `description` — "Discard unsaved changes?" keeps its English title, its
  description is Bangla); a setting's `hint` (Configuration / Calculation popovers, R29) and the explanation beside a
  settings checkbox; a field's or a section's help line (the small `text-[11px] text-slate-500` paragraph under a grid or
  an input); the "only an admin can change it" notice. A text built from data keeps the data as is and words its own
  parts in Bangla (`` ` · সর্বশেষ পরিবর্তন: ${updatedByName}` ``, `` `${n}টি সারিতে` ``).
- **English, unchanged**: titles (page, dialog, section, popover), field labels, column headers, button and menu
  labels, placeholders, badges, column-formula tooltips (`title="H = D x F"`), empty states, toasts and error / validation
  messages (R12), and code identifiers.
- Inside a Bangla sentence a control or field is named exactly as the screen shows it, in English (`F. Req. Qty`,
  `Bulk actions › Paste`, `Fabric / Item`, `Color Wise`), so the user can find it; numbers, units and formulas stay as
  written (`qty x (1 + W%)`). End sentences with `।`. Plain, everyday Bangla; common trade words may be transliterated
  (কস্টিং, ম্যাটেরিয়াল, সাপ্লায়ার, ওয়েস্টেজ).
- A page or dialog touched for any other reason gets its descriptions translated in the same change ("Applying the
  rules").
- Reference: GMT costing (`gmt-costing-workspace.tsx` header, `gmt-costing-form-dialog.tsx` description, Configuration /
  Calculation hints, `gmt-details-grid.tsx` / `gmt-costing-sections.tsx` help lines; 2026-12-04).


**R35 — Every page-header and toolbar button is the shared `AppActionButton`.** Set 2026-12-17 at the user's request
(Job Entry's PO Summary was h-6 beside the h-7 Refresh / New: "these buttons should be a single component all over the app
so they look the same and no css variation will be seen except the text, icon and some custom design").
- `components/app-action-button.tsx`: `<AppActionButton icon={<Search />} onClick={…}>PO Summary</AppActionButton>`. One
  look: h-7, `rounded-xl`, `text-xs`, a size-3.5 icon (sized by the button: pass the lucide icon without a size), outline by
  default. `loading` swaps the icon for a spinner, `iconOnly` makes the h-7 square (with an `aria-label`). A page may
  change only the text, the icon, the `variant` (`default` for a create, `destructive` for a delete) and a colour class.
- It is used for every button in `ModulePageHeader` (`leadingActions`, `actions`; Refresh and New are `AppRefreshButton` /
  `AppAddNewButton`, built on it; the split New is `AppSplitAddButton`, also on it), in `AppReportToolbar` (Export Excel,
  Print and its `children`: PDF, More), in a deleted section's `headerActions` and in a "N selected" bar of a list page; the
  template / upload menu's trigger in a page header is its `iconOnly` form (`AppBulkUploadMenu` without `compact`).
- Never a hand-sized header button: no `<Button size="sm" className="rounded-xl">` (h-6), no `h-8`, no own padding. A big
  editor's section-header buttons keep R22's h-6 (`APP_FORM_SECTION_BUTTON_CLASS`, `AppBulkUploadMenu compact`), and a
  dialog's footer keeps R16 / R30.

**R36 — Report design: a report reads as a formal document, like the Salary Sheet.** Set 2026-12-24 at the user's request
("add this to skill as report design"), from the payroll run's salary sheet (`/reports/salary-sheet/{runId}`). The look a
company would print, sign and forward to its bank: compact, ruled, black on white, nothing decorative. R20 (toolbar, Excel,
Print) still applies; this rule is how the report's body looks and where a document report opens.
- **A report of one record opens as a blank page in a new tab, never a dialog** (a payroll run's salary sheet, a run's
  payslips, a costing sheet, an invoice / L/C / work order print, and every new one): route `app/reports/<report>/[id]/page.tsx`
  (a server page: `metadata` title, reads `NEXT_PUBLIC_API_URL`, renders the feature's `<report>-report.tsx`), outside any
  module layout, so no sidebar and no top bar. The list opens it with
  `window.open(\`/reports/<report>/${encodeURIComponent(id)}\`, "_blank", "noopener")` from the row menu ("View <report>")
  and from the row's clickable name. `middleware.ts` already sends a signed-out visitor of `/reports/*` to `/sign-in`; add the
  route's prefix to `REPORT_PAGE_OWNERS` in `lib/return-path.ts` with the sidebar page it opens from, so after a re-sign-in
  the same menu permission brings the user back to it. The page loads **every row** (the API's largest page, in a loop), the
  API checks the permission and the company as for the list, and the tab's `document.title` names the record.
  A report over many records with its own filters (HR Reports, TNA Report, Order Status, the dashboards) stays on its page,
  but its printable body follows the look below.
- **One shared component, the body is the report's own** (2026-12-24, the user's request: "a reusable component where the
  report body changes; the top bar is fixed"): `AppReportDocument` (`components/app-report-document.tsx`, R1; never a
  hand-written paper, heading, stamp, signature row or footer). It draws the **fixed toolbar** (R20's `AppReportToolbar`,
  never scrolling: the page is `h-svh`, only the area under the toolbar scrolls), the loading and not-found states, the paper,
  the heading, the stamp, the facts line, the signatures, the footer and the A4 print setup; the report passes:
  `title` ("Salary Sheet"), `documentTitle` (the tab), `toolbar` ({ summary, onExportExcel, exporting, disabled, children }),
  `loading` / `ready` / `error`, `companyName` / `companyAddress`, `subtitle`, `stamp` ({ approved, detail } or none),
  `facts` ([{ label, value }]), `signatures` ([{ title, name, date }]), `footerNote`, `orientation` ("landscape" default /
  "portrait"), `after` (screen-only parts under the paper: the history) and, as `children`, **the body** (its tables and
  `AppReportTotals`). The body's tables use the exported classes: `APP_REPORT_TABLE_WRAPPER_CLASS` on the wrapper,
  `APP_REPORT_TABLE_CLASS` on the `AppGridTable` (R28), `APP_REPORT_TH_CLASS` / `APP_REPORT_GROUP_TH_CLASS` /
  `APP_REPORT_TD_CLASS` / `APP_REPORT_NUM_CLASS` on the cells, `APP_REPORT_TOTAL_ROW_CLASS` + `APP_REPORT_TOTAL_CLASS` on the
  Total row; `reportDay` and `reportAmount` format dates and amounts; `amountInWords` (`lib/amount-in-words.ts`: lakh / crore
  for BDT and INR) gives `AppReportTotals` its words. What the component draws, for reference:
- **The paper**: a grey page (`bg-slate-200/70`) with the sheet on it (`border border-slate-300 bg-white`, no rounded
  corners, no shadow), full width, `p-1 sm:p-1.5` around it and `px-2 py-2 sm:px-3 sm:py-2.5` inside, sections
  `space-y-2`, base text `text-[11px]`. No summary tiles, coloured cards, badges or help lines on the sheet.
- **The heading**: in the middle the company's name (bold, uppercase), its address (add it to the record's DTO when the API
  does not send it, as `companyAddress` on `PayrollRunDto`), the report's title (uppercase, letter-spaced, underlined) and its
  subtitle ("For the period 01 Dec 2026 to 31 Dec 2026"); on the right, level with the top, the **approval stamp** for a
  record that is approved (Approved, green, with who and the day from its history / Not approved, red, with "Status:
  <status>" in words); on a phone the stamp goes under the heading. A record without approval passes no `stamp`.
- **The record in one ruled line** (`facts`): pay group, covers, run #, payment date, currency, rows, paid status …;
  statuses and types in words ("Under review"), dates as "01 Dec 2026" (`reportDay`).
- **The body's table** (the report's own, with the classes above): ruled cells, header cells allowed to wrap, a group
  header row for column groups, **one line per row** (long text `truncate` with the whole value in `title`, so ID, name,
  designation and department are columns of their own), amounts right-aligned with two decimals and no currency in the cells
  (the facts line names it once), "-" for nothing, no colour in cells (totals and the key amount bold instead), a **Total
  row** that counts the rows; on screen the identity columns are pinned (`sticky … print:static`).
- **Screen-only parts are `print:hidden`**: a row's arrow and its working, Notes / warnings, notes for the office (who was
  left out), and `after` (the history).
- **Under the body**: `AppReportTotals` (the amount in words beside a small ruled totals box, the `strong` row bold on grey),
  then the **signature row** (Prepared by / Reviewed by / Approved by / Authorised signatory, the name and day of whoever did
  that step from the record's history, blank when nobody did), then the footer "System-generated from O2S on <date and time>
  · <footerNote>".
- **Print** (R20's `app-print-area` is the paper): `@page { size: A4 <orientation>; margin: 8mm }`, the paper without border
  or padding, `print:text-[9px] print:text-black`, the table fits the page by its content (`APP_REPORT_TABLE_CLASS`).
- **Excel** is the API's file (R20); it may hold only the table, without this heading: say so in the summary.
- References: `components/app-report-document.tsx` (the shell), `app/reports/salary-sheet/[runId]/page.tsx`,
  `features/hr-payroll/payroll/salary-sheet/salary-sheet-report.tsx` (a report on the shell: data, facts, stamp, signatures,
  totals) and `salary-sheet-table.tsx` (the body's ruled table), `lib/amount-in-words.ts`, `lib/return-path.ts`
  (`REPORT_PAGE_OWNERS`), `middleware.ts` (2026-12-24).

**R37 — The help assistant's guide is part of the page: every change to a page updates it in the same piece of work.** Set 2027-01-01 at
the user's request ("while any update of the page this page infos must be updated so ai assistance can answer correctly"). "Ask O2S"
answers how-to questions only from the guides in `../O2S-backend/O2S/Assets/Guides/*.md`, so an old guide is a wrong answer.
- **What counts**: a new page; a button, field, column, filter, tab, step, status, message or permission added, renamed, moved or removed; a page
  moved, renamed or deleted; a backend rule that changes what the page allows. Only a change no user could ask about (a colour, spacing, a
  refactor) needs nothing: say so in the report.
- **How**: find the file with `grep -rl "<page path>" ../O2S-backend/O2S/Assets/Guides`, read all of it, and correct every sentence that is no
  longer true, not only add a line. A page without one gets its own file: `# Title`, one `page: <sidebar label> | <path> | <O2S menuName>` line per page
  (the **O2S** name, as `MENU_NAME_TO_O2S` gives it; `@admin` = the organization's admins; no third part = everyone), then short facts in English:
  what it is for, the steps with the exact button labels in bold, the rules that stop a save, why a record may not show, what its errors mean.
  Every user gets every guide, with or without the page's permission, so a guide holds facts from the code only, never a record's data.
- **Also read** `01`-`03` (processes) when a step of a process changed, `04-errors.md` when a message did, `00-general.md` for the top bar, lists and menus.
- **The page's data has a tool** (2027-01-01): "how many ... are open?" is answered by a tool in the backend slice's own folder,
  `../O2S-backend/O2S/Features/<Module>/<Thing>/<Thing>.AssistantTools.cs`. A new page with a list needs one, and a filter, field, status or route it
  names that is renamed is corrected there. The rules are A1-A8 in the backend's `production-feature` skill ("Help assistant tools").
- **Check**: `node scripts/check-guides.mjs` (pages without a guide, guides of pages that are gone) must end with 0 and 0.
- **Ships together**: the guides are in the backend repo, so the change has a commit in both, and the backend is deployed first or with it. No
  O2S-backend beside this repo? Say in the summary which guide has to change and how.

**R38 — Every HR & Payroll change also updates IAM → Reset → Reset HR-Payroll.** Set 2027-01-01 at the user's request ("any modification in
hr-payroll must be updated in this page also"). That page (`features/iam/reset-hr-payroll`, `/iam/reset/hr-payroll`, app admins only) counts and
permanently deletes the selected company's HR data, page by page, so a page or table it does not know is data that stays behind.
- **New, renamed, moved or removed HR page**: its key → route in `PAGE_LINKS` (`reset-hr-payroll.service.ts`), and its title, tables and place in the
  deletion order in the backend's `O2S/Features/Hr/Reset/HrReset.Pages.cs`.
- **An HR page that saves a new kind of record**, or a page outside HR that starts to refer to an HR record: the backend file only.
- The backend rules are in `production-feature`, "HR & Payroll reset". A change that stores nothing new (a filter, a column shown) needs nothing: say so in the report.
- Its guide is `83-reset-hr-payroll.md` (R37).

## Applying the rules

The same steps for every request, whether it creates a page or modifies one (a new field, a filter, a column,
a bug fix, a restyle):

1. **Do the requested change** (a new page: the Steps above, from the templates).
2. **Audit the whole page against R1–R38**, not only the lines the request touched — its route, feature
   folder, adapter rule, sidebar item and menu-name entry. Run `npx eslint <feature folder>` and read the
   backend `<Thing>Params` / DTO.
3. **Fix every rule the page breaks**, in the same change, using the templates as the target shape. Keep the
   page's existing columns, fields, labels, badges, image thumbnails and extra actions — the rules change
   *how* the page is built, not *what* it shows.
4. **Ask before removing anything users can see.** R3 (a filter the backend ignores) and R4 (a bulk-upload
   menu that always errors) remove visible controls: list them and get a yes before deleting them. If the
   user says keep, leave them and note it in the summary.
5. **Report** a short R1–R38 table for the page: ✅ already met / 🔧 fixed / ⏸ left as is (and why).

Known state of the reference pages (update this list when you fix one):

| Page | Open rule breaks |
|---|---|
| Company (`features/app-config/company/`) | None. 2026-12-25 (at the user's request): the form and confirm dialogs' buttons are at least 80px and grow with the label (R30; the fixed `sm:w-20` cut "Save company" off); also R25 body and labels, R34 Bangla help text, narrow pinned row actions, and no empty flash after a save (R32). R27 met on 2026-12-04 (the reference: Created / Updated columns from `appAuditColumns`, who over when, in both sections and the mobile cards; the deleted table's Deleted At with time). Brought to R1–R17 on 2026-11-27 (requestKey loader, controlled dialog, only `CompanyParams` filters — Code filter removed at the user's request, bulk upload removed, `permissionMenuName`, no re-export, lint-clean, compact header and table cards with no summary `description`, deleted section collapsible and collapsed by default, active section without a header bar and no "Page X of Y" / "N active filters" badges anywhere, R15). |
| Department / Designation (`features/app-config/{departments,designations}/`) | None. Rebuilt 2026-12-15 on the HR kit as one shared page, `features/hr-payroll/shared/hr-named-master-page.tsx` (`HrNamedMasterPage`: `useHrCrud` on `/api/v1/hr/department` / `/hr/designation`, `HrPageHeader`, `HrRecordsSection` active + secondary (collapsed), `HrFormDialog` that stays open after Save, `HrConfirmDialog`s, Bangla copy); each workspace is a few lines (`eyebrow` prop: the App Config route passes "App configuration"). Filters = the Params (`departmentName` / `designationName`, Status). The CSV template / upload buttons were removed (R4: O2S has no such routes, they always failed); the `*.workspace.tsx` re-exports are gone (R9). The services keep only what Employee uses (list, get, create, update). |
| Exchange Rates (`features/app-config/exchange-rates/`) | None that apply. R28 met on 2026-12-05: resizing is on, the pinned select / date / currency columns follow the widths (`pinnedLeftColumnIds`). Brought to R1–R17 on 2026-12-01 (no "Saved rates" header bar; its "1 row currency × rate" and "Highlighted = edited by hand" notes are the page header's description; compact dialog). Inline-size containment on the page container, `h-7` date filters. A matrix on `AppDataSection`: a row per date + from currency, a column per to currency built from the response's `currencies`, each cell edited in place (saved at once, toast, reload for the reverse pair), row checkboxes; "N selected" + Clear / Delete and Rerun latest in the page header's `actions`; its adapter rule has a custom `/matrix` handler. R8's soft delete does not apply: the rates table has no soft delete (a provider rate can be fetched again), so there is no deleted section and Delete is a confirmed hard delete. |
| GMT Costing (`features/merchandising/gmt-costing/`) | None that apply. Brought to R1–R17 on 2026-12-01. R6: it calls the O2S routes directly through `gmt-costing.api.ts` (no `crudRules`; shared with GMT Budget / Booking), the adapter translating only the envelope. R8's soft delete, R14 and the deleted section do not apply: the API has no soft delete for costings, so Delete is a confirmed hard delete. Editor layout (2026-12-03, at the user's request): Calculation in the Basic Info card's header, compact Basic Info grid, no style name under Style, Technical Sheet and GMT Total Cost FOB hidden (FOB set on save from the prices), Details action column without a heading, a GMT process wastage fills the rows below, Other Cost and Commission side by side from `xl`. List (2026-12-03): the Actions column is pinned to the right at every width (`sticky right-0`), Cost Name is not pinned. R24 (2026-12-03): the Details, Other Cost, Commission, GMT Wastage and Price grids are keyboard grids. Fabric costing dialog (`component/gmt-fabric-cost-dialog.tsx`) brought to R1–R35 on 2026-12-04, at the user's request: 95% mobile cap (R16), Yarns and Processes as R22 section cards with header-button-size Add buttons (the yarn-wise "Add" is now "Add process" in that size), the remove column narrow, unlabelled and pinned right, links to the Materials, Colors and GMT Cost Scope lists in the Yarn, Yarn Dyeing Color and Process headers, R24 keyboard grids (yarns; common processes; each yarn's own processes), R28 resizable columns (`app-grid-column-resize.tsx`), the Other costings search applies as typing pauses (no Search button, R1a), the source list in a block-viewport `ScrollArea` (R25), no page-level dropdown class (R26). "Set" writes onto the row (the costing's own Save saves), so it has no R21 save icon. Configuration (2026-12-04, at the user's request): a popover in the Yarns header beside Add yarn, as the editor's Calculation one, with one text setting `gmtCosting.fabricCostMaterialGroupNames` (R23, saved on blur / Enter; the shared `SettingText` now lives in `gmt-ui.tsx`) that is the **organization's**, not the user's (the user's request, 2026-12-04): read with `usePageConfiguration(ctx, key, { scope: "organization" })` (the API's `scope=organization` returns only the row for everyone, so a user's or company's row of the same key never overrides it), saved as the organization row by organization admins only (`useGmtCostingOrganizationSettings`, `canEdit`; others see it read-only with a note): comma-separated material group names, any part of the name, any case; the Yarn picker asks the API for those groups only (`MaterialParams.materialGroupNames`, added to the material list and select-options), page by page; empty = every material. R28 met by the whole editor on 2026-12-05 (Details with its two-row header, Other Cost, Commission, Wastage, Price, Suppliers, the costing sheet's tables). Approval (2026-12-17, at the user's request, the generic Document approvals): list column "Approval" (the document status badge, opens the Approval dialog) and an Approval filter (`approvalStatus`, a `GmtCostingParams` property), row menu "Approval" (`features/approvals/component/document-approval-dialog.tsx`: status, Submit for approval / Submit again, Withdraw, levels, history, earlier submissions); Edit hidden while SUBMITTED / APPROVED / REJECTED (the API's 409), Delete while SUBMITTED / APPROVED; the editor opens read only with a Bangla notice while locked, its header has the Approval button with the status (submit needs the changes saved). The old Created By / Created Date / Updated By / Updated Date text columns, which sat beside `appAuditColumns`, removed (R27); the Actions column header `sr-only` and `w-10` (R22). The costing sheet's body is `GmtCostingSheetView`, reused by the Approvals page. |
| GMT Budget (`features/merchandising/gmt-budget/`, `/merchandising/production/costing-budget/gmt-budget`) | ⏸ the editor's sidebar-nav layout is kept (the big-editor design shared with GMT costing / booking, not R22 section cards); the fabric-cost dialog is still full-screen on mobile (R16). Otherwise met since 2026-12-18 (approval added, the list brought to the rules): `ModulePageHeader` (Bangla description, Total badge, Refresh, New GMT budget), `AppDataSection` with no header (R15), `AppDataFilterForm` with no Search button (Buyer / Style / PO comboboxes applied at once, Status, Approval, four date pickers), page 1 on change, sizes [5,10,25,50], default 10, R27 audit, pinned narrow `sr-only` actions; an Approval column (status badge opens `DocumentApprovalDialog`) and filter (`approvalStatus` on `GmtBudgetPoStyleParams`); row menu View / Approval / Edit (not while SUBMITTED / APPROVED / REJECTED) / Delete (not while SUBMITTED / APPROVED) / Create budget. Editor: read only with a Bangla notice while locked, an Approval button with the status in its header (submit needs the changes saved), R16 footer bar and buttons. Calls the O2S routes through gmt-costing's `request` (no `crudRules`); no soft delete in the API, so no deleted section. |
| Approvals (`features/approvals/`, `/approvals`) | None that apply. Built on 2026-12-17: an account page like Reminders (no menu, `EntryTopNav`, in `middleware.ts` / `OPEN_PAGES`, the avatar menu's "Approvals"), React Query; box tabs Waiting for me / Submitted by me / Decided by me / All with the summary's counts, `AppDataSection` with `AppDataFilterForm` (Search, Document, Status, Submitted from / to; the API's `DocumentApprovalParams`), R27 audit columns, pinned narrow actions, mobile cards. A row (or `?id=` from a notification) opens `component/approval-document-dialog.tsx` (90%, actions on top: Approve / Return / Reject for the current level's approvers, Withdraw for the submitter, Print (`app-print-area`), Open screen; comment prompt `approval-decision-dialog.tsx`, required for Return / Reject, sends `currentLevel`); the body is the report registered for the document's kind in `views/approval-document-registry.tsx` (`APPROVAL_DOCUMENT_REPORTS`: documentType → a lazily loaded report component; since 2026-12-18 `gmt-costing` → `GmtCostingReport` (header, price per piece, other cost, commission, costing sheet) and `gmt-budget` → `GmtBudgetReport` (header, fabric details costing vs budget, other cost, commission, price per colour / size group, revisions, comments), both on `views/report-parts.tsx` (R28 `AppGridTable`s); `GenericDocumentReport` for a kind without one), levels and history beside it. No create / edit / delete and no deleted section (R8, R14: a submission is not edited). A new kind of document = its report file + one line in the registry. |
| Approval Setup (`features/approvals/setup/`, `/iam/access/approval-setup`) | None that apply. Rebuilt 2026-12-18 as a master–detail page, user wise (the user's request): menu "Approval Setup" (sidebar IAM → Access, `permissionMenuName`; `fetchCurrentMenuPermission`, admins full). `ModulePageHeader` (Bangla description, Total badge, "N type(s) without a default", Refresh, New setup) and an amber note naming the types with no default chain. List (`setup/approval-setup-section.tsx`, `AppDataSection`, no header, R15): SL, Document, User ("All users (default)" when none, email, inactive flag), Levels, Approvers (`approverSummary`), Status, R27 audit, pinned `sr-only` actions (Edit / View, Delete with `AppConfirmDialog`); filters = `ApprovalSetupParams` (Search, Document select, User combobox with "All users (default)" first, Status), applied at once / on pause (R1a), page 1 on change, sizes [5,10,25,50], mobile cards. Form (`setup/approval-setup-form-dialog.tsx`, R16 95% cap, bars, R21 save icon, R25 block-viewport `ScrollArea`): master = Document type (locked on edit), User combobox (empty = all users; R18 link to Users), Remarks, Active switch; details = Add approver / Add level (R22 header-button size) and an R24 keyboard / R28 resizable grid (Level, Approver, Email, Active, Remarks, pinned remove); client problems listed (levels 1..20 without a gap, an approver once per level, not the chain's own user) and Save disabled while any; the edit form shows the row as read until changed (no effect copies, R2). Hard delete (the API has no soft delete): no deleted section (R8, R14). Bangla help (R34). |
| Buyers (`features/merchandising/buyers/`) | None. Brought to R1–R17 on 2026-12-01 (only `BuyerParams` filters — Contact, Email and Status filters and the bulk upload removed, at the user's request). Keeps its menu access rules (`fetchCurrentMenuPermission`, `accessKey` loader as GMT Costing); Restore and Delete permanently both need Delete, as `SoftDeleteRoutes` does. 2026-12-10 (M-17): the form's Commission block (`CommissionRateFields` from `features/merchandising/commission/component/commission-rate-fields.tsx`: type None / Percent / Per piece, rate, paid by Buyer / Company, Bangla note), sent on every save (the API clears what an update leaves out). |
| Styles (`features/merchandising/styles/`) | None. Brought to R1–R17 on 2026-12-01 (Buyer and Style No filters only — Item Type and Status filters, the bulk upload and the form's Code column removed, at the user's request; color / size / embellishment ids sent as GUID strings, R7). Fixed-width table with the Style column pinned. Known gap: existing images have no URL (Pitfalls, Images). 2026-12-11 (M-19): Brand and Buyer Department comboboxes in Basic Info (R18 links; they list the picked buyer's, are disabled until a buyer is picked, and are cleared when the buyer changes), sent on every save (`styleFormValuesFromRecord` carries them, so a record saved back keeps them); list column "Brand / Dept.". |
| Colors (`features/merchandising/colors/`) | None. Brought to R1–R17 on 2026-12-01 (Description filter and the raw row id removed, at the user's request; `color-hex.ts` holds the swatch helpers). The deleted section shows only to users who may delete, as before. |
| Sizes (`features/merchandising/sizes/`) | None. Brought to R1–R17 on 2026-12-01 (raw row id removed, at the user's request). Deleted section only for users who may delete, as before. |
| Embellishments (`features/merchandising/embellishments/`) | None. Brought to R1–R17 on 2026-12-01 (Remarks filter and the raw row id removed, at the user's request; `isActive` is a boolean, not code-crafter's "Y" / "N"). Deleted section only for users who may delete, as before. |
| GMT Cost Scopes (`features/merchandising/gmt-cost-scopes/`) | R10: the unused `component/gmt-cost-scope-entry-dialog.tsx` (nothing imports it) still has a lint warning and an effect that sets state. The rest brought to R1–R18 on 2026-12-01 (Status filter and the raw row id removed, at the user's request). The form has every API field since 2026-12-01 (description, sort order, the role flags GMT Costing / Budget pick by); the table still shows name, status and audit only. |
| GMT Parts (`features/merchandising/gmt-parts/`) | None that apply. Built on 2026-12-02 from the GMT Cost Scopes page (part name, description, sort order, Rib Part, Collar-Cuff Part, active; Part name filter). Menu "GMT Part Setup" → O2S "Gmt Parts". R8's soft delete, R14 and the deleted section do not apply: the API has no soft delete for GMT parts, so Delete is a confirmed hard delete (409 while a costing / budget uses the part). The GMT Parts column header of the GMT Costing / Budget details grids and their "Change GMT parts" dialog link to it. |
| Fabric Sources (`features/merchandising/fabric-sources/`) | None that apply. Built on 2026-12-04 (backlog M-01) from the GMT Parts page: name and active; Fabric source and Status filters (`FabricSourceParams`). Menu "Fabric Source Setup" → O2S "Fabric Source". R8's soft delete, R14 and the deleted section do not apply: the API has no soft delete for fabric sources, so Delete is a confirmed hard delete (409 while a GMT budget or booking uses it). R22 pinned narrow row-menu column, R30 footer widths, R32 save keeps the dialog open, R34 Bangla descriptions. The Fabric Source field of the GMT Budget and Booking editors links to it (R18). |
| Special Treatments (`features/merchandising/special-treatments/`) | None that apply. Built on 2026-12-04 (backlog M-01) from the Fabric Sources page: treatment, code, sort order, active; Code, Treatment and Status filters (`SpecialTreatmentParams`). Menu "Special Treatment Setup" → O2S "Special Treatment". No soft delete in the API, so Delete is a confirmed hard delete (409 while a GMT budget uses it). The Special Treatments field of the GMT Budget and Booking editors links to it (R18). |
| Technical Sheets (`features/merchandising/technical-sheets/`) | None that apply. Built on 2026-12-04 (backlog M-01): technical sheet no, date (`AppDatePicker`), buyer and style (`AppCombobox` through GMT costing's `loadBuyerOptions` / `loadStyleOptions`, R18 links; a new buyer clears the style, which must be the buyer's), body / neck GSM, sizes (text), remarks; Technical sheet no, Buyer and Style filters (`TechnicalSheetParams`; the style picker lists the picked buyer's styles). Menu "Technical Sheet Entry" = the O2S menu (no `MENU_NAME_TO_O2S` entry). No active flag and no soft delete in the API: no Active badge, Delete is a confirmed hard delete (409 while a GMT costing or budget uses it). |
| Order Status (`features/merchandising/order-status/`) | None that apply. Built on 2026-12-05 (backlog M-11), a report-like, company-based screen (menu "Order Status", `CompanyScope.ScopedMenus`): O2S routes through GMT costing's `request` (no `crudRules`; a rule passes the `/export` .xlsx through, and the adapter now keeps a page's `metaData`, which holds the summary tiles). Summary tiles (a status tile sets the Status filter), filters = `OrderStatusParams` (Buyer, Job, PO number, Style, ship date from / to, Status; a new buyer clears job and style), R20 sticky `AppReportToolbar` (Export Excel = the API's file, Print = the list shown in `app-print-area`), pinned row actions. No New / Edit / Delete of rows and no deleted section (R8 soft delete, R14 do not apply: a row is worked out, not stored); R27 audit columns not on the list for the same reason, but on the progress log ("Entered"). Detail dialog (90%, tabs as buttons: TNA with editable actual dates for Update, Progress log with "Edit day", Colour / size, and since 2026-12-08 Shipments (the live shipments of the PO + style, R28, with a "Shipments page" link in place of the TNA link)) and progress dialog (a day per colour: R24 keyboard grid, R28 resizable, POST a new day / PUT an existing one, Delete day confirmed, R32 stays open). 2026-12-05: a Company filter first in the row (the user's own companies, `loadMyCompanies`; starts on the top bar's company, a pick clears the job) sent as `x-company-id` through `ApiContext.companyId` on every call of the page, the dialogs included (the adapter keeps a page's own `x-company-id`); summary tiles, mobile cards and the empty state `rounded-lg`, the progress grid `rounded-md`; a "TNA page" link (new tab) beside the detail dialog's tabs. 2026-12-08 (M-14): Shipped is no longer typed in (the progress dialog lost its Shipped column, the progress log too); it is the shipped / arrived shipments' quantity. |
| Countries, Units, Currencies (`features/app-config/countries/`, `units/`, `currencies/`) | None. Brought to R1–R17 on 2026-12-01 (Currency's Symbol filter, the bulk uploads and the raw row ids removed, at the user's request). Deleted section only for users who may delete, as before. `fetchCurrencies` still accepts (and ignores) a `symbol` filter: Order Placement passes one. |
| Suppliers, Materials (`features/app-config/suppliers/`, `materials/`) | None. R4: both meet U1–U15 (Supplier since 2026-12-01, Material since 2026-12-02): the API generates the .xlsx template and verifies, and only an organization admin saves (`component/supplier-upload-dialog.tsx`, `component/material-upload-dialog.tsx`). A supplier has no lookups, so no quick add; a material's unit and material group are quick added / activated from the report. The rest brought to R1–R18 on 2026-12-01 (Supplier's Contact and Email and Material's Description filters removed, at the user's request). Known gap: existing material images have no URL (Pitfalls, Images). |
| Employee (`features/hr-payroll/employee/`) | None that apply. Brought to R1–R18 on 2026-12-03: `ModulePageHeader`, `accessKey` / `requestKey` loader as Material (the form's HR master data lists keyed by `accessKey` too), `AppDataSection` sections with `component/employee-filters.tsx` (Employee code, Employee name, Designation, Department, Gender, Status — all `EmployeeParams`; no Company filter since 2026-12-03, at the user's request: both lists show the top bar's company only), deleted section collapsible and collapsed (Restore and Delete permanently both need Delete, as `SoftDeleteRoutes`), controlled form dialog with R16 bars and buttons (the extended profile sections unchanged). R4 / add-on C (2026-12-03, at the user's request): U1–U15 met — the API generates the .xlsx template, verify needs Read, only an organization admin saves; the rows go into the company selected in the top bar (no Company column), codes unique in that company; Department / Designation are quick added / activated from the report (`component/employee-upload-dialog.tsx`), HR master data columns (code or name) were row errors until 2026-12-30: at the user's request Employment type / Grade / Pay group / Work location are quick added / activated too, a select beside Add asking for the setting such a record needs (`findMasterDataConfig`, the kind = the config's slug; a new pay group is the selected company's), and the report dialog fits a phone (block-viewport `ScrollArea`, the tables as lists and Add under the value below `sm`). The old CSV upload and its report dialog are gone. Company in the create form (2026-12-04, at the user's request): an `AppCombobox` of the signed-in user's companies (`fetchMyCompanies`, their company permissions), the top bar's company picked first, with R18's link to the Company list; edit mode shows it read-only. The API accepts a create in any active company of the organization the user may use "Employee Setup" in (`EmployeeEndpoints.EnsureCreateCompanyAsync`, User Menu Permission limits included); an update stays in the selected company (`CompanyScope.EnsureSave`). R25 met on 2026-12-04: block-viewport `ScrollArea`, the Extended profile tab row in a shadcn horizontal `ScrollArea`, every field `min-w-0 space-y-0.5` with a block label; the Extended profile date fields use `AppDatePicker` (R1, they were `<Input type="date">`). R26 met on 2026-12-04 (no dropdown headers, the shared list look). R22 (section cards, h-7 tight grid) not yet applied to the editor: a visible restyle, to be asked first. Login user (2026-12-17, at the user's request): the form's "Login user" `AppCombobox` (beside NID, R18 link to User Setup) links the employee to an ASP.NET login (`userId`; the API's `GET /hr/employee/user-options` = the organization's active users not linked to another employee, through the `hr/employee/user-options` rule before the crud `/{id}` one); a "Login user" list column and mobile line, and a Login user filter (`hasUser`, an `EmployeeParams` property). The filter combobox's leftover `contentClassName="rounded-lg"` dropped (R26). 2026-12-23 (at the user's request): Login user moved beside Employee name (their row; NID alone), a "Login User" column in both tables (`EmployeeLoginUserCell`, "Login User: …" on the mobile cards), the delete / restore / permanent-delete confirms with the HR footer (`HR_DIALOG_BUTTONS_CLASS`, R16 sizes, 90dvh) and Bangla descriptions (R34), the page description and the form's help lines in Bangla, the field grids `gap-x-3 gap-y-3`; the upload dialog's footer is the HR grid footer. R22 does not apply (the editor has no section cards). 2026-12-24: a row's **Status & history** (`component/employee-lifecycle-dialog.tsx`, Read; recording needs Update) records transfer, promote, confirm, suspend, resign, terminate, retire, reactivate and rehire: only the API's `allowedActions`, a change dated ahead shown as scheduled with Withdraw, cautions (paid until, last days before a rehire, login stays active) and the history table (`AppGridTable`, R28); it stays open after Save (R32) unless the employee just moved to another company. The employee form stays open after Save too (R32; a new employee becomes its edit form), its supervisor is an `AppCombobox` with R18's link instead of a raw id box, descriptions in Bangla (R34); the list shows "Leaving <date>" / "Left". 2026-12-24 (at the user's request): saving an employee without a pay group still saves, and a warning toast says to pick it in the Official tab; the tab's Employment type, Grade, Pay group and Work location have R18's link, and their lists load again when the user comes back to the form's tab; Pay group is an `AppCombobox` (`loadPayGroupOptions`). |
| HR shared kit (`features/hr-payroll/shared/`) | None. 2026-12-15 ("option 4"): `HrPageHeader` (`ModulePageHeader`), `HrWorkspaceLayout` (R9 container, block-viewport `ScrollArea`), `HrRecordsSection` (kind active / secondary / panel on `AppDataSection` + `AppDataFilterForm` debounced; audit columns and a pinned narrow actions column added by it, R22 / R27), `HrRowActions`, `HrFormDialog` (R16 bars, R21 icon, R30 widths, `sm:grid-cols-2` body), `HrConfirmDialog`, `HrRecentlyDeleted`, `useHrLoad` / `useHrWorkspace` / `useHrCrud` (R2 request keys, R8 organization reload, R32 Save keeps the dialog open), `hr-options` (R18 links), `HrMasterDataPage` + `HrMasterDataDialog` (moved from leave/configuration: every `/hr/<kind>` master-data screen), `HrNamedMasterPage`. 2026-12-23 (the user: "dialog save button width not ok … several places"): the footer is `HR_DIALOG_BUTTONS_CLASS` (from `sm` a grid of equal columns, `sm:w-fit sm:auto-cols-fr sm:grid-flow-col`, on the right) with `HR_CANCEL_BUTTON_CLASS` / `HR_SAVE_BUTTON_CLASS` (`sm:w-full sm:min-w-20`): Cancel and the main button are one width — 80px, or the longer label's ("Save salary structure") — instead of R30's fixed `sm:w-20`, which cut long labels off. Every HR dialog footer uses it (form, confirm, leave, payroll details, attendance pull, employee form / upload / confirms). |
| HR core masters (`features/hr-payroll/master-data/`) | None. 2026-12-15: Employment Type, Grade, Pay Group, Work Location, Holiday Calendar, Separation Reason on `HrMasterDataPage` (eyebrow "HR & Payroll · Core"); `master-data.config.ts` gives each its Bangla description, columns and settings fields (kinds text / number / select / boolean / company combobox with R18 link / weekday chips / holidays grid with `AppGridTable` + `appGridCell`, R24 / R28), required settings and the holidays checked before save. Template / Upload removed (R4: no API routes). 2026-12-24 (at the user's request): Salary Component Setup is a real page (Code, Name, Name (Bangla), Sorting number: `hasSortOrder`, `codeIsVariable`, `showNameBn` in the config), and the Salary Structure form's rows pick from it (`loadSalaryComponentOptions`); code and names are not typed there. Its Name (Bangla) fills itself from Name (`translateNameBn` in the config, `useBanglaName`: when empty or when the words of the name change; a hand-typed one stays until then; Save waits for it, a failed translation never stops a save). 2026-12-26 (at the user's request): the template / upload / export dropdown is back, now with API routes: the shared `HrSetupFileMenu` (`shared/hr-setup-file-menu.tsx`, `hasFile` on `HrMasterDataPage`), R4 / R19 / U1–U15. An export has the template's columns, so another company or organization can upload it. Pay groups and holiday calendars have an optional company (`companyOwned`): a Company select ("All companies" / "Only <the URL's company>", `shared/hr-setup-company.ts`), a Company column in both lists, new records default to the URL's company. |
| HR Settings (`features/hr-payroll/settings/`, `/hr-payroll/core/hr-settings`) | None. 2026-12-24: one record per company since 2026-12-30 (the timezone is the organization's), edited on the page (no list, so R3, R14, R17, R19, R24, R27's columns and R28 do not apply; who changed it last and when is under the form). Menu "HR Master Data" (`MENU_NAME_TO_O2S`), sidebar Core. Save changes / Reset are active only while something was changed; the stored version is sent, so an older form is refused (409). 2026-12-26 (at the user's request): the company may have its own settings: a Company select over the form (the own ones first when they exist), "Use the shared settings" (with a confirm) removes them, Timezone only under All companies; `HrSetupFileMenu` with `single` (an upload replaces the chosen settings). |
| Leave setup (`features/hr-payroll/leave/{leave-type,leave-policy,policy-assignment,approval-workflow,workflow-assignment}/`) | None. 2026-12-15 on `HrMasterDataPage`: each page brings its columns and its entry form. |
| Leave requests (`features/hr-payroll/leave/`) | None. 2026-12-15: view tabs in the URL (`?view=`, horizontal `ScrollArea`, R25), server lists with filters from the leave Params, row actions (details, approve / reject / return, resubmit, cancel with `rowVersion`), ledger section, HR adjustment dialog; R32 result shown after a save. 2026-12-23: the balance view's Adjust balance is an `AppActionButton` (R35; it was an h-6 `Button`). 2026-12-24: Edit and resubmit on a returned application (the apply dialog on that application, with the approver's comment; the employee fixed), an Hours field for hourly leave, the To date follows the From date for half a day or hours. |
| Payroll runs (`features/hr-payroll/payroll/`) | None. 2026-12-15: runs list (backend `excludeReversed` + wider search added for it), entry form with Idempotency-Key, step dialogs (calculate → review → approve → lock, reversal) with `rowVersion`, details dialog with the employees' lines (`AppGridTable`). 2026-12-24 (safe payroll): Calculate again, Reject and Cancel run with a required reason, a Reversed and cancelled section (`closedOnly`), an amount-per-employee grid for BONUS / ARREARS / ADJUSTMENT (`AppGridTable` + `appGridCell`), the employees of the chosen type and period, and in the details dialog who was left out, warnings in words, the history and "Show more" employees. Pay group is an `AppCombobox` on every page (2026-12-24, the user's request), never a select. 2026-12-24 (at the user's request): View salary sheet opens the run's **salary sheet in a new tab** (the R36 reference, on `AppReportDocument`), a blank page with no menu (`app/reports/salary-sheet/[runId]/page.tsx` → `features/hr-payroll/payroll/salary-sheet/salary-sheet-report.tsx`; `middleware.ts` guards `/reports/*`, `lib/return-path.ts` checks it as Salary Processing after a re-sign-in). It is a report (R20): sticky `AppReportToolbar` (Export Excel = the API's `GET /hr/payroll-runs/{id}/details/export`, `ExportPayrollRunSheetQuery`, the same filter as the details through `PayrollSheet.Employees`, every employee, a Total row, adapter `file: true`; Print = `app-print-area`, landscape). The heading: the company's name and address (`companyAddress` on the run DTO), Salary Sheet + period in the centre, and an **Approved / Not approved** stamp beside it on the right (under it on a phone; the user asked it aside to save space) (APPROVED or LOCKED = approved, with the latest approver and time from the history); laid out as the document a company sends to its bank (2026-12-24, at the user's request: compact, plain ruled cells, one line per row, small type, A4 landscape print where the table sizes itself to the page): the run in one ruled line (pay group, covers, run #, payment date, currency, employees, paid status), the skipped employees (screen only), the sheet (`salary-sheet-table.tsx`: a row per employee, a column per salary component, one `AppGridTable`, R28, grid id `payroll-salary-sheet`; group headers Attendance / Earnings + Gross / Deductions + Total deductions / Net pay / Employer contributions / Information; components by type, then Salary Component Setup's Sorting number, sent as each line's `sortOrder`; toggle / SL / Employee pinned left; a Total row; ID / Employee name / Designation / Department as their own columns; Notes in one line, the whole note on hover; a per-row arrow for the employee's working; neither Notes nor the arrow is printed), the net payable in words (`amount-in-words.ts`: lakh / crore for BDT and INR) beside a Total gross / Total deductions / Net payable box, signature lines Prepared by (calculate) / Reviewed by (submit-review) / Approved by (approve) / Authorised signatory with the names and days from the history, a "System-generated from O2S on …" line, and the history (not printed). Every employee is loaded, 200 per request; the old details dialog is gone. |
| Attendance (`features/hr-payroll/attendance/`) | None. 2026-12-15: tabs Days / Punches / Corrections / Overtime / Device keys / Vendor APIs (URL `?view=`), each a server list with only its Params as filters; actions per tab in the header (Derive, Manual punch, Request overtime, New device key, Add vendor API) and per row; one action dialog with a read-only result after save (the device key's secret shown once with Copy); the vendor API dialog fixed (top-level headers / query / body, PUT). The session-only "Recent operations" log and "More actions" menu were replaced by these lists. 2026-12-23: the action dialog's fields are h-7 (they were h-8), as the other HR forms. 2026-12-24: worked-out and approved overtime side by side (payroll pays the approved), Request overtime on a worked holiday / weekly off too, Request worked-out and Decide pending in the Overtime view's header (a range at once), the part of a day on leave (list and correction), and what Derive left out. 2026-12-24 (device / vendor fixes): an optional Company (`AppCombobox` + R18 link) on New device key and the vendor API dialog, shown in both lists; Last sync shows what the last run did (fetched / new / already there / refused with the reasons, how many will be tried again); a sync with refused punches is a warning toast; Test request lists the sample events that would be refused. 2026-12-25 (at the user's request): the vendor API dialog holds **several secrets** (`AppGridTable`, grid id `attendance-pull-secrets`: location, key, hidden value; Add secret in the section's header, at most 10; a saved one left blank keeps its value) and lands on R32's view after a save (it stayed in its edit form). 2026-12-25 (at the user's request): the vendor API dialog's **Field mapping** is always visible (it showed only after a successful test): an `AppGridTable` (R28, grid id `attendance-pull-mapping`) with a row per O2S punch field (required first: Punch date/time `*`, Employee code / Employee UUID `* (either)`; then External event ID, Direction, Device identifier, Metadata; a Bangla hint each), a typed Vendor property box per row (R24 keyboard column; a `datalist` of the test's `availablePaths`; empty = not mapped; trimmed and blanks dropped in `pullDraftPayload`), and a Sample value column from the test's first item (`readVendorPath` mirrors the API's `ReadPath`; Direction shows `raw → IN/OUT/UNKNOWN` through the map). An amber note lists what activation still needs; Test request is an R22-size button in the section's header; the Direction value map moved under the table with a Bangla explanation; the old tick-and-pick mapper and the Saved mappings list are gone. The dialog's help lines are Bangla (R34) and its selects the default h-7. Also 2026-12-25: the Derive dialog's description and Finalize hint rewritten in plainer Bangla. 2027-01-01 (at the user's request): the Punches view has the template / upload dropdown (`HrSetupFileMenu` with `canExport={false}`, U1–U15 but U8): Employee Code, Punch Date Time, Direction, Device, no event id (the API makes it). It replaces: the file's employees' punches on their rows' dates are deleted for good, after a red warning with the count and a destructive "Delete previous & save punches"; the preview's Details column shows each time as it was read. |
| HR Reports (`features/hr-payroll/reports/`) | None. 2026-12-15: inline filters run the report (no Generate dialog; `fromDate` / `toDate` as the API reads them), `AppReportToolbar` (Export Excel, Print, PDF — refused for Bangla), `app-print-area`, "Downloads this session" secondary section, Bulk payslips dialog (locked runs, pdf / xlsx). 2026-12-23: Bulk payslips is an `AppActionButton` (R35); the payslips dialog's fields are h-7 as the other HR forms. |
| Shifts, Rosters, Loans, Statutory Rules, Imports, Salary Structure (`features/hr-payroll/*`) | None. 2026-12-15 on the HR kit. 2026-12-23 (at the user's request): Salary Structure holds only the salary structures, with a Delete row action (a version no payroll used, `lockedDate` empty; the API also refuses one an assignment uses) and a Bangla confirm. Salary Assignment is a page of its own (`features/hr-payroll/salary-assignment/`, `/hr-payroll/salary-assignment`, menu "Salary Assignment", sidebar: Employee, Salary Structure, Salary Assignment since 2026-12-24, at the user's request): the assignments as the active section (Employee filter, 10 per page, page-size options), Assign salary in the header, a Delete row action (409 while a calculated payroll used it), the dialogs' structure picker is a combobox (`loadSalaryStructureOptions`, since 2026-12-24 at the user's request) with an R18 link to Salary Structure; the HR home's "No salary assigned" and "Salaries assigned" open it. Salary Structure has Edit (until a submitted, approved or locked payroll was made with it: `paidUntil`; then New version) and soft delete with the banner and the deleted section since 2026-12-24 (at the user's request); R32's view mode since 2026-12-25 (the first page on it): after Save the dialog stays open as the **read-only view** of the saved structure (read back with `GET /{id}`), whose footer has Add New (an empty form) and Edit (disabled with a reason once `paidUntil` is set) beside Close, through `HrFormDialog`'s `footerActions`; the row's View shows the same buttons; its Formula cells are buttons that open the formula dialog (`component/salary-formula-dialog.tsx`: keypad, the structure's components, payroll values and functions, a check and an example result from `salary-formula.ts`, which mirrors the API's `FormulaEngine`: change both together; since 2026-12-25, at the user's request, the Formula box and the keypad (the app's 4-column layout, as TNA's: `( ) / *`, `7 8 9 -`, `4 5 6 +`, `1 2 3 %`, `0 . , ⌫`; only the keys smaller) are a compact strip pinned under the header, and only Formula examples, Salary components, Payroll values and Functions scroll under it; the example values are small bottom-border-only number boxes ("Example <Label in Title Case>" + box, e.g. "Example Base Amount"; no spinner) in the line under the formula, right before "Example result", never saved; Formula examples is collapsible and always starts collapsed; Formula examples (`FORMULA_EXAMPLES` in `salary-formula.ts`: payroll values only, each with its own values, a Bangla note and its worked result) puts a formula into the box when it or its Use button is clicked, replacing what is there); Salary Assignment has no soft delete in the API (R8's banner / R14 do not apply there). 2026-12-24: Salary Assignment rows have Revise salary, Edit and Delete; one dialog for assign / revise / edit (stays open as the edit form after Save, R32), showing the current salary and until when payroll paid it (then only the end date is open). Its Currency may stay empty: the API takes the HR settings' currency. 2026-12-24 (tax and provident fund): Statutory Rules' form has real fields instead of raw JSON (`statutory-rules.types.ts`: pack, Income tax with a brackets keyboard grid, Provident fund; rules without a field are kept as they were), a "New version from this" row action, and Seed opens the draft; the payroll details show each employee's tax and provident fund working; Employee Setup's Tax status is a select. 2026-12-24 (at the user's request): the page, menu, files and API routes once named Compensation are Salary Structure (`features/hr-payroll/salary-structure/`, `/hr-payroll/salary-structure`, `/hr/salary-structure`, `/hr/salary-assignment`); the old page path redirects. 2026-12-24 (at the user's request): Salary Assignment has **Bulk assign** in the header (`component/salary-bulk-dialog.tsx`): Department / Designation / Grade / Pay group filters and a keyboard grid of the employees they match, ticked, each with a base amount ("Fill ticked"); one structure and period, saved for all or nobody, then the dialog closes (R32 has no single record to stay on). The filters, ticks and grid are shared: `features/hr-payroll/shared/hr-bulk-employees.tsx`. Both bulk dialogs open at a fixed full height (`HrFormDialog`'s `fillHeight`, at the user's request) so loading the employees never resizes them; from `sm` up the grid fills the rest and scrolls under its header. 2026-12-26 (at the user's request): shifts and salary structures have an optional company and the `HrSetupFileMenu` dropdown, as the HR core masters; a new version keeps the structure's company, an uploaded structure is a draft. 2026-12-26 (at the user's request): Shift Setup's Hours column shows the 12-hour form under the 24-hour one (`shiftTime12Hour`), in both lists and the mobile cards. |
| Roster Management: Bulk assign (`features/hr-payroll/rosters/component/roster-bulk-dialog.tsx`) | None. 2026-12-25 (at the user's request, as Pay Group Assignment's): **Bulk assign** in the header, on the shared `hr-bulk-employees.tsx`: one Shift, Weekly-off days and period for the ticked employees, all or nobody; those without a roster are ticked at first, ticking one who has a roster ends it the day before (needs Update). It closes after saving (R32: no single record). The weekly-off toggles are shared with the form (`component/weekly-off-days-field.tsx`). 2026-12-25 (at the user's request): the list has Department and Designation filters (the employee's present ones; `departmentId` / `designationId` added to `RosterAssignmentParams`). The page is company-based (the API's `CompanyScope.ScopedMenus`): the list, Bulk assign and the employee pickers hold the URL's company only, so there is no Company filter. Salary Assignment, Pay Group Assignment, Attendance, Leave, Loans and HR Reports are the same (2026-12-25): no Company filter on their lists, reports or the shared bulk filters; the API's `EmployeeScope.CompanyScreens` limits them. |
| Pay Group Assignment (`features/hr-payroll/pay-group-assignment/`, `/hr-payroll/pay-group-assignment`, menu "Pay Group Assignment") | None. New 2026-12-24 (at the user's request): each employee's pay groups by date (filters Employee, Pay group, Department, Status, which opens on Current), Assign pay group and Bulk assign in the header, row actions Change pay group / Edit / Delete; the edit form stays open after Save (R32) and, once a payroll was made since the row started (`paidUntil`), only the remarks change. No soft delete in the API (R8's banner / R14 do not apply). |
| Material Groups (`features/app-config/material-groups/`) | None. Brought to R1–R17 on 2026-12-01 (Description filter removed, at the user's request). |
| Modules, Menus (`features/app-config/module-entry/`, `menu/`) | R5: the sidebar items have no `permissionMenuName` on purpose (the user's decision, 2026-12-01): only global admins see them, as both tables are shared by every organization. The rest brought to R1–R18 on 2026-12-01 (Module's Module key filter, and the fields O2S does not store — Module key and Description, Menu's Description — removed, at the user's request). |
| Job Entry (`features/merchandising/jobs/`) | None that apply. 2026-12-17, fourth request (at the user's request): the row menu has **Set reminder** and the list a **Reminders** column (desktop and mobile card): the signed-in user's own reminders on the job (`useRowReminders(ctx, "job", ids)` → `/support/reminder/counts`; `ReminderCountCell`: a bell + pending count, the next time on hover); both open the shared `RecordRemindersDialog` (`features/reminders/component/record-reminders-dialog.tsx`: the reminders already set with Cancel / Delete and a link to the Reminders page, and an R24 / R28 grid of new ones — what, day, time — each saved as a reminder with page "Job" + the job id; titles suggested while typing, e.g. Fabric dyeing approval, Accessories receive). 2026-12-17, third request: the header's PO Summary is the shared `AppActionButton` (R35; it was h-6 beside the h-7 Refresh / New). 2026-12-17, second request (at the user's request): Add by style's table fits its dialog (Size 96px, Quantity takes the rest: `AppGridColumn.fill`, a column that fills the width while it has no saved width; the wrapper scrolls sideways instead of clipping); Basic Info's Export is an item of the template / upload menu (`AppBulkUploadMenu`'s `actions`, edit mode only), whose download item reads "Download PO details template" (`downloadLabel`); the PO Summary dialog loads a PO's summary as soon as it is picked (no Search button; a single PO handed in by the list loads on open; the latest pick wins), and its combobox lost the page-level `contentClassName` (R26); the editor's Configuration is an icon beside the title on mobile (`titleEnd`, R29). Earlier the same day: every PO Details value cell (PO, Style, Size, Color, Season, Qty, FOB, CM/Dzn, Delivery, Cutting %, Remarks; desktop table and mobile cards) has a fill-down menu (`component/job-fill-down.tsx`: a size-3.5 button on the cell's bottom-right corner, shown on hover / focus and always on touch screens) with Fill down by PO, Style, Color, Size, PO & Style, PO & Color, PO & Size, PO & Style & Color, PO & Style & Size: the cell's value onto the rows **below** whose keys equal the row's own (PO compared trimmed, any case); each mode shows its row count, a mode that matches on the cell's own column ("matched on") or needs a key the row lacks ("no style") is disabled; a style filled down takes its agreed FOB (`onDetailStylesPicked`); a toast says how many rows. R31 fixed the same day: Total FOB is text, not a read-only input (desktop and mobile). 2026-12-11 (M-13): the editor has a **Confirmation & Amendments** section (edit mode; `component/job-confirmation-section.tsx`, calls in `job.api.ts` through gmt-costing's `request`): Confirm order (date dialog) / Unconfirm (while no history) as R22 header buttons, a Confirmed badge, and while the job is confirmed and the form changes a tracked value (`jobTrackedChanges`: lines paired by PO + style + colour + size; quantity, FOB, CM, delivery date, added / removed lines, company) an Amendment / Correction panel (reason; an amendment's date, buyer reference, buyer's file through `/support/file` with the L/C pages' `LcFileField`, buyer confirmed on / by), sent with the save (`withAmendment`); the History table (R28 `AppGridTable`, line changes before → after, pinned pencil → `JobAmendmentEditDialog`, R16 / R21 / R30); the buyer combobox is locked once confirmed. A step or a history edit updates only the stored job's confirmation and history, keeping typed edits. List: Order column (Confirmed · Amd n, the date), Order / Amendment filters (`isConfirmed` / `isAmended`), the row menu pinned narrow on the right in both sections (R22). R33 met: scroll spy on the viewport (ref callback) and the selected card outlined in blue. R26: the old `contentClassName="rounded-lg"` dropped. R34: the delete / restore, AI Assist, Add by style, PO Summary and PO upload dialog descriptions in Bangla. Before that (2026-12-05): R28 met on 2026-12-05: PO Details, AI Assist, Add by style, PO Summary and the PO upload report tables are `AppGridTable`s. Configuration (2026-12-05, at the user's request): the editor's footer, left side, has the shared `DocumentNumberFormatPopover` (`components/app-document-number-format.tsx`): the organization's job number format, page setting `job-document-number-format` (`SUP_PAGE_CONFIGURATION_INFO`, organization row; the API's `DocumentNumberGenerator` reads it before `CONFIG_APP_PAGE_CONFIGURATION`, `DocumentNumberFormat.Problem` checks it on save), an input that keeps `{{Placeholder}}`s whole with the options as chips under it, a preview, Save / Default; organization admins only; a save reads the next number again. R30 (Cancel / Save `sm:w-32`), R32 (Save keeps the editor open: a new job reopens as its edit form, an edit is read back) and R34 (page and dialog descriptions, the Active help line in Bangla) met on 2026-12-05. Before that: None that apply. Brought to R1–R18 on 2026-12-03: `ModulePageHeader` (PO Summary in `actions`), `accessKey` / `requestKey` loader as Buyers, `AppDataSection` sections with `job-filters.tsx` (PO Number, Company, Buyer, Merchandiser — `JobParams.merchandiserId` added to the API for it, at the user's request — Order Type, Status), deleted section collapsible and collapsed, compact fixed header / footer bars on the big editor, the PO summary dialog mounted only while open (no reset effect). R4 / add-on C: the PO details upload fills the form, so it stays in the form's PO Details card (`AppBulkUploadMenu`), needs Read and no organization-admin save (U1 / U2 / U5 / U12 do not apply); the API generates the .xlsx template, `component/job-po-upload-dialog.tsx` shows the U3 report with quick add / Activate through the Style, Color and Size services under their own grants, then "Add N lines". The upload sends the form's buyer (picked first): a style of another buyer and a repeated PO + style + color + size row are row errors, and a line the form already has (`jobLineKey`) is updated in place, not added again. Export (2026-12-03, at the user's request): not on the list page; in the editor, edit mode only, an Export button in the Basic Info header downloads that job's lines as saved (`GET .../job/export?jobId=`, a row per job line). The Basic Info header (compact, title left, buttons level with it on the right) also holds the PO details buttons: template / upload menu, PO Summary, AI Assist; Add row is in the PO Details header (2026-12-03, at the user's request); every header button is GMT costing's size (`APP_FORM_SECTION_BUTTON_CLASS`, size-3 icons, the menu `compact`), in blue; Basic Info's fields are compact (`gap-y-1.5`, label close to its input); the PO Summary dialog is a report (R20: `AppReportToolbar` under its search, Export Excel = `GET .../job/po-summary/export`, totals + lines sheets; Print = its results), and its header / footer bars are R16's. PO Details (2026-12-03, at the user's request): R24 keyboard grid (desktop table and mobile cards, one grid id), a Duplicate button per row, row checkboxes with a bulk bar (Change PO number, Change delivery date, Duplicate, Remove, Clear) and "Add by style" in the PO Details header (`component/job-style-sizes-dialog.tsx`: pick a style of the job's buyer, its sizes listed with a quantity each, a row per ticked size with the given PO, color and delivery date; a size already in the grid for that PO + style + color is left out with a warning). 2026-12-10 (M-17): the Status card's Commission block (`CommissionRateFields forJob`: "The buyer's rate" (null) / None / Percent / Per piece), sent on every save. 2026-12-13 (M-04): Basic Info has a Price Quotation combobox (the buyer's accepted quotations, `job/price-quotation-options`; R18 link; cleared when the buyer changes; `priceQuotationId` sent on every save); picking a style on a line (or Add by style) sets its FOB to the latest agreed price for the buyer + style (`job/agreed-price`, a toast says which quotation); the route reads `?fromQuotation=` (Price Quotations' Create job): a new job with the buyer, the quotation and a line per style at the agreed price, the address then cleared. 2026-12-11 (M-19): PO Details has a Season column (desktop and mobile; R24 grid column 4, R28 resizable, R18 link in the heading and the mobile label) that carries over from the line above to a new row, sent on every line (an update replaces the lines); the PO upload leaves it empty; Season filter in `job-filters.tsx` (`JobParams.seasonId` = jobs with a line of it). 2026-12-15 (M-20): a Team filter (`JobParams.merchandiserTeamId`, the organization's merchandiser teams by name; the export takes it too) and the buyer's team under the Buyer cell (active and deleted lists). |
| Order Placement (`features/merchandising/order-placement/`) | None that apply. Brought to R1–R24 on 2026-12-03: `ModulePageHeader` (Total / Placed / Deleted / Recently deleted), `accessKey` / `requestKey` loader as Job Entry, `AppDataSection` sections with `component/order-placement-filters.tsx` (PO Number, Buyer, Job, Currency, Company = the supplier, Placement Date, Status — all `OrderPlacementParams`; the PO Number filter was ignored until `poNo` was added to the API, the adapter renames `pono`), no Search button, deleted section collapsible and collapsed, row menus pinned right (R22). Restore and Delete permanently both need Delete, as `SoftDeleteRoutes`. Editor: R16 bars and buttons, R21 save icon, R22 compact Basic Info, R24 keyboard grid on Company CM/Dzn, Company FOB and Shipment (Ctrl/Cmd+D fill down kept). A placement belongs to its job's company: both lists show the top bar's company only, and the form's job picker offers only jobs of the picked buyer in that company (`numbers-by-buyer?companyId=`). Payload sends `null` to clear an optional field (R7). 2026-12-13 (M-09): Basic Info has a Company Quotation combobox after Job (`order-placement.api.ts` → `order-placement/company-quotation-options?jobId`, the job's SELECTED quotations; R18 link to Company Quotations; disabled without a job, cleared when the buyer or job changes; a Bangla help line under it): a pick sets the company to the chosen supplier and copies its FOB / CM per dozen onto the lines of its style (totals worked out again); `companyQuotationId` sent on every save. The same change brought the page to R30–R34: Cancel / Save `sm:w-32` (R30), R31 already met (totals are text), Save keeps the editor open (R32: a new placement reopens as its edit form, an edit is read back through `loadEditor`), R33 scroll spy on the viewport and the selected card outlined in blue, R34 page / dialog / delete / restore descriptions and the grid and Placed help lines in Bangla; R18: the Company link now opens Suppliers (the company of a placement is a supplier). |
| TNA (`features/merchandising/tna/`) | None that apply. 2026-12-17 (at the user's request): **Set reminder** in the row menu (now shown to every reader) and a **Reminders** column (desktop and mobile) open the shared `RecordRemindersDialog` with the TNA's tasks (read with the TNA, the list carries none): each new row picks its task, which fills its title and its day (the execution date while ahead), saved with page "TNA Task" + the task row's id and the TNA as the record; in the editor every saved task row has a bell (desktop actions column, now 92px, and mobile card) that opens it with that task picked. Brought to R1–R24 on 2026-12-03: R5 — the sidebar item checked "TNA Task Setup" (= O2S "TNA Task"), so users with the "TNA" grant the page and API check never saw it; now `permissionMenuName: "TNA"`. `ModulePageHeader` (Total / Active / Deleted / Recently deleted; Report in `actions`), `accessKey` / `requestKey` loader as Order Placement (the form's task options keyed the same way, read again when the task dialog changes them), `AppDataSection` sections with `component/tna-filters.tsx` (Buyer, Job of that buyer, Lead Time — all `TnaParams`), no Search button, deleted section collapsible and collapsed, row menus pinned right; Restore and Delete permanently both need Delete (Restore needed Update before). Editor: the react-hook-form is mounted while open and again once an edited record has loaded (no reset effect, R2), the job picker loads the buyer's jobs itself, the detail grid is a plain table (no `useReactTable`, R10) with R24 keys on Task / Execution date / Days and the row actions pinned, R22 section card and header buttons, R16 bars and buttons (start-date, revision and import dialogs too; the formula dialog is no longer full-screen on mobile). The task dialog and the import dialog load without setState in effects. R7: a row added in edit mode was sent with its client key as id, which the API refuses ("TNA line … does not belong to this TNA"); a new row now goes without one, and cleared text goes as `null`. TNA is per organization (not a company-based screen). Rows are still ordered by HTML5 drag (R22's `useRowReorder` not adopted). |
| Reports: TNA Report, HR Reports, PO Summary | R20 met since 2026-12-03 (`AppReportToolbar`; TNA Report's Excel is the API's `GET .../tna/report/excel`, no longer the browser's HTML `.xls`; HR Reports exports the previewed report with `format=xlsx`). TNA Report and HR Reports are not otherwise audited against R1–R18 (their own headers and forms). R36 (2026-12-24, the report design) not yet applied to any of them: TNA Report and HR Reports keep their pages and get R36's printable body when touched; PO Summary is a report of one PO, so it moves to a new blank tab (`/reports/po-summary/…`) when touched. |
| Delivery Terms / Ship Modes / Ports of Loading / Payment Terms (`features/merchandising/{delivery-terms,ship-modes,ports-of-loading,payment-terms}/`) | None. Built 2026-12-05 from the templates for the Work Order's terms (`/merchandising/masters/...`, sidebar Merchandising → Masters, menus "Delivery Term" / "Ship Mode" / "Port of Loading" / "Payment Term"): name, description, active; Port of Loading adds a Country combobox (R18 link to Countries) and column. Soft delete, deleted section collapsed, Bangla descriptions. |
| Banks (`features/merchandising/banks/`) | None. Built 2026-12-15 (M-21) from the Port of Loading page (`/commercial/masters/banks`, sidebar Commercial → Masters → Banks, menu "Bank"; `crudRules("bank", …/bank)` with `countryName` / `displayName` stripped in `toO2s`): Bank (required), Branch, SWIFT (upper-cased), Routing No., Country (combobox, R18 link to Countries), Contact Person, Phone, Email, Address, Description, Active, in a two-column R25 body. List: Bank (name / branch), Country, SWIFT / Routing, Contact, Status, R27 audit; filters Bank (name or branch), SWIFT, Country (combobox, at once), Status. Soft delete, deleted section collapsed, Bangla descriptions. `bank.options.ts` (`loadBankOptions`, `BANK_LIST_PAGE`) and `component/bank-picker-field.tsx` are what the L/C, PI, receipt and payment editors use. |
| Sample Management (`features/merchandising/sample-requests/`) | None. Built 2026-12-08 (M-05) on Work Orders' patterns, calling the O2S routes directly (`sample-request.api.ts` through gmt-costing's `request`; no adapter rule, no files). Route `/merchandising/production/orders/samples`, sidebar Merchandising → Samples & Approvals → Sample Management (`permissionMenuName` = O2S menu "Sample Management"), organization-wide (no company). Header: Total / Deleted badges, Refresh, New. List: Sample No + type, Buyer / Style, Job / PO, Supplier, Required (Overdue badge), Pcs, Last Round (# · date, courier · AWB), Status badge, R27 audit, pinned row menu (Edit / View, Send sample, Record feedback, Reopen, Cancel, Delete while no round). Filters = `SampleRequestParams` (Sample No, Sample Type (combobox, `sampleTypeId`), Buyer, Style of the buyer, Supplier, Status, Overdue, Required from / to). Editor (R16 bars, R30 `sm:w-20`, R32 stays open, R21 save icon): Request card (Sample Type combobox of the Sample Type master with an R18 link, since 2026-12-08; dates, Buyer → Style → Job (`/job-options`) → PO (`/job-po-options`) cascade, each change clearing what depends on it, R18 links; Buyer / Style / Type locked once a round is sent), Lines grid (Colour, Size, Pcs, Remarks; R24 keyboard, R28 resizable, R31 text when read only), Rounds card (R28 table, Send sample, per-round menu: Correct dispatch, Record / Change feedback on the latest, Take back the latest unanswered; file download); footer Configuration (R29) = the "Sample Management" number format (`sample-management-document-number-format`, default `SMP-{{GrossSerial}}`). Round dialog (`component/sample-round-dialog.tsx`): send / correct dispatch, feedback (decision, date, commented by, comments, file upload through `/support/file`), cancel reason. A round step refreshes the editor's status and rounds only, keeping typed edits. Deleted section collapsible, collapsed (R14). Descriptions in Bangla (R34). |
| Sample Types (`features/merchandising/sample-types/`) | None. Built 2026-12-08 from the Delivery Term page (`/merchandising/masters/sample-types`, sidebar Merchandising → Masters → Sample Type Setup, menu "Sample Type", `crudRules("sample-type")`): name, description, active; soft delete, deleted section collapsed, Bangla descriptions. Sample Management's Sample Type combobox lists the active ones. |
| Seasons (`features/merchandising/seasons/`) | None. Built 2026-12-11 (M-19) from the Sample Type page (`/merchandising/masters/seasons`, sidebar Merchandising → Masters → Core → Season Setup, menu "Season" via `MENU_NAME_TO_O2S`, `crudRules("season")`): name, start / end day (`AppDatePicker`, the end not before the start, checked in the form and the API), description, active; list column Period; soft delete, deleted section collapsed (R14), Bangla descriptions (R34). Job Entry's PO Details Season column lists the active ones. |
| Brands / Buyer Departments (`features/merchandising/{brands,buyer-departments}/`) | None. Built 2026-12-11 (M-19) from the Port of Loading page (`/merchandising/masters/brands`, `/buyer-departments`; Brand Setup / Buyer Department Setup → menus "Brand" / "Buyer Department"; `crudRules` with `buyerName` stripped in `toO2s`): Buyer (required combobox first, R18 link to Buyers, buyer select-options), name (unique per buyer), description, active; Buyer column and a Buyer filter (combobox, applies at once; `buyerId` is in the Params), the buyer under the name on mobile cards. Soft delete, deleted section collapsed, Bangla descriptions. The Style form's Brand / Buyer Department pickers list the style's buyer's active ones. |
| Approvals (`features/merchandising/approvals/`) | None. Built 2026-12-08 (M-07) from the Sample Management page, calling `/merchandising/approval` directly (`approval.api.ts` through gmt-costing's `request`; no adapter rule). Route `/merchandising/production/orders/approvals`, sidebar Samples & Approvals → Approvals (`permissionMenuName` "Approvals"), organization-wide. List: Approval No + type, Buyer / Style, Colour, Item / Supplier, Job / PO, Required (Overdue badge), Last Round (# · date, options), Status + approved option, R27 audit, pinned row menu. Filters = `ApprovalParams` (No, Type select, Buyer, Style, Colour, Supplier, Status, Overdue, Required from / to). Editor: Type select (locked once a round is sent), dates, Buyer → Style → Job → PO cascade, Colour, Supplier, Material (R18 links), Buyer Reference, Item Description, Remarks, Approved Option (read only); Rounds card with Options Sent / Approved columns; footer Configuration (R29) = "Approvals" format (`approvals-document-number-format`, default `APR-{{GrossSerial}}`). Round dialog: Options Sent on dispatch; on approval the Approved Option is a select of the options (2+), the only one (1) or free text (none). Deleted section collapsed (R14). Bangla descriptions (R34). |
| Work Orders (`features/merchandising/work-orders/`) | None that apply. Reworked on 2026-12-05 (at the user's request) into supplier work orders of four types — Accessories, Fabric Purchase (type FABRIC_PURCHASE, until 2026-12-06 Fabric / FABRIC), Yarn, Embellishment — whose constants (label, number format, default format, Configuration key prefix `<workOrderType>`: `accessories-work-order`, …) live in `work-order.const.ts` for any page to import. Header: Total / Deleted badges, Refresh and a split New button (shared `components/app-split-add-button.tsx`): the button opens the type picked last in this browser (localStorage `work-order:last-type`, a per-browser convenience), its arrow lists the four types and opens the one picked (and remembers it). No list Export (removed at the user's request). Each type has its own dialog (`component/work-order-type-dialogs.tsx`: title, Bangla description, its own line columns — Accessories: Item, Item Color, Size / Spec, GMT Color; Fabric: Fabric, Fabric Color, GSM, Dia, Fabric Form; Yarn: Yarn, Count / Composition, Yarn Color, Lot; Embellishment: Embellishment, Style of the job's buyer, GMT Part, GMT Color) on the shared shell `component/work-order-form-dialog.tsx` (Order: WO No, WO Date, Job, Buyer from the job, Supplier, Currency with R18 links; lines with Unit (material types, the material's unit filled in) / Qty / Rate / Delivery Date / Remarks / Amount, R24 keyboard grid, R28 resizable, R31 text, lookup column headings link to their lists (R22), Add row; Terms; Status and Revisions; R16 bars, R30 `sm:w-20`, R32 stays open). Each type dialog's footer has its own Configuration (R29): the type's document number format, organization page setting `<workOrderType>-document-number-format` (`accessories-work-order-document-number-format`, `fabric-purchase-…`, `yarn-…`, `embellishment-…`; defaults AWO- / FWO- / YWO- / EWO-{{GrossSerial}}, a series per type). The material types' Configuration also holds **Item groups** (`<workOrderType>-item-group-names`, e.g. `accessories-work-order-item-group-names`, organization scope, organization admins only; `work-order.settings.ts`): the Item picker lists only those material groups (empty = every material). Terms (2026-12-05): Delivery Term, Ship Mode, Port of Loading, Payment Term are lazy comboboxes (optional) with R18 links to their own pages. Lines (2026-12-06): Buyer, Job (required), PO and Style are the first line columns of every type (one work order covers several jobs of its company; the Order card has no Job / Buyer, edit mode shows the Company): Buyer narrows Job, Job fills Buyer and narrows PO (`/work-order/job-po-options`) and Style (`/job-style-options`, of the PO when picked); another buyer / job / PO clears what depends on it; the dialog keeps one loader per value so pickers reload only when it changes; a new row starts with the row above's four. The list shows the lines' jobs, POs (under WO No) and buyers. Edit opens the record's own type's dialog; in edit mode the Order header has Issue and an Export dropdown (PDF / Excel). List: WO Type first column (badge), WO No + Job, WO Date, Supplier, Buyer, Qty, Amount, Status, R27 audit, pinned row menu (Edit / View, Issue to supplier, Record acknowledgement, Cancel, Export PDF, Export Excel, Delete draft). Filters = `WorkOrderParams` (WO Type, WO number, Buyer, Job, Supplier, WO date from / to, Status). Deleted section collapsible, collapsed (R14). Descriptions in Bangla (R34). |
| Shipments (`features/merchandising/shipments/`) | None. Built 2026-12-08 (M-14) from the Approvals page, calling `/merchandising/shipment` directly (`shipment.api.ts` through gmt-costing's `request`; no adapter rule). Route `/merchandising/production/orders/shipments`, sidebar Shipping → Shipments (`permissionMenuName` "Shipment"), company-based (the adapter's `x-company-id`; the list is the top bar's company). Header: Total / Deleted badges, Refresh, New shipment. List: Shipment No + buyer, Job / PO / Style, Qty, Route / Forwarder, Booking / Vessel, Ex-Factory plan / actual (Overdue badge), ETD / ETA, Status (+ arrival day), R27 audit, pinned row menu (Edit / View, Book, Mark shipped, Mark arrived, Reopen, Back to …, Cancel, Delete while Planned / Cancelled). Filters = `ShipmentParams` (No, Buyer, PO No, Style of the buyer, Forwarder, Ship Mode, Port of Discharge, Status, Overdue, planned / actual ex-factory from / to). Editor (R16, R22 section cards, R30 `sm:w-20`, R32, R21): Shipment card (No, Company read only, Buyer (locked once shipped), Planned Ex-Factory, Booked On, actual ex-factory / arrival correctable once gone, Cancelled; the status steps as R22 header buttons), Route & Booking (R18 links to Ship Modes, Delivery Terms, Ports of Loading / Discharge, Forwarders; ship mode / forwarder / ETD marked required while booked), Cargo, PO Lines grid (R24 keyboard on Qty / Remarks, R28, R31 text for Order / Other Ship. / Balance and when locked; Balance amber below 0) with Add PO lines (`component/shipment-lines-dialog.tsx`: Job (`/job-options`, R18) → PO → `/po-lines` with checkboxes, the lines with something left ticked, qty = balance); footer Configuration (R29) = "Shipment" format (`shipment-document-number-format`, default `SHP-{{GrossSerial}}`). Step dialog (ship / arrive date, cancel reason), confirm dialogs for Book / Reopen / Back to; a step reloads the editor. Deleted section collapsed (R14). Bangla descriptions (R34). 2026-12-09: the Add PO lines dialog `sm:max-w-5xl` (it kept the base dialog's `sm:max-w-sm` and cut off Balance) and the step dialog full width on phones (R16 / R25); "1 row" in the PO Lines badge. 2026-12-09 (M-15): the Cargo card shows the shipment's packing list and commercial invoice (R18 links, invoice status badge, a note while the invoice is issued), and its cartons / weights / CBM are read only while a packing list exists (they are its totals). 2026-12-10 (M-12): Status column and the mobile card carry a QC badge (passed / failed / pending, the inspection numbers as its tooltip) once a final inspection is completed on it; the Cargo card shows Final Inspection (badge + numbers, R18 link to Inspections). |
| Quality Inspections (`features/merchandising/quality-inspections/`) | None. Built 2026-12-10 (M-12) on the shared payment pieces (`usePaymentDocuments`, `payment-common.tsx` editor shell / deleted section; the deleted section's third column got an `amountHeader` prop, "Defects Found" here), calling `/merchandising/quality-inspection` directly; the report PDF passes through the adapter's file rule (shared with the Packing List / Commercial Invoice files, which had none before). Route `/quality/inspections`, sidebar Quality → Inspections → Quality Inspections (the Quality module since 2026-12-11; `permissionMenuName` "Quality Inspection"), company-based (the list is the top bar's company). Header: Total / Deleted badges, Refresh, New inspection. List: Inspection No + type / date, Buyer / Style + job / PO / colour, Inspector / Shipment, Lot / Sample + accept numbers, Defects Found (C / Ma / Mi + defect rate), Result badge (Draft / Passed / Failed; a draft shows what the counts give), R27 audit, pinned row menu (Edit / View, Report PDF, Complete, Reopen, Delete while draft). Filters = `QualityInspectionParams` (No, Type, Buyer, Style, PO No, Inspector, Status, Result, date from / to). Editor (R16, R22 cards with Complete / Reopen / Report PDF / Delete header buttons, R32): Inspection card (No + Company read only, Type, Date, Buyer → Style → Job (R18 links; job of the selected company) → PO → Colour, Shipment for FINAL only, Inspector, Agency, Order / Shipment qty read only), AQL Plan (lot, sample, AQLs, accept numbers, found vs accepted per severity, defect rate), Defects grid (R24 keyboard on name / pieces / remarks, name suggestions from `/defect-options`, severity select, Add defect), Report & Remarks (file upload / download, remarks); footer Configuration (R29) = "Quality Inspection" format (`QI-{{GrossSerial}}`) + a "By the counts" badge. Complete dialog: result by the counts or Failed by hand (never Pass over failing counts); Reopen confirm; a step reloads the editor. Completed = read only. Deleted section collapsed (R14). Bangla descriptions (R34). |
| Packing Lists (`features/merchandising/packing-lists/`) | None. Built 2026-12-09 (M-15) from the Shipments page, calling `/merchandising/packing-list` directly (`packing-list.api.ts` through gmt-costing's `request`; shared shipment picker and PDF / .xlsx download in `shipments/shipment-papers.api.ts`; no adapter rule). Route `/merchandising/production/orders/packing-lists`, sidebar Shipping → Packing Lists (`permissionMenuName` "Packing List"), company-based. Header: Total / Deleted badges, Refresh, New packing list. List: Packing List No + date, Shipment / Buyer, PO / Style, Cartons, Packed / Shipment pcs, N.W. / G.W. · CBM, Packed badge (All packed / n pcs not packed), R27 audit, pinned row menu (Edit / View, Export PDF, Export Excel, Delete). Filters = `PackingListParams` (No, Shipment No, Buyer, PO No, Style of the buyer, packing date from / to). Editor (R16, R22 section cards, R30, R32): Packing List card (No, Shipment picker on create (`/shipment-options`, R18 link) then read only, Packing Date, the shipment's company / buyer / status / ex-factory / route / vessel read only, Remarks; Export and Delete as R22 header buttons), Carton Runs grid (R24 keyboard on carton numbers, L / W / H, weights, remarks; R28; PO / style / colour `AppSelect`, size inputs per the group's sizes, live Ctns / Pcs per carton / Total pcs / CBM and a total row), Shipment Lines (shipment / packed / balance, live, red when over-packed); footer Configuration (R29) = "Packing List" format (default `PKL-{{GrossSerial}}`). Read only when the shipment is cancelled or without Update. Deleted section collapsed (R14). Bangla descriptions (R34). 2026-12-10: PDF / Excel downloads fixed (they had no adapter `file: true` rule, so the file was read as JSON and the download failed with "OK"). |
| Commercial Invoices (`features/merchandising/commercial-invoices/`) | None. Built 2026-12-09 (M-15) with the Packing Lists page, calling `/merchandising/commercial-invoice` directly (no adapter rule). Route `/commercial/lc/commercial-invoices`, sidebar Commercial → L/C & Invoices → Commercial Invoices (`permissionMenuName` "Commercial Invoice"), company-based. Header: Total / Deleted badges, Refresh, New invoice. List: Invoice No + date, Shipment / Buyer, PO / Style, L/C · EXP, Qty, Net Amount (currency code), Status (Draft / Issued), R27 audit, pinned row menu (Edit / View, Issue, Reopen as draft, Export PDF / Excel, Delete while a draft). Filters = `CommercialInvoiceParams` (Invoice No, Shipment No, Buyer, PO No, Style, L/C No, Status, invoice date from / to). Editor: Commercial Invoice card (No, Shipment picker on create, Invoice Date, Currency / Payment Term (R18 links), L/C No / Date, EXP No / Date, HS Code, the shipment's details read only; Issue / Reopen / Export / Delete as R22 header buttons), Parties & Goods (consignee, notify party, goods, marks), Invoice Lines grid (R24 keyboard on Unit Price / Description, R28, FOB = the default price, live amount and total; amber unit price while 0), Adjustments & Total (Less / Add rows with `AppSelect`, live gross / adjustments / net, amount in words as saved), Packing (the shipment's packing list, R18 link), Remarks; footer Configuration (R29) = "Commercial Invoice" format (default `INV-{{GrossSerial}}`). Read only when issued, the shipment is cancelled or without Update; Issue / Reopen confirmed and reload the editor. Deleted section collapsed (R14). Bangla descriptions (R34). 2026-12-09 (M-16): an Export L/C combobox in the Commercial Invoice card (the shipment's buyer's L/Cs, `loadInvoiceExportLcOptions`, R18 link to Export LCs); picking one fills L/C No and leaves L/C Date to the save (both read only while an L/C is picked, "From the export L/C on save"). 2026-12-10 (M-17): Received / Outstanding column and mobile line (issued invoices), Payment filter (`outstandingOnly`), the editor's totals add Received / Settled / Outstanding and the receipt numbers; Reopen hidden while a buyer receipt settles the invoice (the API's 409). 2026-12-10: PDF / Excel downloads fixed (they had no adapter `file: true` rule, so the file was read as JSON and the download failed with "OK"). |
| Export LCs (`features/merchandising/export-lcs/`) | None. Built 2026-12-09 (M-16) from the Shipments page, calling `/merchandising/export-lc` directly (`export-lc.api.ts` through gmt-costing's `request`; no adapter rule, the menu name matches). Route `/commercial/lc/export-lcs`, sidebar Commercial → L/C & Invoices → Export LCs (`permissionMenuName` "Export LC"), organization-wide (no company). Header: Total / Deleted badges, Refresh, New export L/C. List: L/C No (+ ELC No / type), Buyer / L/C Date, PO / Style, L/C Value, BTB / Invoiced, Last Ship / Expiry, Status, R27 audit, pinned row menu (Edit / View, Open L/C, Close, Cancel, Reopen, Delete while Draft). Filters = `ExportLcParams` (L/C No, type, Buyer, PO No, Style of the buyer, Status, L/C date and expiry from / to). Editor (R16, R22 section cards, R30, R32, R21): Export LC card (No, type, L/C No, L/C Date, Buyer and Currency (locked past Draft; a buyer change clears the lines), value, tolerance, expiry date / place, last shipment, banks, BTB limit %; status steps as R22 header buttons), Terms (R18 links to Payment / Delivery Terms, Ship Modes, Ports of Loading / Discharge; partial shipment / transshipment), Amendment card while Open (reason required, date), PO Lines grid (R24 on Qty / Unit Price, R28, R31; live amount, total vs value + tolerance) with Add PO lines (`component/export-lc-lines-dialog.tsx`: Job (R18) → `/po-lines` with checkboxes, lines held by another L/C shown but not pickable), Back to Back & Invoices usage card, Amendments log (`LcAmendmentsTable`), Remarks; footer Configuration (R29) = "Export LC" format (default `ELC-{{GrossSerial}}`). Shared pieces for the three L/C pages in `component/lc-common.tsx` (status badge, empty state, amendments table, step dialog). Deleted section collapsed (R14). Bangla descriptions (R34). R33 n/a (no section nav). 2026-12-10 (at the user's request): while Open, the Amendment card is `LcAmendmentEntryCard` (lc-common): Amendment / Correction in its header (R22 header-button size); an amendment has Reason, Amendment Date and the Bank Notice upload (`/support/file`, `amendmentFileAttachmentId`), a correction (`isCorrection`) only "What was wrong" (not numbered; title and Save become "Correct export L/C" / "Correct"); the history ("Amendments & Corrections") has an Entry badge, a Bank Notice download column and, with Update, a pinned pencil (R22) that opens `LcAmendmentEditDialog` (PUT `/{id}/amendments/{amendmentId}`: reason, an amendment's date and notice; R16 / R21 / R30; refreshes only the editor's history, keeping typed edits). 2026-12-10 (M-17): Realised (`receivedAmount`, buyer receipts on its invoices) in the list's usage column, the mobile card and the editor's usage card. 2026-12-15 (M-21): the bank fields are `BankPickerField` comboboxes (`features/merchandising/banks/component/bank-picker-field.tsx`: the organization's active banks, R18 link to Banks) sending `…BankId`; the workspace passes `bankLoader`. 2026-12-17 (at the user's request): **Set reminder** in the row menu and a **Reminders** column (desktop and mobile card) as Job Entry's: the signed-in user's own reminders on the L/C (`useRowReminders(ctx, "export-lc", ids)`), both open the shared `RecordRemindersDialog` (page "Export LC" + the L/C id); its title suggestions Last shipment date and L/C expiry bring the L/C's day along while it is ahead. |
| Proforma Invoices (`features/merchandising/proforma-invoices/`) | None. Built 2026-12-09 (M-16) from the Export LCs page, calling `/merchandising/proforma-invoice` directly (no adapter rule). Route `/commercial/lc/proforma-invoices`, sidebar Commercial → L/C & Invoices → Proforma Invoices (`permissionMenuName` "Proforma Invoice"), organization-wide. Header: Total / Deleted badges, Refresh, New proforma invoice. List: Supplier PI No (+ PI No / date), Supplier, WO / Job, Amount, Valid Until, Back to Back L/C, R27 audit, pinned row menu (Edit / View, Delete while on no back-to-back L/C). Filters = `ProformaInvoiceParams` (PI No, Supplier, WO No, on a BTB, PI date from / to). Editor (R16, R22, R30, R32, R21): Proforma Invoice card (No, Supplier PI No, PI Date, Supplier (R18; a change clears the lines), validity, terms (R18), HS code, beneficiary bank), Lines grid (R24 on Qty / Unit Price, R28, R31; WO qty / other PIs / balance as text, amber over balance, live amount and total) with Add lines (`component/proforma-invoice-lines-dialog.tsx`: Work Order of the supplier → its lines with checkboxes, qty = balance), Remarks; footer Configuration (R29) = "Proforma Invoice" format (default `PI-{{GrossSerial}}`). Read only while on a back-to-back L/C or without Update. No status steps. Deleted section collapsed (R14). Bangla descriptions (R34). 2026-12-10 (M-17): Paid / Payable column and mobile line, the editor shows Paid, Payable and the supplier payment numbers (link to Supplier Payments); a PI a payment refers to is read only and not deleted (`isLocked`, the API's 409), with a Bangla description saying why. 2026-12-15 (M-21): the bank fields are `BankPickerField` comboboxes (`features/merchandising/banks/component/bank-picker-field.tsx`: the organization's active banks, R18 link to Banks) sending `…BankId`; the workspace passes `bankLoader`. 2026-12-17 (at the user's request): **Set reminder** in the row menu and a **Reminders** column (desktop and mobile card) as Job Entry's (`useRowReminders(ctx, "proforma-invoice", ids)`, page "Proforma Invoice" + the PI id); the suggestion PI validity brings the PI's validity day along while it is ahead. |
| Back to Back LCs (`features/merchandising/back-to-back-lcs/`) | None. Built 2026-12-09 (M-16) from the Export LCs page, calling `/merchandising/back-to-back-lc` directly (no adapter rule). Route `/commercial/lc/back-to-back-lcs`, sidebar Commercial → L/C & Invoices → Back to Back LCs (`permissionMenuName` "Back to Back LC"), organization-wide. Header: Total / Deleted badges, Refresh, New back to back L/C. List: L/C No (+ BTB No), Export L/C / Buyer, Supplier / PIs, L/C Value, Expiry / Tenor, Status, R27 audit, pinned row menu (Edit / View, Open, Close, Cancel, Reopen, Delete while Draft). Filters = `BackToBackLcParams` (L/C No, Export L/C No, Supplier, Buyer, PI No, Status, application and expiry from / to). Editor (R16, R22, R30, R32, R21): Back to Back LC card (No, Export L/C (`/export-lc-options`, R18; a change clears the PIs and reads its limit), Supplier (R18), L/C No / Date (may wait for the bank; locked past Draft with the export L/C and supplier), application / expiry / last shipment, banks, terms; status steps as R22 header buttons), Limit card (export L/C value, BTB limit, other BTBs, available, this L/C; red over the limit; a new L/C's limit needs Export LC Read, else a note), Amendment card while Opened, PIs grid (R28, R31 text) with Add PIs (`component/back-to-back-lc-pis-dialog.tsx`: the supplier's free PIs in the export L/C's currency, all ticked), Amendments log, Remarks; footer Configuration (R29) = "Back to Back LC" format (default `BTB-{{GrossSerial}}`). Deleted section collapsed (R14). Bangla descriptions (R34). 2026-12-10: Amendment / Correction, bank notice and history-row edit as Export LCs (the shared `LcAmendmentEntryCard`, `LcAmendmentsTable`, `LcAmendmentEditDialog`). 2026-12-10 (M-17): L/C Value / Paid column, Paid in the mobile card and the editor (Paid to Supplier); Cancel hidden once its PIs are paid on (the API's 409). 2026-12-15 (M-21): the bank fields are `BankPickerField` comboboxes (`features/merchandising/banks/component/bank-picker-field.tsx`: the organization's active banks, R18 link to Banks) sending `…BankId`; the workspace passes `bankLoader`. 2026-12-17 (at the user's request): **Set reminder** in the row menu and a **Reminders** column (desktop and mobile card) as Job Entry's (`useRowReminders(ctx, "back-to-back-lc", ids)`, page "Back to Back LC" + the L/C id); the suggestions Last shipment date and L/C expiry bring the L/C's day along while it is ahead. |
| Buyer Receipts (`features/merchandising/buyer-receipts/`) | None. Built 2026-12-10 (M-17) on the shared payment pieces (`features/merchandising/payments/`: `usePaymentDocuments` hook, `payment-common.tsx` editor shell / picker / deleted section, `payment.api.ts`), calling `/merchandising/buyer-receipt` directly (no adapter rule, the menu name matches). Route `/commercial/payments/buyer-receipts`, sidebar Commercial → Payments → Buyer Receipts. Filters as `BuyerReceiptParams`; editor: buyer, currency, date (not in the future), bank, reference, received, bank charges, net credited; lines from the issued-invoice picker (received + deduction ≤ outstanding); number-format Configuration (`RCV-`); R32 reload after save; deleted list collapsed. 2026-12-11 (M-18): a Claim column in the lines grid (combobox `loadReceiptClaimOptions`: the buyer's agreed claims in the receipt's currency, "CLM-x · balance n"); a line with a claim needs a deduction, and that whole deduction settles the claim (`claimId`). 2026-12-15 (M-21): the bank fields are `BankPickerField` comboboxes (`features/merchandising/banks/component/bank-picker-field.tsx`: the organization's active banks, R18 link to Banks) sending `…BankId`; the workspace passes `bankLoader`. |
| Supplier Payments (`features/merchandising/supplier-payments/`) | None. Built 2026-12-10 (M-17) from Buyer Receipts on the same shared pieces, calling `/merchandising/supplier-payment` directly. Route `/commercial/payments/supplier-payments`, sidebar Commercial → Payments → Supplier Payments. Method select (Bank transfer / BTB L/C maturity / Cheque / Cash; switching into or out of maturity clears the lines); maturity payments pick the supplier's opened / closed back-to-back L/C (its currency, its PIs only); lines from the PI picker (≤ payable); `PAY-` format. 2026-12-15 (M-21): the bank fields are `BankPickerField` comboboxes (`features/merchandising/banks/component/bank-picker-field.tsx`: the organization's active banks, R18 link to Banks) sending `…BankId`; the workspace passes `bankLoader`. |
| Commission Statement (`features/merchandising/commission/commission-statement-workspace.tsx`) | None that apply. Built 2026-12-10 (M-17): a report (R20: `AppReportToolbar` with Export Excel = the API's `/commission/statement/export` through a `file: true` adapter rule, and Print), totals tiles per currency from `metaData`, filters as the statement's params (buyer, job / PO, currency, paid by, invoice dates, outstanding only); no create / delete, so R14 / R32 do not apply. Sidebar Payments → Commission Statement, permission "Commission". |
| Home page (`app/page.tsx`, `features/home/`) | None that apply. Built 2026-12-17: the app's overview, no menu of its own (every signed-in member opens `/`). Backend `GET /home/summary/{section}` (O2S `Features/Home`: overview, attention, pipeline, commercial, quality, sourcing, hr, activity; each part filled only with the Read grant of its screen) through GMT costing's `request` (no adapter rule), one call per card side by side (`use-section-loads.ts`, R2); the order cards reuse the Merchandising Dashboard's `orders` / `months` / `tna` sections for users with that menu. Cards show only when their screens are in the user's menus (`use-home-access.ts`: the sidebar's own filter, IAM for organization admins), links and quick actions only to screens the user may open (`home.links.ts`). Hero with greeting, modules / screens count and quick actions (R35 `AppRefreshButton`), record counts, Needs attention (severity icon + word), latest activity (saves grouped), pipeline, orders, commercial (cash flow per currency, expiring L/Cs), quality, sourcing, HR, exchange rates, modules. Charts follow the dataviz skill (two validated series colours, legend, tooltips, a Chart / Table switch on each); every small table is `AppGridTable` (R28). Organization and user read with `useSyncExternalStore` (no hydration mismatch). No create / edit / delete, so R8 soft delete, R14, R27 and R32 do not apply. Notes in Bangla (R34). Layout not looked at in a browser. |
| Reminders & follows (`app/reminders/page.tsx`, `features/reminders/`) | None that apply. Built 2026-12-17: the user's own reminders and follows, no menu (every member; O2S `/support/reminder`, `/support/record-watch` through GMT costing's `request`, no adapter rule), so R5 / R6 and the soft-delete parts of R8 / R14 do not apply (a reminder is cancelled or deleted after a confirm, a follow unfollowed). Two tabs ("My reminders", "Records I follow"; `?tab=follows`), each an `AppDataSection` without a header (R15) with `AppDataFilterForm` (debounced, R1a), R27 audit columns, resizable columns (R28), row `…` menus. React Query (`use-reminders.ts`, every key under "reminders", R2). The two dialogs (`reminder-form-dialog.tsx`, `follow-form-dialog.tsx`, R16 layout, FileText Save R21, record type `AppSelect` + record `AppCombobox` with `AppListPageLink` R18) are shared through `useSubscriptionDialogs` by the page, the top bar's `RemindFollowButton` (on every page from `sm`; starts on the record type of the page the user is on) and the home card (`reminders-home-card.tsx`, Bangla note R34). `/unsubscribe?token=` (`unsubscribe-view.tsx`) is public: stop the emails or the whole reminder / follow. 2026-12-17, later: the Record column / mobile line shows the page a reminder was set from when it is another ("TNA · TNA Task"); an edit keeps the reminder's `pageName` / `otherPageId` unless its record is changed. Layout not looked at in a browser. |
| Merchandising Dashboard (`features/merchandising/dashboard/`) | None that apply. Built 2026-12-14 (M-22): a report page with six tabs (Overview, Order Book, Shipment Pending, TNA Delay, Samples, Company Capacity; a tab row in a sideways `ScrollArea`, R25), one menu "Merchandising Dashboard" (sidebar Monitoring → Dashboard). O2S routes through GMT costing's `request` (no `crudRules`); one `file: true` adapter rule for the six `/dashboard/*/export` .xlsx files. Every tab: R20 sticky `AppReportToolbar` first in the scroll area (`ReportFrame`: Export Excel = the API's file of the tab's filters, Print = `app-print-area`, landscape for TNA Delay and Company Capacity), filters only of `MerchandisingDashboardParams` (shared `DashboardFilters`, R1a; the picked combobox options kept by the workspace, so a filter an overview tile carries to another tab still shows its name), tables are `AppDataSection` (R28: the TNA task and capacity month columns are built from the answer). Overview charts follow the dataviz skill (recharts through `components/ui/chart.tsx`; two validated series colours, legend, tooltips, a link to each chart's table view). No create / edit / delete, so R8 soft delete, R14, R27 and R32 do not apply. Descriptions in Bangla (R34). Layout not looked at in a browser. 2026-12-15 (M-20): a Team lookup (`merchandiserTeamId`) after Buyer on every report's filter row, carried from the Overview to the report tabs. 2026-12-23 (at the user's request): the header is the shared module hero (`components/module-hero.tsx`, HR & Payroll's design: greeting, chips, Refresh, headline figures, quick actions to the pages the user sees) with the report tabs inside it; the Overview passes four headline figures that open their tab; the filter card has `px-3 py-2 sm:px-4` as `AppDataSection`'s (it was `p-0`). Commercial and Quality (`features/module-home/module-home.tsx`) use the same hero: the tiles marked `headline` are its figures, the rest stay under "At a glance". 2026-12-24 (at the user's request): the Overview, the module's home page, has no Export / Print bar (R20 stays on the six report tabs). |
| Commission Receipts (`features/merchandising/commission/commission-receipt-workspace.tsx`) | None. Built 2026-12-10 (M-17) from Buyer Receipts, calling `/merchandising/commission` directly: paid by Buyer (buyer) or Company (supplier), currency, lines from `/open-lines` (≤ balance), `CMR-` format. Sidebar Payments → Commission Receipts, permission "Commission". 2026-12-15 (M-21): the bank fields are `BankPickerField` comboboxes (`features/merchandising/banks/component/bank-picker-field.tsx`: the organization's active banks, R18 link to Banks) sending `…BankId`; the workspace passes `bankLoader`. |
| Claims (`features/merchandising/claims/`) | None. Built 2026-12-11 (M-18) on the shared payment pieces (`usePaymentDocuments`, `payment-common.tsx`), calling `/merchandising/claim` directly (`claim.api.ts`, no adapter rule, the menu name matches). Route `/commercial/payments/claims`, sidebar Commercial → Payments → Claims (`permissionMenuName` "Claim"), organization-wide. Header: Total / Deleted badges, Refresh, New claim. List: Claim No (+ type / date), Buyer / Against (invoice, shipment, inspection), Description, Claimed / Agreed, Buyer Settled / Balance, Company Share / Recovered, Status (Open / Agreed / Rejected), R27 audit, pinned row menu (Edit / View, Agree, Reject, Company share, Add recovery, Reopen, Delete unless agreed). Filters = `ClaimParams` (Claim No, Type, Status, Buyer, Supplier, Outstanding only, claim date from / to). Editor (R16, R22 cards with Agree / Reject / Company share / Reopen / Delete header buttons, R21, R30, R32): Claim card (No, type, date, buyer, currency, description, buyer reference, claimed), Against (invoice → fills its shipment, shipment, inspection, company responsible; R18 links; a buyer change clears them, a currency change clears the invoice), Agreement & Settlement / Rejection (read only), Recoveries table (R28 `AppGridTable`, pinned edit / delete), File & Remarks; footer Configuration (R29) = "Claim" format (`CLM-{{GrossSerial}}`). Decision dialog (agree: agreed ≤ claimed, company share ≤ agreed with a supplier, date, note; reject: reason; company share), recovery dialog (date, method, reference, amount ≤ what is left of the company share); every step reloads the editor; reopen and taking a recovery back are confirmed. Deleted section collapsed (R14). Bangla descriptions (R34). |
| Buyer Enquiries (`features/merchandising/buyer-enquiries/`) | None. Built 2026-12-13 (M-03) on the shared payment pieces (`usePaymentDocuments`, `payment-common.tsx`), calling `/merchandising/buyer-enquiry` directly (`buyer-enquiry.api.ts`, no adapter rule, the menu name matches). Route `/merchandising/production/orders/enquiries`, sidebar Merchandising → Production → Enquiries & Quotations → Buyer Enquiries (`permissionMenuName` "Buyer Enquiry"), organization-wide. Header: Total / Deleted badges, Refresh, New enquiry. List: Enquiry No (+ date), Buyer / Season, Styles, Qty / Target Value, Quote By (+ Overdue), Quotations, Status (Open / Quoted / Won / Lost / Cancelled + reason), R27 audit, pinned row menu (Edit / View, Make quotation, Mark lost, Cancel, Reopen, Delete while no quotation). Filters = `BuyerEnquiryParams` (Enquiry No, Buyer, Season, Status, Quote By overdue, enquiry / quote-by dates). Editor (R16, R22 header buttons, R21, R30, R32): Enquiry card (dates, buyer locked once quoted, currency, season, reference, contact, buyer's file via `LcFileField`, closed info), Style Lines (R24 grid: style or Style Ref, description, qty, target, delivery, remarks; R28; Quoted column; a line in a quotation cannot be removed), Remarks; footer Configuration (R29) = "Buyer Enquiry" (`ENQ-{{GrossSerial}}`). Lost / Cancel through the shared `NegotiationStepDialog` (date + reason), Reopen confirmed; Make quotation opens Price Quotations with `?fromEnquiry=`. Deleted section collapsed (R14). Bangla descriptions (R34). |
| Price Quotations (`features/merchandising/price-quotations/`) | None. Built 2026-12-13 (M-04) as Buyer Enquiries (`price-quotation.api.ts` on `/merchandising/price-quotation`). Route `/merchandising/production/orders/quotations` (a server page reading `?fromEnquiry=`: a new quotation from `/from-enquiry`, then the address is cleared), sidebar Enquiries & Quotations → Price Quotations (`permissionMenuName` "Price Quotation"). List: Quotation No, Buyer / Enquiry, Styles, Quoted / Agreed, Rounds, Valid Until (+ Expired), Status (+ jobs or the decision note), R27, pinned row menu (Send, Record / Correct counter, New offer, Accept, Reject, Create job, Reopen, Delete a draft). Filters = `PriceQuotationParams` (Quotation No, Buyer, Enquiry of that buyer, Status, Expired only, quotation dates). Editor: Quotation card (buyer, currency, enquiry locked once sent; terms with R18 links; decision info), Style Lines (R24 grid: style, description, qty, costing picker per style (`/costing-options`, its FOB = Cost), cost, margin %, target, quoted — cost + margin work the price out, a typed price the margin; Counter / Agreed / Value read only; "Lines from enquiry" (confirmed when typed lines would be replaced); read only once sent), Negotiation Rounds (R28 `AppGridTable`, newest first, Take back offer / counter on the latest), Remarks; footer Configuration (R29) = "Price Quotation" (`QT-{{GrossSerial}}`). Steps through `component/negotiation-step-dialog.tsx` (date, note / reason, buyer's reference, a price per line with R24 keys; each step loads the quotation first, then reloads the editor). Create job → Job Entry `?fromQuotation=`. Deleted section collapsed (R14). Bangla descriptions (R34). |
| Vendor Profiles (`features/merchandising/vendor-profiles/`) | None. Built 2026-12-13 (M-08) on the shared payment pieces (`usePaymentDocuments`, `payment-common.tsx`), calling `/merchandising/vendor-profile` directly (`vendor-profile.api.ts`, no adapter rule, the menu name matches). Route `/merchandising/production/sourcing/vendors`, sidebar Merchandising → Production → Sourcing → Vendor Profiles (`permissionMenuName` "Vendor Profile"), organization-wide. Header: Total / Deleted badges, Refresh, New. List: Vendor, Categories / Capacity, Lead Time / MOQ, Approval / Rating, Compliance (+ next expiry), Audits / Certificates, R27 audit, pinned row menu. Filters = `VendorProfileParams` (Supplier, Category, Approval, Audit type, Compliance). Editor (R16, R21, R22, R30, R32): Vendor card (supplier picker = active suppliers without a profile, locked on edit; R18 link to Suppliers; approval, categories, capacity numbers), Rating (four 1-5 selects, the average live, note), Audits and Certificates (R24 grids with R28 widths; buyer picker, result, expiry status per row, files through `LcFileField`, certificate names suggested from `/certificate-options`), Remarks. No number format (it has none). Metadata tiles not shown (the shared hook drops `metaData`). Deleted section collapsed (R14). Bangla descriptions (R34). |
| Company Quotations (`features/merchandising/company-quotations/`) | None. Built 2026-12-13 (M-09) as Vendor Profiles (`company-quotation.api.ts` on `/merchandising/company-quotation`). Route `/merchandising/production/sourcing/company-quotations`, sidebar Sourcing → Company Quotations (`permissionMenuName` "Company Quotation"). List: Quotation No, Buyer / Style / Job, Qty / Target, Offers, Selected, Response Due (+ Overdue), Status, R27, pinned row menu (Edit / View, Select offer, Cancel, Reopen, Delete while not selected). Filters = `CompanyQuotationParams` (Quotation No, Buyer, Style, Company, Status, Overdue, request dates). Editor: Request card (buyer → style → job cascade, a job fills quantity and delivery from `/order-quantity`; currency, targets, dates; header buttons Select offer / Cancel / Reopen / Delete), Offers & Comparison (R24 grid, R28 widths: rank with a trophy, company picker that reads `/vendor-summary` for the vendor badges, offer date, FOB, CM, vs target, lead time, delivery (late marked), MOQ, valid until (expired marked), file, remarks; per-row Select, disabled for a SUSPENDED vendor; the comparison worked out live in `compareOffers`), Remarks; footer Configuration (R29) = "Company Quotation" (`FQ-{{GrossSerial}}`). Select through `component/company-quotation-select-dialog.tsx` (stored priced offers, date, note), Cancel through the shared `NegotiationStepDialog`, Reopen confirmed; each step reloads the editor. Deleted section collapsed (R14). Bangla descriptions (R34). |
| Tech Packs (`features/merchandising/tech-packs/`) | None. Built 2026-12-14 (M-06) as Vendor Profiles (`tech-pack.api.ts` on `/merchandising/tech-pack`; the adapter's pdf / excel file rule names `tech-pack`). Route `/merchandising/production/orders/tech-packs`, sidebar Samples & Approvals → Tech Packs (`permissionMenuName` "Tech Pack"), organization-wide. List: Style (+ buyer / name), Unit / Base Size, POMs / Files, Status / Approval (Draft, Approved, Rev N), R27, pinned row menu (Edit / View, Buyer approved…, PDF, Excel, Delete). Filters = `TechPackParams` (Style, Point of Measure, Status, Unit, Revisions). Editor (R16, R21, R22, R32): Style & Spec card (style picker = styles without a tech pack, locked on edit, loads `/style-sizes` as the chart's columns; R18 links to Styles / Sizes; unit, base size, description; header buttons Buyer approved / Spec PDF / Spec Excel; an approved one asks for the Revision reason), Measurement Chart (R24 grid with R28 widths, a column per size, base size starred, sizes no longer on the style flagged; POM names suggested from `/pom-options`, which fills how-to-measure; Grade from base size), Construction & Notes, Files (`LcFileField` + type), Revision History. Approve through `component/tech-pack-approve-dialog.tsx` (date, buyer's approver, note), which reloads the editor. No number format (it has none). Deleted section collapsed (R14). Bangla descriptions (R34). |
| Merchandiser Teams (`features/merchandising/merchandiser-teams/`) | None. Built 2026-12-15 (M-20) as Vendor Profiles (`merchandiser-team.api.ts` on `/merchandising/merchandiser-team`, the generic O2S pass-through). Route `/merchandising/masters/merchandiser-teams`, sidebar Masters → Core → Merchandiser Teams (`permissionMenuName` "Merchandiser Team"), organization-wide. List: Team (+ description), Team Leader, Members (count + names), Buyers (count + names), Status, R27, pinned row menu (Edit / View, Delete). Filters = `MerchandiserTeamParams` (Team name, Member and Buyer pickers over those on a team (`assignedOnly`), Status). Editor (R16, R21, R22): Team card (name, leader select from the members, description, active switch), Members grid (R24 / R28: user picker = active users of the organization on no other team (full name, login · email), responsibility, a crown button for the leader; R18 link to User Setup in the header; 2026-12-15 later: members are users, not employees), Buyers grid (picker = buyers on no other team; R18 link to Buyer Setup), Remarks. Deleted section collapsed (R14); restore refused while another team took a member or buyer. Bangla descriptions (R34). Job Entry shows the team under the buyer and has a Team filter; the Merchandising Dashboard has a Team filter on every report. |
| Forwarders / Ports of Discharge (`features/merchandising/{forwarders,ports-of-discharge}/`) | None. Built 2026-12-08 for Shipments (`/merchandising/masters/forwarders` from Sample Types, `/merchandising/masters/ports-of-discharge` from Ports of Loading; sidebar Masters → Forwarder Setup / Port of Discharge Setup, menus "Forwarder" / "Port of Discharge" through `MENU_NAME_TO_O2S`, `crudRules`). Forwarder: name, contact person, phone, email, address, description, active (a Phone / Email column); Port of Discharge: name, country (R18), description, active. Soft delete, deleted section collapsed, Bangla descriptions. |
| Device Tokens (`features/iam/device-tokens/`) | None. Built 2026-12-23 at the user's request: IAM → Security → Device Tokens, `/iam/security/device-tokens`, **global admins only** (no `permissionMenuName`: hidden for everyone else; the API refuses others with 403, the page shows a notice). **Per organization**: `GET /{organizationId}/support/device-token/paginated-list` = the push tokens of the selected organization's members, through the shared `request` helper (`device-tokens.service.ts`). React Query keyed by organization + filters + page (R2). `ModulePageHeader` (badges Tokens / Users / per platform / Notifications off from `metaData`, Refresh), `AppDataSection` with no title (R15), filters Search / Platform / Notifications (backend `DeviceTokenParams`, R3) with Reset only (R1a). Columns: User (name, login · email, org admin / membership inactive / login inactive), Device (browser on OS + platform), Token (…last 8, click copies the whole token), Notifications (the profile switch), Registered, Last seen (`formatAuditDateTime`), pinned `sr-only` row menu (Copy token, Remove token → `AppConfirmDialog`). R27 n/a (a token row has no created-by / updated-by); R8's soft delete / deleted section n/a (hard delete, a device registers again); R4 / R19 not asked. Shares `browserName` with Test Push (`features/iam/push-device.ts`). Bangla descriptions (R34). Layout not looked at in a browser. |
| IAM layout (`app/iam/layout.tsx`) | 2026-12-23, at the user's request: IAM uses the shared left sidebar (`ModuleSidebarWorkspace moduleKey="iam"`) as every other module, inside `IamAccessGuard` (non-admins get only the notice). Nav items marked `organizationAdmins: true` (User Setup, User menu access, User Company Permission, Approval Setup, Access requests, Audit logs → Events) show to the organization's admins whatever their menu grants; Test Push and Device Tokens stay global-admin only. Pages that relied on the old outer scroll got their own: Approval Setup's route wraps it in a `ScrollArea`, Access requests is `h-full`; Test Push's padding is now `p-2 sm:p-3 lg:p-4`. |
| Other CRUD pages | R28 met by every table since 2026-12-05 (the user's request): the index tables (default), Exchange Rates (`pinnedLeftColumnIds` for its pinned columns), and every hand-written table through `AppGridTable` / the hook — Job, Order Placement, Style, TNA (form, task, import, report), GMT costing / budget / booking, Order Status, the Employee / Material / Supplier / Job upload reports, leave details. Only the unused `gmt-cost-scope-entry-dialog.tsx` (nothing renders it) was left. R27 (new on 2026-12-04) is met by every index table since 2026-12-04: the App Config and Merchandising masters, Employee, Jobs, Order Placement, TNA, GMT costing / budget / booking (the budget list and User Setup got `createdByName` / `createdDate` / `updatedByName` / `updatedDate` in the API), HR master data, User Setup, and every HR page on `features/hr-payroll/shared/hr-records-section.tsx` (it adds the two columns before `actions` itself). Not applied, on purpose: the Audit log (each row is an event with its own time and actor), Exchange Rates (a matrix row holds several rates) and User Company Permission (a per-user summary with its own "Last changed"). R26 (new on 2026-12-04): every AppCombobox already has the shared list background, corners and shadow (the default since 2026-12-04, GMT's constant included); the Buyer form's Country combobox still passes a `header` (remove it when Buyers is touched). R25 (new on 2026-12-04) is met by Employee only; every other page and dialog is not yet audited for it (the big editors Job, Style, Order Placement, GMT costing / budget / booking already have the block-viewport `ScrollArea`). R22 (new on 2026-12-03) is met by the section editors that have section cards: GMT costing / budget / booking, Job, Order Placement and Style (shared `components/app-form-section.ts`); the Employee editor is not yet audited for it (TNA since 2026-12-03). R21 (new on 2026-12-03) is met by every entry / edit dialog and save button in `features/` (the HR master-data, leave, attendance pull, IAM, upload and organization dialogs included). Otherwise not yet audited (R18, new on 2026-12-01, is met by every form with a labelled lookup combobox: Material, Menu, Buyer, Employee, Style, Job, Order Placement, TNA and its import dialog, GMT costing / budget / booking. R17, new on 2026-11-27, comes from the shared `AppDataFilterForm`, so every page whose filters go through it already meets it. R15 is new on 2026-11-27: every other page still has the active section's header bar). R16 (new on 2026-11-27): the entry / edit form dialogs have the 95% mobile cap, the big editors (Job, Employee, TNA, Order Placement, GMT costing / budget / booking, GMT Cost Scope, TNA Task, Attendance pull) are centered 95% dialogs on mobile since 2026-11-27; their header / footer bars are still the older `px-6 pb-4 pt-6` / `px-6 py-4` and their footer buttons the default size on mobile too (2026-11-28 R16: compact bars, full-size buttons on mobile only — done on Company, Buyers, Styles, Colors, Sizes, Embellishments, GMT Cost Scopes and the App Config pages, and per its row GMT Costing). The GMT Budget fabric-cost dialog is still full-screen on mobile (the TNA formula dialog is a 90% dialog since 2026-12-03). |

## Verify

1. R10: `npm run typecheck` and `npx eslint <the new and touched files>` — no errors and no warnings.
2. R37: `node scripts/check-guides.mjs` — no page without a guide, no guide of a page that is gone; the page's guide was read and is right.
3. Re-check R1–R38 against the finished files: this is the report in step 5 of "Applying the rules".
4. If the dev server is running (`npm run dev`, port 3000) and the backend is up, open
   `http://localhost:3000<route>` and walk through: list loads → filter → create → edit → delete →
   restore from the banner → delete → expand the deleted card (collapsed at first, R14) → permanently delete from it.
   If you cannot run it, say so in your summary rather than claiming it works.

## Pitfalls

- **Why R7's `null`:** PATCH merges into the stored record, so a field left out of the payload keeps its old
  value — and a field sent as `undefined` is dropped by `JSON.stringify`, so it keeps its old value too.
- **Why R7's "never send display objects back":** strip `unit` / `image` in `toO2s` as the `material` rule in
  `configuration.ts` does, or O2S receives a navigation object it can't bind.
- **Images:** the rule needs `fromO2s: imageFields` so the record gets an `image` object (the O2S DTO has only
  `imageId`); existing images still have no URL (see add-on B).
- **`AppDataFilterForm` is 4 per row** (`xl:grid-cols-4`); widen a field with `className: "min-w-0 space-y-1 xl:col-span-2"`.
- **`ModulePageHeader`'s refresh button always says "Refresh"**, including on the error state.
- **The header's "Active N" badge counts the current page only**, not the whole table.
- **A table wider than the card** (many columns, e.g. the Exchange Rates currency grid): give the columns fixed
  widths in `columnClassNames` (the table is `table-fixed`, so it grows to their sum and scrolls inside its card), pin
  the identity columns with `sticky left-… z-10 bg-white dark:bg-slate-950`, and wrap the section in
  `<div className="min-w-0 [contain:inline-size]">` — otherwise the page's `ScrollArea` content grows to the table and
  the header buttons fall off the right edge. Put the containment on the page container itself
  (`min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4`), not only around the table: any one-line `truncate`
  text (a long header description) has its full width as its intrinsic width and widens the page the same way, which
  on a phone pushes everything off the right edge.
