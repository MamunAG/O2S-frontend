# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Working rules (from the user)

- **Do not run tests unless the user specifically asks for it in that request.** No test suites, and no scripted
  browser runs (headless Chrome, Playwright, probe scripts), whatever the size of the change. `npm run typecheck` and
  `npx eslint <files>` are fine. An earlier request to run tests does not carry over, and this rule wins over any
  skill or checklist that says to run them (`new-page`'s "Verify" walkthrough included): say in the summary what was
  not tested.
- The same rule holds for the backend, `../O2S-backend` (no `dotnet test`); read its `CLAUDE.md` before changing it.
- **"Screenshot" means the `dev-server` skill** (`.claude/skills/dev-server/`): whenever the user says screenshot, use
  it — start the dev server and take the screenshot with its `scripts/preview.js` (mocked API answers when no backend
  runs). The word itself is the request for that browser run.
- **"Factory" is "Company"** (2026-12-17, the user's request, with the backend's migration RenameFactoryToCompany): every
  label, type, file, route (`/app-config/core/company`, `/iam/access/user-company-permissions`,
  `.../sourcing/company-quotations`; the old paths redirect in `next.config.mjs`), API path, JSON name (`companyId`, ...),
  the `x-company-id` header and the menus "Company", "User Company Permission", "Company Quotation". Kept: the trade term
  "ex-factory" (`plannedExFactoryDate`, "Ex-Factory") and lucide's `Factory` icon (imported as `CompanyIcon`).
- **"Compensation Setup" is "Salary Structure"** (2026-12-24, the user's request, with the backend's migration
  RenameCompensationToSalaryStructure): menu, page `/hr-payroll/salary-structure` (the old path redirects in `next.config.mjs`),
  feature folder and the API's `/hr/salary-structure` and `/hr/salary-assignment`.
- **HR & Payroll is company-wise** (2026-12-30, the user's request, with the backend's migration HrSetupCompanyOnly): every record, setups
  included, belongs to the company of the page's URL. No form there has a Company field, no list a Company column, nothing is shared by "All
  companies"; the API takes the company from `x-company-id`. Exceptions: the timezone in HR Settings and the HR Audit Log are the organization's.
- **Every page's hero description says whose records it shows** ("Company wise", "Organization wise", ...): `lib/page-scope.ts` (new-page skill, R13).
- **Merchandising backlog**: `docs/merchandising-todo.md` lists what the merchandising module still lacks for a garments
  buying house (stable ids M-01 … M-22, with status). Compare against it when asked what is pending, and update an
  item's status when it ships.
- **Help assistant ("Ask O2S")** (2027-01-01): `features/assistant` — the button in `components/entry-top-nav.tsx`, the chat panel and its in-memory
  conversation (one per user + organization); `lib/last-error.ts` keeps the last `toast.error` so the user can ask about it. The admins' question log is
  `/iam/security/assistant-questions`. **Every change to a page updates its guide** (the user's rule) in
  `../O2S-backend/O2S/Assets/Guides`, in the same piece of work, or the assistant gives old instructions: `new-page` skill, R37;
  `node scripts/check-guides.mjs` lists the pages without one.
- **Reset HR-Payroll** (2027-01-01, the user's request): IAM → Reset (`features/iam/reset-hr-payroll`, `/iam/reset/hr-payroll`), app admins (role
  `admin`) only: the selected company's HR data per page, deleted for good after typing "Delete". **Any change in HR & Payroll updates it too** (the
  user's rule): `new-page` skill, R38.
- **A page without permission** (2027-01-01, the user's request): every module layout wraps its pages in `components/page-permission-guard.tsx`. Without View on
  the sidebar item's `permissionMenuName` the user sees `components/access-notice.tsx` (which menu and permission, how to get it, what became of the last
  request) with **Request access** (kept by the API; the admins get a notification and an email linking to `/iam/access/page-requests?request=&organization=`,
  `features/iam/page-access-requests`, where they approve or reject it, or go on to `/iam/access/menu-permissions?user=&menu=&organization=`) and **Check again**. A new page gets this from its sidebar item.
