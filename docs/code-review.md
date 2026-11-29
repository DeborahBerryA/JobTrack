# Code review: whole project after the deployment setup

**Date:** 2026-11-29
**Reviewer:** `code-reviewer` subagent (`.claude/agents/code-reviewer.md`),
read-only
**Reviewed version:** `develop` at `d739839` (after merging
`feature/deployment`)
**Result:** no High findings, 4 Medium (missing tests), 7 Low. `npm test`:
28/28 passing.

## Scope

The whole project: everything under `src/`, `public/` and `test/`, plus
`Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.gitignore`,
`.env.example`, `render.yaml`, `.github/workflows/ci.yml` and
`.devcontainer/devcontainer.json`. The seed, PORT/HOST, CI and Render
changes got a close look.

## Checked and clean

- **SQL:** every query uses parameters. The dynamic `SET` clause in
  `src/applications.js:141-143` only uses column names from the fixed
  `FIELDS` list.
- **XSS:** `public/app.js` inserts user data only with `textContent` or DOM
  properties. The only `innerHTML` (line 158) is static SVG markup, and
  links pass `isSafeUrl` (http/https only).
- **Secrets:** none in the code. `.env` is ignored by both Git and Docker,
  and `.env.example` and `render.yaml` hold no real values.
- **Seed:** it only runs when `SEED_DEMO_DATA` is exactly `"true"` and the
  table is empty, inserts in one transaction, and is only called from
  `src/server.js`. The tests confirm that loading `app.js` never seeds.
- **PORT:** `Number(process.env.PORT) || 3000` handles a missing, empty or
  non-numeric value.
- **CI:** read-only permissions, Node 22 (which matches `engines >=22.9`
  and `--env-file-if-exists`), `npm ci`, then `npm test`.
- **Render blueprint:** the fields are valid, the health check path matches
  the `/health` route, and `DB_PATH` matches the `/app/data` folder the
  image creates for the `node` user.

## High

None.

## Medium

| # | Where | Problem | Suggested fix |
|---|---|---|---|
| M1 | `test/applications.test.js` (no test exists) | Nothing tests that PATCH can clear `url` / `applied_date` with `""` or update several fields at once, though the frontend relies on this on every edit (`public/app.js:375-382`). | Add a PATCH test that sends `{ url: '', applied_date: '' }` and expects `null`, and one that updates company, position and status together. |
| M2 | `test/applications.test.js` (no test exists) | PATCH validation errors are only tested for status and company length; nothing covers an invalid url, an invalid date, `company: null` or `position: ''` on PATCH. | Add PATCH 400 tests for these, mirroring the POST error tests. |
| M3 | `test/applications.test.js` (no test exists) | The "Request body must be a JSON object" branch (`src/applications.js:40-42`) is never tested, and neither is a POST without the JSON `Content-Type` (in Express 5 `req.body` is then `undefined`). | Add 400 tests for an array body, a body sent without `Content-Type: application/json`, and a POST missing `position`. |
| M4 | `test/applications.test.js` (no test exists) | Nothing tests a PATCH with only unknown fields (e.g. `{ foo: 1 }`), which should give 400 like an empty body. | Add one assertion to the existing empty-body test. |

## Low

| # | Where | Problem | Suggested fix |
|---|---|---|---|
| L1 | `src/app.js:20` | Every error that is not a 500 returns "Invalid request body", including a bad URL encoding in the id (e.g. `PATCH /api/applications/%E0` gives a 400 from the Express router) and any 5xx other than 500, which is also not logged. | Use the error's own message for 4xx errors (or a generic "Bad request"), and treat every status >= 500 as an internal error and log it. |
| L2 | `src/server.js:8` | `HOST` is always `0.0.0.0`, so running `npm start` on the local machine (outside Docker or the DevContainer) exposes the app on the local network, and the app has no authentication. The startup log also prints `http://0.0.0.0:3000`, which is not a useful local link. | Read `HOST` from the environment, defaulting to `127.0.0.1` locally, and set `HOST=0.0.0.0` in `Dockerfile` / `render.yaml`. |
| L3 | `render.yaml:3-19` | The public Render demo has no authentication, so any visitor can edit or delete all rows. Restarts limit the damage, and `CLAUDE.md` already calls this a demo. | Mention in the README that the demo is shared and public; no code change is needed for the course scope. |
| L4 | `src/server.js:15`, `Dockerfile:30` | There is no SIGTERM handler, and `npm` as the container's main process does not reliably pass stop signals on, so `docker stop` or a Render redeploy may wait for the timeout and kill the process without closing the database. | Use `CMD ["node", "src/server.js"]` (Docker and Render pass env vars directly, so `.env` loading is not needed there), and add a SIGTERM handler that closes the server and calls `db.close()`. |
| L5 | `.dockerignore:1-6` | `COPY . .` copies `test/`, `docs/*.png`, `.claude/`, `.github/`, `.devcontainer/` and `prompts.md` into the production image. | Add these paths to `.dockerignore`. |
| L6 | `Dockerfile`, `docker-compose.yml` | Neither has a health check or restart policy for local Docker runs (Render has its own). | Optionally add `restart: unless-stopped` and a `healthcheck` that calls `/health`. |
| L7 | `.github/workflows/ci.yml:3-5` | Triggering on both `push` and `pull_request` runs CI twice for pull requests from branches in the same repository. | Limit `push` to `main` and `develop` (for example `push: { branches: [main, develop] }`), or accept the duplicate runs. |

## Status

None of these findings is fixed yet. Suggested order: M1–M4 (tests), then
L2 (local server reachable from the network).
