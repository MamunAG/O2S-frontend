---
name: dev-server
description: ALWAYS use this skill when the user says "screenshot" (any request with the word screenshot, e.g. "screenshot", "take a screenshot of X", "send me a screenshot") - it starts the dev server and takes the screenshot with scripts/preview.js. Also: start, stop, check or read the logs of the O2S dev servers — the Next.js frontend (port 3000) and, where .NET is installed, the O2S backend (port 5299) — in the background, waiting until they answer. Use whenever the user asks to start / run / launch / restart / stop the dev server, the app, the frontend or the backend, to "open the app locally", or before a screenshot or browser check they asked for. Also covers previewing a page with mocked API answers when no backend can run (cloud containers have no .NET SDK or database).
---

# O2S dev servers

Everything goes through `scripts/dev-server.sh` (paths below are relative to this skill's folder,
`O2S-frontend/.claude/skills/dev-server/`). It starts each server in the background, waits until it answers, and
leaves alone one that is already running, so calling `start` twice is safe.

| Command | Does |
|---|---|
| `scripts/dev-server.sh start` | backend (if .NET is here) + frontend |
| `scripts/dev-server.sh start frontend` | frontend only, API from `NEXT_PUBLIC_API_URL` (`.env` / `.env.local`; default `http://localhost:5299`) |
| `scripts/dev-server.sh start frontend --api http://o2s.runasp.net` | frontend against another API (e.g. the deployed one) |
| `scripts/dev-server.sh start frontend --port 3001` | another port |
| `scripts/dev-server.sh start backend` | `dotnet run --project O2S` in `../O2S-backend` (`O2S_BACKEND_DIR` overrides) |
| `scripts/dev-server.sh status` | which of the two answer |
| `scripts/dev-server.sh logs frontend 100` | the last lines of a server's log |
| `scripts/dev-server.sh stop [frontend\|backend]` | stops it (both when no name is given) |

Logs and pid files live in `/tmp/o2s-dev` (`O2S_DEV_DIR` overrides). Run `start` with a Bash `timeout` of at least
300000 ms: the first Next.js compile takes 30–60 s, a first `dotnet run` (restore + build) longer. Missing
`node_modules` are installed first.

## "Screenshot" = this skill

Whenever the user says **screenshot**, use this skill, every time: that word is their request for a scripted browser
run (the `O2S-frontend/CLAUDE.md` rule below), so no further confirmation is needed.

1. `scripts/dev-server.sh start frontend` (the backend too if one can run here and the page needs real data).
2. Find the page: the route the user named, else the page changed in this conversation (its route in
   `lib/module-navigation.ts`); a dialog → `--click "<button>" --dialog`.
3. No backend running → `scripts/preview.js` with fixtures shaped like the backend DTO so the page shows realistic
   rows (see "No backend here" below); a backend running → the same script still works, or a Playwright run of your
   own against the real API.
4. Save the images in the scratchpad at `--scale 2`, look at each (Read) before sending, fix the fixtures if the
   page shows an error or an empty state the user did not ask for.
5. Send them with SendUserFile (`display: "render"`), and say what is real and what is mocked.
6. Leave the dev server running.

## Steps

1. `scripts/dev-server.sh status`. If what the user needs already runs, say so and stop here.
2. `scripts/dev-server.sh start …` with the target the user asked for (no target given: `start`).
3. On failure the script prints the log's last lines: read them and say what failed (a port in use, a compile error,
   a missing secret). Don't retry blindly.
4. Tell the user the URL(s) (`http://localhost:3000`, API docs at `http://localhost:5299/scalar`) and the log path.
   In a cloud session, say that localhost is this container's, not their computer's.
5. Leave the server running unless the user asked for a one-off check; then `stop` it when done.

## The backend

- Needs the .NET 9 SDK, SQL Server and the user-secrets `ConnectionStrings:DefaultConnection` and `Encryption:Key`
  (see `O2S-backend/CLAUDE.md`). Without .NET the script skips it and says so; the frontend still starts.
- A local run never migrates the database (`Database:MigrateOnStartup` is off in Development).
- Health: `/health`; `/health/ready` also opens a database connection.

## No backend here: preview with mocked answers

Cloud containers have no .NET SDK or database. To look at a page anyway, `scripts/preview.js` opens it in headless
Chromium with a fake admin session (organization "Demo Garments Ltd", factory "Gazipur Unit 1") and answers every API
call itself: the shell's calls with data, lists with an empty page, anything else with an empty success.

```bash
node scripts/preview.js --route /app-config/data/materials --out <scratchpad>/materials.png
node scripts/preview.js --route /app-config/data/materials --click "New" --dialog --out <scratchpad>/materials.png
node scripts/preview.js --route /merchandising/masters/buyers --fixtures <scratchpad>/buyers.json --out <scratchpad>/buyers.png
```

- `--fixtures` is a JSON object from an O2S path suffix to the `Data` it answers, e.g.
  `{ "/merchandising/buyer/paginated-list": { "pageNumber": 1, "pageSize": 10, "totalItems": 1, "totalPages": 1, "data": [ … ] } }`.
  Shape the rows after the backend DTO (`O2S-backend/O2S/Features/<Module>/<Thing>/Dto/<Thing>.Dto.cs`).
- The script prints `EMPTY GET /api/v1/…` for every call it had no data for, and the page's console errors: add a
  fixture for whatever the page needs.
- Screenshots a person will see: the default `--scale 2`. Look at the image yourself (Read) before sending it.
- Say plainly that the data is made up and no backend ran.

**`O2S-frontend/CLAUDE.md` wins over this skill:** a scripted browser run (this preview, Playwright, headless
Chrome) only when the user asks for it in that request, such as "screenshot" or "show me". Starting the dev server
itself is not a test and needs no such request.
