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
