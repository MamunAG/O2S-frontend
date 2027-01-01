# Add-ons

Optional pieces on top of the base templates. Tokens as in `templates.md`.

---

## A. Lookup field (foreign key → combobox)

Use for a DTO property `<x>Id` that points at another entity (material → unit). Example below: `unitId` → Unit.

### Adapter rule

O2S returns the related row as a navigation object (often plural-named, e.g. `units`). Give the screen a
`{ id, name }` object and strip it again before saving — copy the `material` rule in
`lib/o2s/rules/configuration.ts`:

```ts
...crudRules("__resource__", "<o2sPath>", {
  label: "This __label__",
  fromO2s: (r) => ({ ...r, unit: lookup(r.units) }),
  toO2s: (b) => {
    const { unit: _u, ...rest } = b
    void _u
    return rest
  },
}),
```

Check the real navigation property name in the backend DTO / entity; if the DTO carries a flat
`unitName` instead, map `unit: r.unitId ? { id: r.unitId, name: r.unitName } : null`.

### Types

```ts
export type LookupSummary = { id: string; name: string }

// __Thing__Record
unitId?: string | null
unit?: LookupSummary | null

// __Thing__FormValues + EMPTY_FORM_VALUES
unitId: string            // ""
```

Payload: `unitId: values.unitId || null` (send `null`, not `undefined`, so clearing the field sticks).

### Workspace — option loader and the selected option on edit

Reuse the related entity's existing list service; never write a second one.

```tsx
import type { AppComboboxLoadParams, AppComboboxLoadResult, AppComboboxOption } from "@/components/app-combobox"
import { fetchUnits } from "@/features/app-config/units/unit.service"

const [editorUnit, setEditorUnit] = useState<AppComboboxOption | null>(null)

const loadUnitOptions = useCallback(
  async ({ query, page: lookupPage, limit: lookupLimit }: AppComboboxLoadParams): Promise<AppComboboxLoadResult<AppComboboxOption>> => {
    const token = readToken()
    if (!token) return { items: [], hasNextPage: false }

    const response = await fetchUnits({
      apiUrl,
      accessToken: token,
      page: lookupPage,
      limit: lookupLimit,
      filters: { name: query, isActive: "true" },
      organizationId,
    })

    return {
      items: response.items.map((unit) => ({ value: String(unit.id), label: unit.name })),
      hasNextPage: response.meta.hasNextPage,
    }
  },
  [apiUrl, organizationId, readToken],
)

// openCreateDialog and when the dialog closes:  setEditorUnit(null)
// openEditDialog, after fetching rec:
setEditorUnit(rec.unit ? { value: String(rec.unit.id), label: rec.unit.name } : null)
```

Pass `unit={editorUnit}`, `onUnitChange={setEditorUnit}` and `loadUnitOptions={loadUnitOptions}` to the dialog.
The selected option lives in the workspace next to `editorValues`, like the values themselves — no effect
to sync it (live example: `features/app-config/materials/material-workspace.tsx`).

### Form dialog

```tsx
import { useState } from "react"
import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppListPageLink } from "@/components/app-list-page-link"

// props
unit: AppComboboxOption | null
onUnitChange: (option: AppComboboxOption | null) => void
loadUnitOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

// state (only whether the list is open)
const [unitOpen, setUnitOpen] = useState(false)

// field (the icon after the label opens the unit list in a new tab: rule R18)
<div className="space-y-2">
  <div className="flex items-center gap-1">
    <FieldLabel>Unit</FieldLabel>
    <AppListPageLink href="/app-config/data/units" label="unit" />
  </div>
  <AppCombobox
    open={unitOpen}
    onOpenChange={setUnitOpen}
    value={unit}
    onValueChange={(option) => {
      onUnitChange(option)
      update("unitId", option?.value ?? "")
      setUnitOpen(false)
    }}
    loadItems={loadUnitOptions}
    initialLimit={10}
    searchLimit={10}
    placeholder="Search unit"
    emptyMessage="No units found."
    showClear={Boolean(draft.unitId)}
    disabled={disabled}
    inputClassName="w-full min-w-0"
    contentClassName="rounded-lg"
  />
</div>
```

Table cell: `row.original.unit?.name ?? "-"`. A lookup filter, if `<Thing>Params` has `unitId`, is an
`AppDataFilterForm` field of kind `"custom"` whose `control` is the same `AppCombobox` (with `filterUnit`
state in the section). It applies **at once on selection** — no debounce (rule R1a):

```tsx
onValueChange={(option) => {
  setFilterUnit(option)
  onFilterChange({ ...filters, unitId: option?.value ?? "" })
}}
```

Reset must clear `filterUnit` as well as the filters.

---

## B. Image upload (`imageId`)

The Company page is the live reference (`company-workspace.tsx` `uploadCompanyImage`,
`company-form-dialog.tsx` "Company image" block, `company.service.ts` `uploadCompanyImageFile`).

- **Rule:** `crudRules(..., { label, fromO2s: imageFields })` — `imageFields` is already defined in
  `configuration.ts`; copy it into other rule files if needed. Combine with a lookup mapping as
  `fromO2s: (r) => imageFields({ ...r, unit: lookup(r.units) })` and strip `image` in `toO2s`.
- **Types:** `imageId?: string | null` and `image?: FileSummary | null` on the record (copy `FileSummary`
  from `company.types.ts`); `imageId: string` (default `""`) on the form values.
- **Payload:** `imageId: values.imageId || null`.
- **Service:** `upload__Thing__ImageFile({ apiUrl, accessToken, file })` posts `FormData` with field `file` to
  `/api/v1/files/upload` (the account rule sends it to O2S `/support/file`) and returns `{ file_id, public_url, … }`.
- **Workspace:** `imagePreviewUrl` + `imageUploading` state; the upload callback checks
  `file.type.startsWith("image/")`, uploads, then
  `setEditorValues((current) => ({ ...current, imageId: String(record.file_id) }))` and sets the preview
  URL. Reset both in `openCreateDialog` and when the dialog closes. On edit, preview from
  `rec.image?.public_url || rec.image?.file_url || rec.image?.thumbnail_url || ""`.
- **Dialog:** a hidden `<input type="file" accept="image/*">` behind an "Upload image" button, a 32-high
  preview box, props `imagePreviewUrl`, `imageUploading`, `onImageUpload`.

> **Known gap:** `imageFields` gives the record only `image: { id }`, so an *existing* image has no URL — the
> table thumbnail and the edit preview fall back to the initial letter / "No image uploaded". The preview
> right after an upload uses the O2S `/support/file/{id}/view` URL. Mention this to the user rather than
> silently building on it.

---

## C. Excel template download / bulk upload (on demand)

**Off by default.** Add it only when the user asks for it on a page. Under plain `crudRules`,
`/<resource>/upload` and `/<resource>/template/upload` always answer with an error, so the feature also
needs the backend routes (R4). **Every template upload follows the rules below** — the same on every page.
References: Supplier (no lookups) — `features/app-config/suppliers/` and the API's `Features/Configuration/Supplier/Supplier.Upload.cs`;
Material (lookups, so missing records and quick add) — `features/app-config/materials/` and `Features/Configuration/Material/Material.Upload.cs`.

### C.0 The rules (U1–U15)

All of them, on every page with an upload, new or existing; the summary reports each one like R1–R18. The backend's half
is rules **T1–T9** of `production-feature`'s "Template upload".

**U1 — Everyone with access to the page downloads, uploads and verifies; only an organization admin saves.** (The user's rule,
2026-12-02; it replaces the separate "<Page title> Upload" menu.)

| Action | Who | Enforced by |
|---|---|---|
| Download the template | any signed-in user with access to the page (**Read** on its menu) | the route's `PermissionFilter(menuName, Read)` |
| Step 1 — upload a file and verify it | any signed-in user with access to the page (**Read** on its menu) | the route's `PermissionFilter(menuName, Read)` |
| Quick add a missing record from the report | a user with **Create** (new record) / **Update** (e.g. re-activate one) on **that record's own menu** (Color, Size, Unit, …), not the page's | the backend sends `canCreate` / `canUpdate` per kind; the entity's own POST / PUT checks again |
| Step 2 — save the uploaded file | **only an admin of the selected organization** (and a global admin), whatever menu grants anyone else holds | the save route's `OrganizationAdminFilter`, before its `PermissionFilter(menuName, Create)` |

The **backend is the authority** for every row of this table: a button the page shows is a convenience, never the check.
No menu grant lets anyone else save an upload, the page's own Create included, so there is **no upload menu**: no
`uploadMenuName`, no `SEC_MENU` row, nothing on User Menu Permission. The page asks `isOrganizationAdmin` (`lib/iam-access.ts`)
whether to show Save. It holds for **every** route that saves what an uploaded file contains (HR Imports too), not for an
image or attachment of a form, nor for an upload that only fills a form (Job Entry's PO file).

**U2 — Two steps, two routes; the save never trusts step 1.**
- Step 1 `POST .../upload/verify` (multipart `file`) reads and checks every row against the page's rules and the
  organization's data and **saves nothing**. Valid → 200 `{ valid: true, rowCount, rows }` (`rows` = a preview the page may
  show). Invalid → **400** whose `Data` is the **upload report** (U3) and whose `ErrorMessage` is one sentence.
- Step 2 `POST .../upload` (multipart `file`, the same file) is refused first for anyone but an organization admin (U1),
  then runs step 1's check again on the server, then saves every row in **one** `SaveChangesAsync` (all or nothing).
  - Invalid → 400 + the report (as step 1; the data may have changed since).
  - Not an organization admin → **403** with `Data: { organizationAdminRequired: true }` (the filter's own answer, before the
    file is read). The page offers Save only after a successful verify, so it shows **the upload access notice** (below) for
    it, never the server's text. (403, never 401: the adapter treats a 401 as an expired session and signs the user out.)

**The upload access notice** — the exact wording, on every page, whenever a verified file can't be saved because the user is
not an organization admin (shown instead of Save, and again if the save answers that 403). It states that the file is fine
and who can save it:

> **This upload file is OK, but only an organization admin can save it.**
> Send the file to an admin of this organization to upload and save it.

An amber box inside the upload dialog (`role="alert"`, `rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs
leading-5 text-amber-900`, dark `border-amber-400/30 bg-amber-500/10 text-amber-100`); the first line `font-semibold`. Not a
toast. The dialog still shows "All <rowCount> rows are valid." above it.

Saved → 200 `{ inserted, updated, skipped }`.

**U3 — The upload report** (`Data` of the 400), per page but always this shape:

```jsonc
{
  "rowCount": 120,
  "missing": [                       // records the file names that the organization does not have (quick-addable)
    {
      "kind": "color",               // stable key
      "label": "Color",              // what the dialog shows
      "menuName": "Color",           // the O2S menuName of the entity's screen
      "canCreate": true,             // the caller's grants on that menu, in this organization
      "canUpdate": false,
      "items": [
        { "value": "Navy", "reason": "missing", "rows": [3, 7], "existingId": null, "fields": { } },
        { "value": "Red",  "reason": "inactive", "rows": [9],  "existingId": "0190…", "fields": { } }
      ]
    }
  ],
  "errors": [                        // problems a quick add can't fix: blank required cell, bad number / date, duplicate key
    { "row": 12, "column": "Quantity", "value": "abc", "message": "Quantity must be a number." }
  ]
}
```

`rows` are the file's row numbers (header = row 1). `fields` carries whatever the quick add needs beyond the value
(e.g. a style's name and buyer from the same row). `reason`: `missing` (needs Create) or `inactive` (exists but is
inactive / deleted; needs Update to re-activate or Delete-menu restore).

**U4 — The report dialog** (one component per page, C.6; the quick add blocks are Material's, `MissingBlock` in
`features/app-config/materials/component/material-upload-dialog.tsx`):
- Title "<Label> upload report", a one-line summary ("120 rows checked · 4 missing records · 1 error"), then one block
  per `missing` kind ("Colors — 2 missing") listing each value with its row numbers, then the `errors` table
  (Row / Column / Value / Problem), scrollable inside the dialog.
- Each missing item has a quick-add button — **Add** for `missing` when the kind's `canCreate`, **Activate** for
  `inactive` when `canUpdate` — that calls the **entity's own service** (its `create…` / `update…` / `restore…`, through its
  adapter rule, R11), never a page-local fetch. While saving: spinner; done: "Saved" + check, disabled; failed: the
  adapter's message under the item. Without the grant: no button, and the line reads
  "Ask someone with <menuName> access to add it."
- Footer: **Close**, **Upload corrected file** (picks another file and verifies it: most errors are fixed in the file)
  and **Verify again**, which re-runs step 1 with the **same file** (a copy kept in state, C.4; the user does
  not pick it again). Once step 1 passes, the dialog moves on to step 2 (U5).
- A file the API could not read at all (wrong type, no required column, an unknown column, too large) shows its message
  in the same dialog, with the same buttons.
- Feedback through the dialog (and `toast.error` for a failure, R12); a quick add calls no `triggerRefresh()` of the
  page — only the final save does.

**U5 — After a successful verify** the same dialog shows "All <rowCount> rows are valid.", a preview of the first rows, and:
- for an **organization admin** (U1; `canSaveUpload`, C.4): a **Save <labels>** button → step 2 →
  `toast.success("<n> <labels> saved.")`, close, `triggerRefresh()`;
- for anyone else: no Save button, and **the upload access notice** (U2). If the server still answers its 403 (the admin
  role was removed meanwhile), show the same notice instead of a toast.

**U6 — Limits and file types**: `.csv` and `.xlsx` (first sheet), ≤ 5 MB, ≤ 10 000 rows, headers matched case- and
space-insensitively, in any order; `.xls` is refused ("save it as .xlsx").

**U7 — The API generates the template, on each request.** An `.xlsx`, never a file kept in `public/` or in either repo, never
built in the browser. Headers only, no example row; the same columns the verify reads. The page downloads it as
`<resource>-upload-template.xlsx`. A user who asks only for the template gets only the template: build the download, say the
upload still answers with an error, and ask before building the rest.

**U8 — An upload only adds.** A key (name, code, …) already in use, or repeated in the file, is an error of the report; it
never overwrites a record. Updating existing records is built only when the user asks for it. Employee has it (2027-01-01, the user's request): the report
dialog's **Update existing employees** checkbox checks the file again with `?updateExisting=true`; rows are matched by Employee Code, an
empty cell changes nothing, and the preview shows each row's action and changed columns. Off for every newly picked file. Attendance
punches (2027-01-01, the user's request) replace: the file's employees' punches on their rows' dates are deleted for good, so the
dialog shows a red warning with the count (`replaces` in the verify's answer) and a destructive Save.

**U9 — Nothing in the file is dropped or changed without a word.** A column the template does not have is refused, by name. Every
problem of every row is reported at once, with its row number; a file with one bad row saves none of its rows.

**U10 — A row is checked by the form's own rules.** Required fields, lengths and formats come from the one validator the form's
save uses (T6), so what the upload accepts and what the form accepts never differ.

**U11 — The dialog works on a copy of the file, and on one file at a time.** The picked file's bytes are copied into a new `File`
(C.4), or editing it on disk breaks *Verify again* and *Save*. A slow answer for an earlier file is dropped
(`uploadSessionRef`), an organization change closes the dialog, and it can't be closed while saving. At most 200 errors and
5 preview rows are rendered.

**U12 — The access notice is only for the organization-admin 403.** The service checks the 403's
`data.organizationAdminRequired`; any other 403 (no access to the page, the organization, an inactive membership) is an ordinary
error, since the notice would give a reason that is not the one.

**U13 — The dropdown is the shared `AppBulkUploadMenu`**, in `ModulePageHeader`'s `leadingActions` (R4), shown to everyone who can
**view** the page, both items (U1). No hand-written dropdown or file input in the workspace. A record that names no
other record (Supplier) always gets `missing: []`, and its page has no quick add code.

**U14 — The summary says what is left to the user** (C.8) and what was not tested. The upload is not called working before that.

**U15 — The dialog's tables have small corners.** The errors table and the preview table sit in a box with `rounded-sm`
(`overflow-x-auto rounded-sm border border-slate-200 dark:border-white/10`, one `TABLE_BOX_CLASS` for both), never
`rounded-xl` / `rounded-2xl`: the large radius cuts into the header and the corner cells. Notices and buttons in the dialog
keep `rounded-xl`.

### C.1 Backend first

The slice needs three routes: `GET .../upload/template`, `POST .../upload/verify`, `POST .../upload`. If they don't exist, add them in `O2S-backend` with its `production-feature` skill (section "Template upload") before writing the
frontend.

### C.2 Adapter rule

`extra` rules on the resource's `crudRules(...)` (they run before the "not available" fallback):

```ts
...crudRules("__resource__", "__o2sPath__", {
  label: "This __label__",
  extra: [
    {
      methods: ["GET"],
      match: /^\/api\/v1\/__resource__\/template\/upload$/,
      to: (_m, ctx) => organizationPath(ctx, "__o2sPath__/upload/template"),
      file: true,
    },
    {
      methods: ["POST"],
      match: /^\/api\/v1\/__resource__\/upload(\/verify)?$/,
      to: (m, ctx) => organizationPath(ctx, `__o2sPath__/upload${m[1] ?? ""}`),
    },
  ],
}),
```

### C.3 Types and service

`__file__.types.ts`:

```ts
export type __Thing__UploadError = { row: number; column: string; value?: string | null; message: string }
// plus `missing: __Thing__UploadMissingGroup[]` (U3) when the record names other records
export type __Thing__UploadReport = { rowCount: number; errors: __Thing__UploadError[] }
export type __Thing__UploadRow = { row: number; /* the file's columns */ }
export type __Thing__UploadVerified = { valid: true; rowCount: number; rows: __Thing__UploadRow[] }
export type __Thing__UploadSaved = { inserted: number; updated: number; skipped: number }

/** The upload dialog: step 1 (verify), its answer, then step 2 (save). */
export type __Thing__UploadState =
  | { phase: "verifying"; file: File }
  | { phase: "failed"; file: File; message: string }
  | { phase: "report"; file: File; report: __Thing__UploadReport }
  | { phase: "verified"; file: File; verified: __Thing__UploadVerified; forbidden?: boolean }
  | { phase: "saving"; file: File; verified: __Thing__UploadVerified }
```

`__file__.service.ts` (`buildApiUrl`, `buildRequestHeaders`, `readJsonResponse` are the service's own):

```ts
/** The uploaded file has problems (400): nothing was saved. */
export class __Thing__UploadReportError extends Error {
  constructor(message: string, readonly report: __Thing__UploadReport) {
    super(message)
  }
}

/** The file is valid, but only an organization admin can save it (403 on save). */
export class __Thing__UploadForbiddenError extends Error {}

export async function download__Thing__UploadTemplate({ apiUrl, accessToken, organizationId }: {
  apiUrl: string
  accessToken: string
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/__resource__/template/upload"), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  // The API generates the .xlsx per request; a JSON answer is a failure, with its message.
  if (!response.ok || response.headers.get("Content-Type")?.includes("json")) {
    await readJsonResponse(response)
    throw new Error("The __label__ template was returned without a file.")
  }
  return response.blob()
}

type __Thing__UploadArgs = { apiUrl: string; accessToken: string; file: File; organizationId?: string }

function isUploadReport(data: unknown): data is __Thing__UploadReport {
  return typeof data === "object" && data !== null && "rowCount" in data && "errors" in data && Array.isArray(data.errors)
}

/** Step 1 (verify) or step 2 (save): the same file, a different route. */
async function send__Thing__Upload<T>(path: string, { apiUrl, accessToken, file, organizationId }: __Thing__UploadArgs) {
  const body = new FormData()
  body.append("file", file)

  // No contentType: the browser sets the multipart boundary.
  const response = await fetch(buildApiUrl(apiUrl, path), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    body,
  })

  if (response.status === 400 || response.status === 403) {
    const failure = (await response.clone().json().catch(() => null)) as ApiResponse | null
    const data = failure?.data

    if (response.status === 400 && isUploadReport(data)) {
      throw new __Thing__UploadReportError(failure?.message || "The file has problems.", data)
    }

    // The API's OrganizationAdminFilter says so; any other 403 is an ordinary error.
    if (response.status === 403 && typeof data === "object" && data !== null && "organizationAdminRequired" in data) {
      throw new __Thing__UploadForbiddenError(failure?.message || "Only an organization admin can save an uploaded file.")
    }
  }

  const payload = await readJsonResponse<T>(response)
  if (!payload.data) throw new Error("The __label__ upload completed without a summary.")
  return payload.data
}

export function verify__Thing__Upload(args: __Thing__UploadArgs) {
  return send__Thing__Upload<__Thing__UploadVerified>("/api/v1/__resource__/upload/verify", args)
}

export function save__Thing__Upload(args: __Thing__UploadArgs) {
  return send__Thing__Upload<__Thing__UploadSaved>("/api/v1/__resource__/upload", args)
}
```

> **Check the 403's `data.organizationAdminRequired`, not only its status (U12).** The save can be refused for another reason
> (no access to the page, the organization, an inactive membership), and the access notice would then give the wrong one.

### C.4 Workspace (`__file__-workspace.tsx`)

- **State:** `downloadingTemplate`, `upload: __Thing__UploadState | null` and `uploadSessionRef` (goes up whenever a file
  starts or the dialog closes, so a slow answer for an earlier file is dropped, as the editor's session ref does).
- **Who saves:** the access effect reads the page's menu rules and `isOrganizationAdmin({ apiUrl, accessToken, user,
  organizationId })` (`lib/iam-access.ts`: an admin of the selected organization, or a global admin) in one `Promise.all`, and keeps
  the latter as `canSaveUpload` in the same `loadedAccess` state, under the same `accessKey` (R2). Never derive it from
  a menu's `canCreate`.
- **Download:** `link.download = "__resource__-upload-template.xlsx"` (the browser can't read the API's file name).
- **Pick** (U11) → copy the file, then verify. Without the copy, editing the file on disk after picking it makes *Verify
  again* and *Save* fail in the browser with what looks like "no connection":
  ```ts
  const pickUpload = useCallback(async (file: File) => {
    try {
      await verifyUpload(new File([await file.arrayBuffer()], file.name, { type: file.type }))
    } catch {
      toast.error("The file could not be read. Pick it again.")
    }
  }, [verifyUpload])
  ```
- **Verify** → `"verifying"` → `"verified"`; `__Thing__UploadReportError` → `"report"`; anything else (no Name column,
  too large, no connection) → `"failed"` with the adapter's message shown in the dialog, not a toast.
- **Save** (only from `"verified"` with `canSaveUpload`) → `"saving"` → success toast, close, `triggerRefresh()`;
  `__Thing__UploadReportError` → `"report"`; `__Thing__UploadForbiddenError` → `"verified"` with `forbidden: true`;
  anything else → `toast.error` and back to `"verified"`, so the user can press Save again.
- **Organization change:** close the upload dialog with the rest (`closeUpload()` in `handleOrganizationChange`).

### C.5 The dropdown goes in the page header, before Refresh

R4: the shared `AppBulkUploadMenu` (`components/app-bulk-upload-menu.tsx`) as `ModulePageHeader`'s `leadingActions`
(shown before Refresh), never as `actions` and never in the table section. Don't write the dropdown or its hidden file
input by hand: the component has both, takes `.csv` and `.xlsx`, and clears the input so the same file can be picked
again. It shows to everyone who can **view** the page, not only to Create: U1 lets them download and verify.

```tsx
leadingActions={
  !problem && access?.canView ? (
    <AppBulkUploadMenu
      recordsLabel="__labels__"
      downloading={downloadingTemplate}
      uploading={upload?.phase === "verifying" || upload?.phase === "saving"}
      onDownload={() => void downloadTemplate()}
      onUpload={(file) => void pickUpload(file)}
    />
  ) : undefined
}
```

The dialog is rendered once in the workspace, next to the other dialogs:

```tsx
<__Thing__UploadDialog
  upload={upload}
  canSave={loadedAccess?.canSaveUpload ?? false}
  onPick={(file) => void pickUpload(file)}
  onVerify={() => {
    if (upload) void verifyUpload(upload.file)
  }}
  onSave={() => {
    if (upload?.phase === "verified") void saveUpload(upload.file, upload.verified)
  }}
  onClose={closeUpload}
/>
```

### C.6 The dialog (`component/__file__-upload-dialog.tsx`)

Copy `features/app-config/suppliers/component/supplier-upload-dialog.tsx`, or Material's `material-upload-dialog.tsx` when the record
names other records (it has the `missing` blocks of U4), and change the columns of its preview. Quick adds: their states live in
the report phase (`quickAdds`, keyed by `quickAddKey(kind, value)`), so a new verify clears them; the workspace's `quickAdd` calls the
entity's own `create…`, or for an inactive record `fetch…` then `update…` with its own values and `isActive: true` (never the
file's spelling); *Verify again* waits while one is saving. What the dialog does, on every page:
- R16's shape for a dialog that is not a form: `max-h-[90dvh]`, compact header and footer bars, full-size buttons on
  mobile, only the body scrolls (`ScrollArea`'s `viewportClassName="max-h-[60dvh]"`).
- At most 200 errors are rendered ("And n more errors. …"): a 10 000-row file can have tens of thousands.
- A valid file shows a preview of its first 5 rows ("And n more rows."), so the user sees the columns landed right.
- It can't be closed while saving: the answer belongs in it.
- The tables scroll sideways in their own box (`overflow-x-auto rounded-sm`, `min-w-md`); `line-clamp-*` goes on a `div` inside the
  cell, never on the `td` (it changes the cell's display).

Every piece above must be used: a flag or import nobody reads breaks R10.

### C.7 Verify (in the browser, with the backend up — only when the user asks for it)

Download the template as a Read-only user → upload a file with a missing record and a bad cell → the report lists
both with row numbers → quick add the record (button only with that entity's Create) → Verify again → "All rows are
valid" → a user with every grant on the page but not an organization admin: the access notice, no Save → an organization
admin: Save → toast, list refreshed → the same file again: every name is reported as already existing.

### C.8 What to tell the user (U14)

- Restart the API: the running one has no upload routes. If the change has a migration, it is the user's to apply
  (`dotnet ef database update --project O2S`: a local API does not migrate itself; a deployed one does).
- Who can save: the admins of the organization (Organization Users, role admin) and global admins. There is no grant to give.
- What was not tested.
