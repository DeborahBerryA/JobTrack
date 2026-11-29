# Prompt log

A log of the important prompts used to build JobTrack with AI (Claude Code),
for the "How it was built with AI" section of the README.

---

## #1 — Create CLAUDE.md

**Date:** 2026-11-29

**Prompt:**

```
We are building JobTrack, a job application tracker, as the final project
of a course on building digital products with generative AI.

Create a CLAUDE.md file at the root of the project with:
- Project description (one paragraph)
- Stack: Node.js, Express, SQLite (better-sqlite3), plain HTML/JS frontend
- Planned commands: npm start, npm run dev, npm test
- Conventions: small commits, one feature per commit, English for code
  and commit messages, never commit .env
- Git workflow: work on the develop branch, never push directly to main
- A short "MVP user stories" section: add, list/filter, update status,
  delete an application

Keep it short and clear. Do not create any other file yet.
```

**Result:** Claude created `CLAUDE.md` at the project root with all six
requested sections and no other files. After confirmation, it was committed on
`develop` as `3513462` ("Add CLAUDE.md with project guidelines") and pushed to
`origin/develop`.

**What worked / what was difficult:**

- Worked: the prompt was specific (exact stack, commands, rules), so the output
  matched the request on the first try and needed no edits.
- Worked: the "do not create any other file yet" constraint was respected.
- Note: Claude added fields on its own to the "Add" user story (company,
  position, date, status). They were reasonable but were not part of the
  prompt. They should be reviewed before building the data model.

---

## #2 — Project skeleton

**Date:** 2026-11-29

**Prompt:**

```
Step 1 only: create the project skeleton for JobTrack. Follow CLAUDE.md.

- package.json with scripts start, dev and test (use node --test for tests
  and node --watch for dev)
- src/server.js: Express app with a GET /health route returning {"status":"ok"},
  reading PORT from the environment (default 3000)
- src/db.js: SQLite with better-sqlite3, creating the table applications
  (id, company, position, url, status, applied_date, created_at) if it
  does not exist; DB path from DB_PATH (default ./data/jobtrack.db)
- public/index.html: an empty page with the title "JobTrack"
- .env.example with PORT=3000 and DB_PATH=./data/jobtrack.db
- Make sure .gitignore ignores node_modules, .env, data/ and *.db

Do not code the features yet. Run npm install, start the server once to
check that /health works, then stop it. Add entry #2 to prompts.md, then
commit everything on develop with a clear message and push.
```

**Result:** Claude created `package.json`, `src/server.js`, `src/db.js`,
`public/index.html` and `.env.example`, and added `data/` and `*.db` to
`.gitignore` (`node_modules` and `.env` were already ignored). It installed
`express` 5 and `better-sqlite3`, started the server once, got
`{"status":"ok"}` from `GET /health`, checked that the `applications` table
was created with the 7 columns, then stopped the server.

**What worked / what was difficult:**

- Worked: the step-by-step scope ("Step 1 only", "do not code the features
  yet") kept the change small and easy to review.
- Worked: verifying `/health` and the table directly, instead of assuming the
  code was right.
- Choices Claude made on its own: the `start` and `dev` scripts load `.env`
  with Node's built-in `--env-file-if-exists` (no `dotenv` package, needs Node
  22.9+); `db.js` creates the `data/` folder if missing; `company`, `position`
  and `status` are `NOT NULL`, `status` defaults to `applied`, and
  `created_at` defaults to the current time; the server already serves
  `public/` as static files.
- `npm test` runs but finds 0 tests for now.

---

## #3 — Docker and DevContainer

**Date:** 2026-11-29

**Prompt:**

```
Step 2: containerize JobTrack and add a DevContainer. Follow CLAUDE.md.

- Dockerfile: based on node:22-slim (not alpine, better-sqlite3 needs to
  compile or download native binaries), install dependencies with npm ci,
  copy the source, expose port 3000, run "npm start"
- .dockerignore: node_modules, .git, .env, data, *.db
- docker-compose.yml: one service "app", build from the Dockerfile, map
  port 3000, load variables from .env, mount a named volume for the data
  folder so the SQLite database survives restarts
- .devcontainer/devcontainer.json: use the Node 22 image, forward port
  3000, run "npm install" after creation, and install the VS Code
  extensions for ESLint and Docker
- Copy .env.example to .env locally if it does not exist (do not commit .env)

Then check that it works: run "docker compose up --build -d", call
http://localhost:3000/health, then run "docker compose down". If something
fails, fix it and tell me what went wrong.

Add entry #3 to prompts.md (and any problem you hit to the Difficulties
section), then commit on develop and push.
```

**Result:** Claude created `Dockerfile`, `.dockerignore`, `docker-compose.yml`
and `.devcontainer/devcontainer.json`, and copied `.env.example` to `.env`
(ignored by Git, not committed). The first `docker compose up --build` failed
(see Difficulties #8). After the fix, the container started,
`GET /health` returned `{"status":"ok"}`, the database was created in
`/app/data` on the named volume `jobtrack-data`, and `docker compose down`
stopped everything while keeping the volume.

**What worked / what was difficult:**

- Difficult: the first build failed because `better-sqlite3` had to be
  compiled and the slim image has no build tools. Claude read the build log,
  found the cause and switched to a two-stage Dockerfile.
- Worked: asking Claude to run the check itself and fix what fails, instead
  of only writing the files.
- Choices Claude made on its own: the app runs as the non-root `node` user;
  `NODE_ENV=production` is set in the image; the DevContainer keeps
  `node_modules` in a Linux volume so the Windows build of `better-sqlite3`
  is not reused inside the container.
- The container logs `.env not found. Continuing without it.` This is
  harmless: `.env` is excluded from the image on purpose and the variables
  come from `env_file` in `docker-compose.yml`.

---

## #4 — User stories 1 and 2: add and list/filter applications

**Date:** 2026-11-29

**Prompt:**

```
User stories 1 and 2: add an application and list/filter applications.
Follow CLAUDE.md.

Backend (src/):
- POST /api/applications: create an application (company and position
  required, url, status and applied_date optional). Default status is
  "to_apply". Allowed statuses: to_apply, applied, interview, offer,
  rejected. Return 201 with the created object, or 400 with a clear error
  message if the data is invalid.
- GET /api/applications: list all applications, newest first, with an
  optional ?status= filter. Return 400 if the status is not allowed.
- Separate the app from the server start (src/app.js exports the Express
  app, src/server.js starts it) so it can be tested.

Tests (node --test, in test/):
- create a valid application, create with missing company (400),
  list all, filter by status, filter with an invalid status (400).
- Tests must use a temporary database, never the real one.

Run npm test and fix any failure. Make two separate commits (one per user
story) on develop, add entry #4 to prompts.md, and push.
```

**Result:** Claude split the app into `src/app.js` (Express app) and
`src/server.js` (starts it), and put the routes in `src/applications.js`.
Commit `15b6ea5` adds `POST /api/applications` with validation and its tests;
the next commit adds `GET /api/applications` with the `?status=` filter and
its tests. `npm test` passes 6/6 on the first run. Claude also checked that
the real database still had 0 rows and that the temporary test folders were
deleted.

**What worked / what was difficult:**

- Worked: a precise prompt (exact routes, status codes, statuses, test list)
  gave code that passed all tests on the first try.
- Worked: asking for "a temporary database, never the real one". The tests
  set `DB_PATH` to a temp folder before loading the app, and one test checks
  that this is the database in use.
- Choices Claude made on its own: `url` must be a valid http/https URL and
  `applied_date` must be a real date in `YYYY-MM-DD` format (both return 400
  otherwise); text fields are trimmed; malformed JSON returns a JSON 400
  error instead of an HTML page; the table is emptied before each test so
  tests do not depend on each other; the schema default status changed from
  `applied` to `to_apply`.
- To watch: the schema change only applies to new databases (`CREATE TABLE IF
  NOT EXISTS` does not modify an existing table). This is fine because the
  API always sets the status itself.
- "Two separate commits" was followed for the code; this entry is included in
  the second commit.

---

## #5 — User stories 3 and 4: update status and delete an application

**Date:** 2026-11-29

**Prompt:**

```
User stories 3 and 4: update the status of an application and delete an
application. Follow CLAUDE.md.

Backend (src/):
- PATCH /api/applications/:id: update the status (and optionally notes-free
  fields company, position, url, applied_date). Validate the status against
  the allowed list (to_apply, applied, interview, offer, rejected). Return
  200 with the updated object, 400 if invalid, 404 if the id does not exist.
- DELETE /api/applications/:id: delete the application. Return 204, or 404
  if the id does not exist.

Tests (node --test, in test/, temporary database only):
- update status OK, update with invalid status (400), update unknown id
  (404), delete OK, delete unknown id (404), and check that a deleted
  application no longer appears in the list.

Run npm test and fix any failure. Make two separate commits (one per user
story) on develop, add entry #5 to prompts.md, and push.
```

**Result:** Claude added `PATCH /api/applications/:id` (commit `28494c2`) and
`DELETE /api/applications/:id` (next commit) in `src/applications.js`, with
the 6 requested tests. `npm test` passes 12/12 on the first run, and the
temporary test folders are deleted after the run.

**What worked / what was difficult:**

- Worked: reusing the prompt structure from entry #4 (routes, status codes,
  test list) gave the same result: all tests passed on the first try.
- Worked: Claude reused the create validation for updates instead of writing
  a second set of rules, so both routes accept and reject the same values.
- Difficult: the phrase "notes-free fields" in my prompt was unclear. Claude
  read it as "the other fields" (company, position, url, applied_date) and
  there is no `notes` column. A clearer prompt would have avoided the guess.
- Choices Claude made on its own: PATCH is a partial update (only the fields
  sent are changed); an empty body returns 400; `company` and `position`
  cannot be set to empty, while `url` and `applied_date` can be cleared with
  `null` or `""`; a non-numeric id (e.g. `/api/applications/abc`) returns 404;
  the id is checked before the body, so an unknown id gives 404 even if the
  data is also invalid.
- This entry is included in the second commit, like entry #4.

---

## #6 — Frontend

**Date:** 2026-11-29

**Prompt:**

```
Build the frontend for JobTrack in public/ (plain HTML, CSS and JavaScript,
no framework, no build step). It must use the existing API. Follow CLAUDE.md.

Files: public/index.html, public/style.css, public/app.js.

Features:
- A form to add an application: company (required), position (required),
  url, applied date, status (default "to_apply").
- A table listing the applications: company, position, link to the offer,
  date, status, and actions. Newest first.
- A status filter above the table (All, To apply, Applied, Interview,
  Offer, Rejected) that calls GET /api/applications?status=.
- A dropdown in each row to change the status (PATCH), saved immediately.
- A delete button in each row with a confirmation step (DELETE).
- Show a colored badge for each status, an empty state message when there
  are no applications, and a clear error message if an API call fails.
- Clean, simple design: centered layout, readable typography, responsive
  on mobile. Escape all user text when inserting it in the page (no
  innerHTML with raw user data).

Then run the app (npm start), check that GET / and /api/applications
respond, and run npm test. Make one commit for the frontend on develop,
add entry #6 to prompts.md, and push.
```

**Result:** Claude wrote `public/index.html`, `public/style.css` and
`public/app.js` with all the requested features. With `npm start`, `GET /`,
`/style.css`, `/app.js` and `/api/applications` returned 200 (and
`?status=bad` returned 400). `npm test` still passes 12/12.

**What worked / what was difficult:**

- Worked: listing every feature in the prompt gave a complete first version
  in one step.
- Worked: the security rule "no innerHTML with raw user data" was followed.
  All user text goes through `textContent`, and the offer link is only
  created for `http`/`https` URLs, so a `javascript:` link cannot be injected.
- Limit: Claude checked the server responses but did not click through the
  page in a real browser, and did not add data to the real database. The
  page still needs a manual test (add, filter, change status, delete, mobile
  width).
- Choices Claude made on its own: the delete confirmation is inline ("Delete?"
  then "Yes, delete" / "Cancel") instead of a browser `confirm()` pop-up; if
  a status change no longer matches the active filter, the list reloads so
  the row disappears; on a failed status change the dropdown goes back to
  the old value; the form checks required fields and the URL before calling
  the API; the page has a dark mode that follows the system setting; on
  mobile each table row becomes a card.
- The commit contains both the frontend and this entry, to keep "one commit
  for the frontend".

---

## #7 — Redesign from a mockup

**Date:** 2026-11-29

**Prompt:**

```
Redesign the JobTrack frontend to match the mockup in docs/mockup.png.
Read the image first. Keep the existing API and do not change the backend
or the tests. Plain HTML, CSS and JavaScript only, no framework.
Follow CLAUDE.md.

Layout:
- Dark sidebar on the left with the JobTrack logo and three items:
  Overview (all applications + stats), Applications (all applications),
  Interviews (only applications with status "interview"). Clicking an item
  switches the view without reloading the page.
- Header with a title, a subtitle and a "+ New application" button.
- Four stat cards computed from the data: Total applications, Applied,
  Interviews, Offers.
- "Application history" card with a status filter, a search box (filters
  by company or position as the user types), and a table: company/position
  with a colored initial avatar, date, status badge, and action buttons.
- Footer line "Showing X of Y applications".

Features (all through the existing API):
- "+ New application" opens a modal form (company and position required,
  url, applied date, status). Close with Escape or a Cancel button.
- Edit button opens the same modal pre-filled and saves with PATCH,
  including changing the status.
- Delete button with a confirmation step.
- Empty state message, error messages for failed calls, responsive layout
  (sidebar collapses on small screens).
- Escape all user text when inserting it in the page.

Run the app and check it works, run npm test, add the next entry to
prompts.md, commit on develop with a clear message and push.
```

**Result:** Claude read `docs/mockup.png` and rewrote `public/index.html`,
`public/style.css` and `public/app.js`. The backend and tests were not
touched (`npm test` still 12/12). To check the result without touching my
real database, Claude started a second server on port 3100 with a temporary
database, created sample applications through the API (POST, PATCH with the
same body as the edit modal, DELETE), then took screenshots with headless
Microsoft Edge and compared them to the mockup. The temporary server and
database were deleted afterwards.

**What worked / what was difficult:**

- Worked: giving Claude an image of the target design. It read the mockup
  and reproduced the layout, colors, avatars, badges and icon buttons.
- Worked: screenshots as a check. Claude could see the page instead of only
  checking that the server answered. A sample company named
  `<img src=x onerror=alert(1)>` was displayed as plain text, which confirms
  that user text is escaped.
- Difficult: the first mobile screenshot looked cut off on the right. The
  cause was the tool, not the page: headless Edge does not make windows
  narrower than about 500px. Claude rechecked at a real 375px width inside
  an iframe, and the layout fit.
- Limit: screenshots do not click. Opening and closing the modal (Escape,
  Cancel), editing, deleting, search and filter were not clicked through in a
  real browser and still need a manual test.
- Choices Claude made on its own: the views use URL hashes (`#overview`,
  `#applications`, `#interviews`), so the browser back button works; the
  page loads all applications once and filters by status and search in the
  browser (the stat cards need the full list anyway), instead of calling
  `?status=` on each change; the stat cards only show on Overview; the
  status filter is hidden on Interviews; a small link icon next to the
  company opens the job offer (the mockup has no offer column); delete
  confirmation is a small modal; clicking outside a modal also closes it;
  the old dark mode was removed because the mockup is light only.
- `docs/mockup.png` is committed with this change so the README can show it.

---

## #8 — Refine the design (mockup v2)

**Date:** 2026-11-29

**Prompt:**

```
Update the frontend to match the new mockup in docs/mockup-v2.png, which
refines the current design. Keep the same features, the same API and the
same tests. Changes: inline SVG icons in the sidebar items and stat cards
(no icon library), a footer at the bottom of the sidebar with "Your career
companion." and "Version X" read from package.json, status badges with a
small colored dot, and the edit and delete icon buttons as in the mockup.
Run the app, run npm test, add the next entry to prompts.md, commit on
develop and push.
```

**Result:** Claude read `docs/mockup-v2.png` and updated `public/`: outlined
inline SVG icons (grid, briefcase, calendar in the sidebar; list, arrow,
clock, check in the stat cards; plus, search, pencil, cross), a sidebar
footer pinned to the bottom, larger dot badges, pill-shaped edit and delete
buttons, a bolder title and larger avatars. It checked the result with
headless Edge screenshots on a temporary server and database (port 3100),
as in entry #7. `npm test` still passes 12/12.

**What worked / what was difficult:**

- Difficult: "Version X read from package.json" conflicts with "same API".
  The browser can only load files from `public/`, so it cannot read
  `package.json`. Claude added a `version` field to the existing `/health`
  response (`{"status":"ok","version":"0.1.0"}`), which the page reads. It
  is an addition only: no route or existing field changed, and the tests did
  not need to change. This is the only backend change.
- Note: the page shows "Version 0.1.0" because that is the version in
  `package.json`; the mockup shows "Version 1.0". Changing the version in
  `package.json` will update the footer.
- Worked: the screenshot check found a real problem. At 375px the
  "Interviews" item in the top bar was cut off; Claude tightened the nav
  for very small screens and checked again at 375px and 340px.
- Choices Claude made on its own: the sidebar footer is hidden on small
  screens (where the sidebar becomes a top bar); the sidebar stays fixed
  while the page scrolls; the status filter uses a custom chevron like the
  mockup; avatar colors still depend on the company name, so they do not
  exactly match the mockup's colors.
- `docs/mockup-v2.png` is committed with this change.

---

## #9 — A code-reviewer agent and a /test skill

**Date:** 2026-11-29

**Prompt:**

```
Set up a specialized agent and a skill for this project, in the Claude Code
project format (inside the .claude/ folder).

1. A subagent "code-reviewer": reviews the changes since the last commit
   for bugs, missing input validation, security issues (SQL injection,
   XSS, secrets in code) and missing tests. It only reads and reports,
   it never edits files. Short, prioritized report.

2. A skill "/test": runs npm test, and if tests fail, summarizes each
   failure in plain language with the likely cause and the file to look at.
   If everything passes, it says so in one line.

Create these files in the correct locations for the current Claude Code
version, then use both once to prove they work: run /test, and ask the
code-reviewer agent to review the project. Update CLAUDE.md with a short
"Agents and skills" section explaining them. Add the next entry to
prompts.md, commit on develop and push.
```

**Result:** Claude created `.claude/agents/code-reviewer.md` (tools limited
to Read, Grep, Glob and Bash, with instructions to run only read-only
commands) and `.claude/skills/test/SKILL.md` (Claude Code 2.1.332). Both were
then run in a fresh Claude Code session from the project folder:

- `/test` answered in one line: `All 12 tests pass.`
- The `code-reviewer` agent reviewed the whole project and found no
  high-priority issues: SQL uses prepared statements, user data goes in with
  `textContent`, and there are no secrets in the repo. Medium findings: no
  server-side length limit on text fields, `.dockerignore` does not exclude
  `.env.*` files, and several error cases have no tests (invalid URL, date
  and status, malformed JSON, empty PATCH body, non-numeric id, `/health`).
  Low findings included `docker compose up` failing without a `.env` file,
  `npm` as PID 1 in Docker, and no security headers. `git status` showed
  that the agent did not change any file.

`CLAUDE.md` now has an "Agents and skills" section.

**What worked / what was difficult:**

- Difficult: the new skill and agent could not be used in the session that
  created them (`Unknown skill: test`, `Agent type 'code-reviewer' not
  found`). Claude Code loads them when a session starts. Claude ran them in
  a new non-interactive session instead (`claude -p "/test"`), which loaded
  the `.claude/` folder (see Difficulties #9).
- Worked: the reviewer found real, specific issues with file and line
  numbers, without false alarms, and stayed read-only.
- Not done yet: the review findings are not fixed. They are a good list for
  the next prompts (validation limits and more tests first).

---

## #10 — Review-then-fix loop

**Date:** 2026-11-29

**Prompt:**

```
Fix the Medium findings from the code-reviewer report, plus one Low one.
Follow CLAUDE.md. One commit per fix.

1. Add server-side length limits (company and position max 100 characters,
   url max 2048, status from the allowed list only) and return 400 with a
   clear message when exceeded.
2. Update .dockerignore to exclude .env.* files too.
3. Add tests for the missing error cases: invalid url, invalid date,
   invalid status, malformed JSON, empty PATCH body, non-numeric id, and
   GET /health.
4. Make "docker compose up" work on a fresh copy without a .env file
   (the .env should be optional, with sensible defaults).

Run npm test until everything is green. Add the next entry to prompts.md
describing this review-then-fix loop (what the reviewer found, what was
fixed), commit on develop and push.
```

**The loop:**

1. **Review (entry #9).** The `code-reviewer` agent found no High issues and
   three Medium ones: no server-side length limits, `.dockerignore` not
   excluding `.env.*`, and missing tests for error cases. One of its Low
   findings was that `docker compose up` failed without a `.env` file.
2. **Fix (this entry), one commit per fix:**
   - `a8b728b`: company and position are limited to 100 characters and the url
     to 2048, on POST and PATCH, with a clear 400 message. Status was
     already limited to the allowed list. The form's `maxlength` now
     matches the server. 3 new tests.
   - `77fa1ac`: `.dockerignore` excludes `.env.*`.
   - `a752eaa`: 7 new tests: invalid url (including `javascript:`), invalid date
     (`2026-02-30`), invalid status, malformed JSON, empty PATCH body,
     non-numeric id (PATCH and DELETE), and `GET /health`.
   - `0c7ab6f`: `.env` is optional in `docker-compose.yml`; the host port
     defaults to 3000 (`${PORT:-3000}`), and `PORT` and `DB_PATH` are fixed
     inside the container so the database always stays on the volume.
3. **Check.** `npm test` went from 12 to 22 tests, all passing (the `/test`
   skill was used during the work). Claude cloned the repo into a temporary
   folder (a fresh copy with no `.env`), added a dummy `.env.local`, and ran
   `docker compose up --build`: `/health` answered, the database was on the
   volume, and no `.env*` file was in the image. The test containers, volume
   and clone were deleted afterwards.
4. **Re-review.** The `code-reviewer` agent reviewed the 4 commits: all fixes
   correct and complete, no new High or Medium issue. Three Low notes:
   - Rows saved with the old, longer browser limits (200 characters) would
     now fail on edit. Claude checked my real database: 0 of 5 rows are
     over the new limits.
   - `env_file` with `required: false` needs Docker Compose 2.24 or newer.
     I have v5.6.1, so this only matters for other machines.
   - Two edge tests could be added (a url of exactly 2048 characters,
     PATCH limits for position and url).

**What worked / what was difficult:**

- Worked: separating review and fix. The reviewer only reports, I choose
  what to fix, and a second review checks the fixes. Each fix is a small
  commit that is easy to read and to revert.
- Worked: the new tests passed on the first run, which means the code
  already handled these cases. They now protect that behavior from future
  changes.
- Worked: testing "fresh copy without `.env`" on a real `git clone`
  instead of guessing; it also proved the `.dockerignore` fix.
- Difficult: my `npm start` server was using port 3000, so the Docker check
  ran on port 3200. The default (3000) was checked with `docker compose
  config` instead of a real run.
- Not done: the three Low notes from the re-review.

---

## #11 — Workflow rules in CLAUDE.md

**Date:** 2026-11-29

**Prompt:**

```
Update CLAUDE.md so the working rules match this workflow:
- Git: main is production, develop is integration. Each feature goes in a
  feature/<name> branch created from develop, merged into develop with
  --no-ff when validated. A release is a merge of develop into main, and
  deployment is done from main.
- Commits use the Conventional Commits format (feat, fix, docs, refactor,
  test, chore).
- Tests: always run the whole suite, and never change a test just to make
  it pass; explain the cause of a failure before fixing it.
- Before writing code for a feature, explain the plan and the files that
  will be touched, then wait for my approval.
- The development environment is a DevContainer and the app is deployed
  with Docker.
- Never write secrets in code; .env is ignored and .env.example is versioned.

Keep the existing content, just integrate these rules without duplicates.
Do this on a branch docs/workflow-rules created from develop, commit with
a Conventional Commits message, merge it into develop with --no-ff and
push develop. Add the next entry to prompts.md, and a note in the
Difficulties section: the first steps were done directly on develop with
non-conventional commits, and the workflow was aligned afterwards.
```

**Result:** Claude created the branch `docs/workflow-rules` from `develop` and
updated `CLAUDE.md`: a new "Environment" section (DevContainer, Docker), a
new "Working rules" section (plan and wait for approval, test rules), the
Conventional Commits format in "Conventions", and a rewritten "Git
workflow". The old rules were merged instead of repeated ("Never commit
`.env`" became the secrets rule; "never push directly to `main`" stayed in
the release rule). The change was committed as
`docs: align CLAUDE.md with the project workflow`, this entry as a second
`docs:` commit, then the branch was merged into `develop` with `--no-ff` and
`develop` was pushed.

**What worked / what was difficult:**

- Worked: this was the first change made the "right" way: its own branch,
  Conventional Commits messages and a `--no-ff` merge, which keeps the
  branch visible in the history.
- Choices Claude made on its own: since my branch name was
  `docs/workflow-rules` and not `feature/...`, `CLAUDE.md` says other work
  uses its type as prefix (`fix/<name>`, `docs/<name>`); "one feature per
  commit" became "one change per commit", because features now have their
  own branch; the "Commands (planned)" title was kept as it was.
- The `docs/workflow-rules` branch was merged but not pushed or deleted:
  only `develop` was pushed, as asked.
- See Difficulties #10: the workflow was aligned after the first steps.

---

## #12 — Prepare deployment on Render

**Date:** 2026-11-29

**Prompt (1/2):**

```
I want to prepare JobTrack for deployment on Render (free web service).

Acceptance criteria:
- The server listens on the PORT given by the platform and on 0.0.0.0,
  and creates the data folder at startup if it does not exist.
- When SEED_DEMO_DATA=true and the database is empty at startup, 4 demo
  applications (clearly fake companies) are inserted. Off by default and
  never active during tests.
- A GitHub Actions workflow .github/workflows/ci.yml runs npm ci and
  npm test on every push and pull request.
- CLAUDE.md has a short "Deployment" section, including the known
  limitation: the free Render filesystem is ephemeral, so SQLite data is
  lost on restart or redeploy.

Create a feature/deployment branch from develop. Before writing any code,
explain your plan and which files you will touch, and wait for my approval.
Follow CLAUDE.md. Run the whole test suite at the end. Then commit with
Conventional Commits, push the branch, merge it into develop with
--no-ff and push develop. Add the next entry to prompts.md (including the
ephemeral filesystem limitation in the Difficulties section).
```

**Prompt (2/2), after Claude's plan:**

```
approved. Yes, add a render.yaml: free web service, Docker runtime using
the existing Dockerfile, health check path /health, production branch
main, and env variables PORT is left to Render, DB_PATH pointing to a
writable folder, SEED_DEMO_DATA=true. No secrets in the file. Add it as
its own commit (chore: add render blueprint) and mention it in the
Deployment section of CLAUDE.md.
```

**Result:** Claude created `feature/deployment`, presented a plan (files,
commits, checks) and waited for approval, following the new rule in
`CLAUDE.md`. It noticed that the data folder was already created at startup
by `src/db.js`, so it only added a test for it. Commits on the branch:

- `feat: listen on 0.0.0.0 and the platform port` (`src/server.js`)
- `feat: seed demo data when SEED_DEMO_DATA is true`: new `src/seed.js`
  (4 fake companies ending in "(demo)", inserted in one transaction only
  when the table is empty), called from `src/server.js` only;
  `SEED_DEMO_DATA=false` in `.env.example`; new `test/seed.test.js`
- `chore: add GitHub Actions CI workflow` (`.github/workflows/ci.yml`)
- `chore: add render blueprint` (`render.yaml`: free Docker web service from
  `main`, `/health`, `DB_PATH=/app/data/jobtrack.db`, `SEED_DEMO_DATA=true`,
  no `PORT`, no secrets)
- `docs: add deployment section to CLAUDE.md`

Checks: the whole suite passes (28 tests). The real server was started twice
on a temporary database with `SEED_DEMO_DATA=true`: it listened on
`0.0.0.0`, created the missing data folder, inserted 4 demo rows the first
time and none the second time. The Docker image was run with Render's
settings (`PORT=10000` and the `render.yaml` variables): `/health` answered
and the demo data appeared.

**What worked / what was difficult:**

- Worked: "plan first, wait for approval". I could add the `render.yaml`
  request before any code was written, instead of asking for a change
  afterwards.
- Worked: acceptance criteria made the goal testable. A test proves that
  loading the app with `SEED_DEMO_DATA=true` does not seed, so the flag can
  never affect the tests.
- Difficult: the free Render filesystem is ephemeral (see Difficulties #11).
  Demo data hides the problem for visitors, but real data cannot be kept.
- Limit: the GitHub CLI (`gh`) is not installed, so Claude could not read
  the CI result. I have to check the **Actions** tab on GitHub. The Render
  service itself must be created from my Render account (New > Blueprint).
- Choice Claude made on its own: the CI workflow uses the `chore:` type,
  because `ci:` is not in the list of types in `CLAUDE.md`.

---

## #13 — Full code review saved as a document

**Date:** 2026-11-29

**Prompts:**

```
Use the code-reviewer agent to review the whole project, and show me its
full report with the High, Medium and Low findings.
```

```
Use the code-reviewer agent to review the whole project, then save its
full report (High, Medium and Low findings) in docs/code-review.md, with
today's date and a short title. Use a docs/code-review branch from
develop, commit with Conventional Commits, merge into develop with
--no-ff and push develop. Add the next entry to prompts.md.
```

**Result:** The `code-reviewer` agent reviewed the whole project at
`d739839` (after the deployment work): no High findings, 4 Medium, 7 Low,
and 28/28 tests passing. Claude saved the full report in
`docs/code-review.md` (title, date, reviewed version, scope, what was
checked and clean, then one table per priority) on the `docs/code-review`
branch, committed it as `docs: add code review report for the whole
project`, merged it into `develop` with `--no-ff` and pushed `develop`.

- **Clean:** SQL (parameters only), XSS (`textContent` only), secrets,
  demo data seeding, PORT, CI and the Render blueprint.
- **Medium (all missing tests):** PATCH clearing `url` / `applied_date` and
  changing several fields; PATCH validation errors (url, date, null or empty
  company/position); a non-object body, a body without the JSON
  `Content-Type`, a missing `position`; a PATCH with only unknown fields.
- **Low:** a generic error message for every 4xx; the server always on
  `0.0.0.0`, so `npm start` on my computer is reachable from my local
  network; the public demo has no login; no clean shutdown in Docker; test
  and doc files copied into the image; no Docker health check or restart
  policy; CI runs twice for pull requests.

**What worked / what was difficult:**

- Worked: a saved, dated report is a to-do list for the next fixes and a
  proof of review for the course, instead of a message lost in the terminal.
- Worked: the agent also listed what it checked and found clean, which is
  as useful as the problems.
- Choice Claude made on its own: the second prompt asked for the same review
  as the first one, a few minutes later, with no code change in between.
  Claude saved that report instead of running the agent a second time on
  identical code.
- Note: my four screenshots in `docs/` (`ci-passing.png`,
  `docker-running.png`, `new-application-modal.png`, `screenshot.png`) are
  not tracked by Git and were not included in this commit.
- Not done: none of the findings is fixed yet.

---

## #14 — Write the README

**Date:** 2026-11-29

**Prompt (1/2):**

```
I want to write the project README.md for JobTrack. It is the main
document graded in my course, so it must tell the real story of the
project, honestly.

Use exactly these 5 sections:
1. What it is: the problem, who it is for, and the minimum moment of value,
   in one clear sentence. Include docs/screenshot.png.
2. Features: the 4 MVP user stories (add, list/filter, update status,
   delete) plus the edit/search/stats of the dashboard, and a Backlog
   (notes per application, follow-up reminders, authentication, CSV
   export, statistics).
3. How to run it: requirements, .env.example and its variables, how to
   start it with Docker (docker compose up), with the DevContainer, how
   to run the tests, and the deployed URL (write "to be added after the
   first deployment" for now, do not invent one). Include
   docs/docker-running.png.
4. How it was built with AI: the workflow (main/develop/feature branches,
   Conventional Commits), CLAUDE.md, the code-reviewer agent and /test
   skill, one real prompt from prompts.md with its result, the review
   then fix loop, what went well and what was hard (summarize the
   Difficulties section of prompts.md, including that the first steps were
   done directly on develop). Explain why Render and not Vercel: SQLite
   needs a persistent file system that serverless does not provide.
   Also reference docs/ci-passing.png as proof that the GitHub Actions
   CI passes.
5. Status and next steps: what works, what does not (free Render
   filesystem is ephemeral so data can be lost on restart), and the
   natural next step (a persistent database or a paid disk).

Base everything on the real repository (code, tests, CLAUDE.md,
prompts.md, git log). Do not invent features, numbers or URLs. Only
reference image files that exist in docs/. Instructions must work on a
clean machine.

Create a docs/readme branch from develop. Before writing, show me a short
plan and wait for my approval. Then commit with Conventional Commits,
merge into develop with --no-ff and push develop. Add the next entry to
prompts.md.
```

**Prompt (2/2), after Claude's plan:**

```
approved. Feature prompt #12 (the deployment prompt) as the main example
in section 4, with its result and the CI proof. Mention prompt #4 briefly
as an example of the early, less structured stage, to show how the method
evolved.
```

**Result:** Claude read the repository first (README, test count, commit
count, `prompts.md` headings and Difficulties) and proposed a plan section
by section, with the real numbers it would use and two open questions. After
my approval, it wrote `README.md` with exactly the 5 sections, used prompt #12
as the main example (full prompt, result, CI screenshot) and prompt #4 as the
early stage, checked that every local link and image exists, then committed
`docs: write project README` on `docs/readme`, merged into `develop` with
`--no-ff` and pushed.

**What worked / what was difficult:**

- Worked: "base everything on the real repository" plus a plan first. The
  plan listed every number (28 tests, 13 prompt entries, 11 difficulties)
  and its source, so I could check it before any text was written.
- Difficult: "instructions must work on a clean machine" found two real
  problems that I had not seen:
  - a plain `git clone` gives `main`, which still has only the initial
    commit (no release yet), so the README says to clone `develop` until
    the first release;
  - running without Docker needs C/C++ build tools, because
    `better-sqlite3` compiles during `npm install` (the same cause as
    Difficulty #8). The README recommends Docker or the DevContainer.
- Honest limits written in the README: no public URL yet, no
  authentication, data lost on Render's free plan, open review findings,
  and the DevContainer never opened in VS Code during the project.
- Choices Claude made on its own: the commit count was left out of the
  README because it changes with every commit; the README explains the
  `PORT` variable for both `npm start` and Docker Compose.

---

## #15 — Condensed README, checked against the repo

**Date:** 2026-11-29

**Prompts:**

```
I replaced README.md with a shorter version. Check that every file and
image it links to exists, and that nothing in it contradicts the repo.
Then commit it on a docs/readme-condensed branch from develop with a
Conventional Commits message, merge into develop with --no-ff and push
develop. Add the next entry to prompts.md.
```

```
Change the README to match the app: use version 0.1.0 everywhere (the
header line, the Roadmap table with v0.1.0 current, v0.2.0 persistent
data and review findings fixed, v0.3.0 authentication, v1.0.0 notes,
reminders, CSV export and statistics, and "Known limitations of v0.1.0").
Do not bump package.json. Also apply your two suggestions: say
"deployment prepared (Render blueprint)" in the What works row, and add
one line to the limitations: "Not deployed yet: no release on main, no
Render service created." Also add the image docs/new-application-modal.png
in section 2, right after the user stories table, with the alt text: The
"New application" form. Then commit on docs/readme-condensed, merge into
develop with --no-ff, push and add the prompts.md entry.
```

**Result:**

- First attempt: the README on disk was still the committed long version
  (`git status` clean), because my shorter version had not been saved yet.
  Claude did not commit anything and asked me to save it.
- After saving: all linked files and images existed and the 5 sections were
  kept, but Claude found three contradictions with the repo:
  - the README said "Version 1.0" while `package.json`, the sidebar footer
    and `/health` say `0.1.0`;
  - the roadmap listed a "demo deployment" in the current version, while
    nothing is deployed (`main` has only the initial commit);
  - the "not deployed yet" limitation had disappeared.

  Claude did not fix them on its own, because the text was mine. It
  proposed options and waited for my decision.
- Second prompt: version 0.1.0 everywhere, with a roadmap v0.1.0 → v0.2.0
  → v0.3.0 → v1.0.0. The current row says "deployment prepared (Render
  blueprint)", the "Not deployed yet" line was added to the limitations,
  and `docs/new-application-modal.png` was added after the user stories
  table. All 8 linked files exist.
- Committed as `docs: condense README and align version with the app` on
  `docs/readme-condensed`, merged into `develop` with `--no-ff`, pushed.

**What worked / what was difficult:**

- Worked: asking the AI to check my own text against the repo. It found a
  version number that the app contradicts, which a reader could easily
  notice in the running app.
- Worked: when the text is mine, the AI proposed fixes and let me decide
  (keep 0.1.0 instead of bumping `package.json`), instead of rewriting it.
- Difficult: I said the file was replaced before saving it. Checking
  `git status` first avoided committing the old version under a new
  message.
- My "What works row" was applied to the current (v0.1.0) row of the
  Roadmap table, where "demo deployment" was. The "What works" paragraph
  already said "a Render blueprint".

---

## #16 — Release check for v0.1.0

**Date:** 2026-11-29

**Prompt (1/2):**

```
Prepare the release v0.1.0 of JobTrack. Do NOT merge into main yet.

1. Check that the 4 MVP user stories are implemented and tested.
2. Check that there are no secrets or personal data in the repository
   or its history: .env and *.db files must not be tracked, no API keys
   or passwords, and the screenshots in docs/ must only show fake data.
3. Run the whole test suite.
4. Check that every file and image linked from README.md exists.
5. Since main will contain the release, update the README clone
   instructions to a plain "git clone" and remove the note saying the
   code is only on develop. Do this on a docs/release-readme branch from
   develop, with Conventional Commits, merge into develop with --no-ff
   and push develop. Keep the "Not deployed yet" limitation, it is still
   true.

Then give me a short report (what passed, anything to fix) and the exact
git commands to merge develop into main with --no-ff, using the message
"chore(release): publish MVP v0.1.0", then tag v0.1.0 and push main and
the tag. Wait for my approval before running them.
```

**Prompt (2/2), after Claude's report:**

```
The screenshots contain only fake demo data, so that point is fine. Fix
the wording issues you found in the README as you suggested, add the
prompts.md entry for this release check on develop first, keep the
Co-Authored-By line on the merge commit, then run the release commands
(merge develop into main, tag v0.1.0, push main and the tag) and switch
back to develop. Afterwards tell me the state of main and the tag.
```

**Result of the check:**

- **User stories:** all 4 are implemented and tested. Add has 10 tests,
  list/filter 3, update status 6, and delete 3.
- **Tests:** 28/28 passing.
- **Secrets:** no `.env`, `.db` or `.sqlite` file is tracked or was ever in
  the history (only `.env.example`, with no real values). A scan of the full
  history found no API key, password, token or private key.
- **README links:** all 8 linked files and images exist.
- **README for the release:** plain `git clone` instead of
  `git clone -b develop`, and the "code is on `develop`" note removed
  (`docs: use a plain git clone in README for the release`).
- **Merge path:** `main` (initial commit only) is an ancestor of `develop`,
  so the release merge has no conflicts.

**Points Claude raised, and my decisions:**

- **Screenshots:** they show real company names (Ubisoft, Decathlon, ...),
  not "(demo)" entries, and only I could say whether the data was fake. I
  confirmed it is fake demo data.
- **Emails:** my personal email addresses are in the commit metadata
  (normal for Git, already public). Rewriting history was not recommended;
  for future commits I can use my GitHub "noreply" address.
- **Wording:** "Not deployed yet: no release on main, ..." would become half
  false after the release. It was changed to "Not deployed yet: no Render
  service created."

**What worked / what was difficult:**

- Worked: a checklist release prompt with "wait for my approval before
  running" the commands that change `main`. The irreversible part (merge,
  tag, push) only happened after I had read the report.
- Worked: the check looked at the whole Git history, not only the current
  files, because a secret removed later would still be in old commits.
- Difficult: some checks cannot be automated. Only I know whether the
  screenshot data is fake, so Claude asked instead of guessing.
- Next, approved: merge `develop` into `main` with `--no-ff` ("chore(release):
  publish MVP v0.1.0"), tag `v0.1.0`, push `main` and the tag.

---

## #17 — Deployment on Render and live demo in the README

**Date:** 2026-11-29

**What I did myself:** after the v0.1.0 release (`main` at `a117f61`, tag
`v0.1.0`), I created the service in my Render account from the
`render.yaml` blueprint on `main` (free plan). The app is live at
<https://jobtrack-m3p7.onrender.com>. I took the screenshot
`docs/deployed-app.png`.

**Prompt:**

```
The app is now deployed on Render at https://jobtrack-m3p7.onrender.com
(free plan, deployed from main through render.yaml). Update the README and
prompts.md to match, and only state what is true.

README:
- Section 3: replace "to be added after the first deployment" with the
  live demo URL, and add the image docs/deployed-app.png with the caption
  "The public demo on Render".
- Section 5: in "What works", say the app is deployed on Render (free
  plan). Remove the limitation "Not deployed yet". Keep the other
  limitations: ephemeral data, no authentication (anyone with the URL can
  see and change the data), open review findings.
- The first load after inactivity can take about a minute because the
  free service sleeps: mention it next to the URL.

prompts.md: add the next entry for the deployment on Render, and add to
the Difficulties section: Render asked for a credit card to verify my
identity even for the free plan (a temporary $1 authorization), and I
first landed on the workspace upgrade page by mistake and did not change
my Hobby plan.

Use a docs/readme-live branch from develop, Conventional Commits, merge
into develop with --no-ff and push develop. Then show me the commands to
merge develop into main with the message "chore(release): add live demo
URL to the README", and wait for my approval before running them.
```

**Result:**

- **Live check:** before writing anything, Claude checked the live app:
  - `/health` returned `{"status":"ok","version":"0.1.0"}` and the home page
    loaded.
  - `/api/applications` returned the 4 demo applications plus one entry
    added after startup ("Amazon"). That shows the "anyone can change the
    data" limitation in practice.
  - Claude also looked at `docs/deployed-app.png` before committing it: it
    shows the live URL and demo data only.
- **README:**
  - The live URL replaces "to be added", with the note about the
    one-minute first load after inactivity.
  - The screenshot is added, with the caption "The public demo on Render".
  - "What works" now says the app is deployed on Render (free plan).
  - "Not deployed yet" is removed; the other limitations are kept.
  - The current row of the roadmap no longer says "deployment prepared"
    but "public demo on Render".
- Committed as `docs: add live demo URL and screenshot to README` on
  `docs/readme-live`, merged into `develop` with `--no-ff`.

**What worked / what was difficult:**

- Worked: "only state what is true". Claude checked the live URL and the
  screenshot instead of copying my description, and it found one more
  outdated phrase that I had not listed (the roadmap row).
- Difficult: creating the Render account (see Difficulties #12).
- Note: my request answered in about a second because the service was
  awake. The one-minute delay only happens after a period of inactivity,
  when the free service is asleep.

---

## Difficulties and lessons learned

1. **Claude Code install failed with EBUSY.** The Windows installer stopped
   with `EBUSY: resource busy or locked` on the staging folder in
   `.cache\claude`. I deleted the staging folder, reran the installer from a
   normal (non-admin) PowerShell, and it worked.
   **Lesson:** I would close other terminals and run the installer from a
   normal PowerShell from the start, and clean the staging folder before
   retrying.

2. **`claude` command not found.** After the install, `C:\Users\HP\.local\bin`
   was not in my PATH. I added it to the user PATH and restarted the terminal.
   **Lesson:** I would check the install output for the install folder and
   verify it is in the PATH before trying to run the command.

3. **Claude Code needs a paid plan.** It is not included in the free Claude
   plan, so I had to subscribe to Claude Pro, which I had not planned for.
   **Lesson:** I would check the plan requirements and budget for them before
   starting the project.

4. **Auto mode did not ask before creating files.** Claude Code ran in auto
   mode by default, so it created files without asking for permission. I had
   to review the results myself.
   **Lesson:** I would check the permission mode at the start of the session
   and review every diff before committing.

5. **Claude added fields on its own.** In the "Add" user story, Claude added
   company, position, date and status without being asked. I reviewed them
   before designing the database.
   **Lesson:** I would list the exact fields in the prompt so the AI does not
   have to guess.

6. **I changed the planned order.** I built the project skeleton before
   Docker, because the Dockerfile needs a `package.json`.
   **Lesson:** I would map the dependencies between steps before fixing the
   order of the plan.

7. **Line ending warnings (LF to CRLF).** Git on Windows warned that LF would
   be replaced by CRLF. I ignored it because it does not affect the files.
   **Lesson:** I would add a `.gitattributes` file at the start of the project
   to set line endings once and avoid the warnings.

8. **Docker build failed on `better-sqlite3`.** `npm ci` stopped with
   `gyp ERR! find Python`. I expected `node:22-slim` to download a prebuilt
   binary, but `better-sqlite3` 13 has no download step and always compiles
   with `node-gyp`, and the slim image has no Python or C++ compiler. The fix
   was a two-stage Dockerfile: a build stage that installs `python3`, `make`
   and `g++` and runs `npm ci`, then a slim final image that only copies
   `node_modules`.
   **Lesson:** I would check how a native package installs (prebuilt or
   compiled) before choosing a base image, and read the build log before
   guessing.

9. **New agent and skill not available right away.** After creating
   `.claude/agents/code-reviewer.md` and `.claude/skills/test/SKILL.md`,
   the same Claude Code session answered `Unknown skill: test` and
   `Agent type 'code-reviewer' not found`, because they are loaded when a
   session starts. Running them in a new session (`claude -p "/test"`)
   worked.
   **Lesson:** I would restart Claude Code (or open a new session) after
   adding an agent or a skill, before trying to use it.

10. **Workflow aligned afterwards.** The first steps (entries #1 to #10) were
    done directly on `develop`, without feature branches, and with
    non-conventional commit messages (e.g. `Add project skeleton with
    Express server and SQLite setup` instead of `feat: add project
    skeleton`). The workflow (feature branches, `--no-ff` merges,
    Conventional Commits) was written into `CLAUDE.md` only in entry #11,
    and is followed from then on. The old commits were not rewritten, to
    keep the pushed history intact.
    **Lesson:** I would write the full Git workflow and commit format in
    `CLAUDE.md` at the very start, before the first feature, so the AI
    follows it from the first commit.

11. **Ephemeral filesystem on the free Render plan.** The free web service
    has no persistent disk: the SQLite file in `/app/data` is deleted on
    every restart or redeploy, and free services also stop after a period
    of inactivity. Everything users add to the deployed app is eventually
    lost. I chose to accept it for this course project: the deployed app is
    a demo, refilled with 4 fake applications at each start
    (`SEED_DEMO_DATA=true`), and the limitation is documented in
    `CLAUDE.md`.
    **Lesson:** I would check the hosting plan's storage before choosing
    SQLite for a deployed app. Keeping data would need a paid persistent
    disk or an external database (e.g. a hosted PostgreSQL).

12. **Render account setup.** Render asked for a credit card to verify my
    identity, even for the free plan (a temporary $1 authorization). I also
    first landed on the workspace upgrade page by mistake. I did not change
    anything there and kept my Hobby plan.
    **Lesson:** I would expect a card check even on free hosting plans, and
    read each page carefully before confirming anything during sign-up, so
    as not to upgrade to a paid plan by mistake.
