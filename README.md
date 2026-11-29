# JobTrack

## 1. What it is

When you look for a job, your applications end up scattered across job
sites, emails and notes, and it becomes hard to remember where you applied
and what stage each application is at. **JobTrack** is a small web app for
job seekers who send many applications and want to follow them in one
place.

**Minimum moment of value:** you add an application (company, position,
status) and it immediately appears in your dashboard, with its status badge
and the counters updated.

![JobTrack dashboard](docs/screenshot.png)

JobTrack is the final project of a course on building digital products with
generative AI. It was built with Claude Code (see
[section 4](#4-how-it-was-built-with-ai)).

## 2. Features

### MVP user stories

| User story | In the app |
|---|---|
| **Add** an application | "+ New application" opens a form: company and position (required), job offer URL, applied date, status (default "To apply"). |
| **List / filter** applications | A table, newest first, with a status filter (All, To apply, Applied, Interview, Offer, Rejected) and an "Interviews" view in the sidebar. |
| **Update the status** | The edit button opens the same form pre-filled; the status can be changed there. |
| **Delete** an application | The delete button asks for confirmation first. |

### Dashboard extras

- **Edit** every field of an application, not only the status.
- **Search** by company or position, as you type.
- **Stats:** 4 cards computed from your data: Total applications, Applied,
  Interviews, Offers.
- "Showing X of Y applications", status badges, a link to the job offer, an
  empty state and clear error messages.
- Responsive: on a phone the sidebar becomes a top bar and the table rows
  become cards.
- User text is always escaped (no HTML injection), and the API validates
  every field (required fields, allowed statuses, http/https URLs, real
  dates, length limits).

### Backlog (not built yet)

- Notes per application
- Follow-up reminders
- Authentication (user accounts)
- CSV export
- Statistics (beyond the 4 counters, e.g. trends over time)

## 3. How to run it

### Requirements

- [Git](https://git-scm.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) with
  Docker Compose **2.24 or newer** (needed for the optional `.env` file)
- Optional: [VS Code](https://code.visualstudio.com/) with the
  **Dev Containers** extension, to develop in the DevContainer

> **Without Docker:** you need Node.js **22.9 or newer** *and* C/C++ build
> tools (Python 3, `make`, a C++ compiler; on Windows, the Visual Studio
> Build Tools), because `better-sqlite3` compiles natively during
> `npm install`. Docker and the DevContainer already include them, so they
> are the recommended ways to run JobTrack.

### Get the code

Until the first release, the code is on the `develop` branch (`main` is
production and has not received a release yet):

```bash
git clone -b develop https://github.com/DeborahBerryA/JobTrack.git
cd JobTrack
```

### Configuration (`.env`, optional)

Copying `.env.example` to `.env` is **optional**: every variable has a
default.

```bash
cp .env.example .env
```

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port of the web server. With Docker Compose, it is the port on your machine. |
| `DB_PATH` | `./data/jobtrack.db` | Path of the SQLite database file (the folder is created at startup). With Docker Compose it is fixed to `/app/data/jobtrack.db`, on a named volume. |
| `SEED_DEMO_DATA` | `false` | If `true` and the database is empty at startup, 4 fake demo applications are inserted. |

`.env` is ignored by Git; never put secrets in the code.

### Start with Docker (recommended)

```bash
docker compose up --build
```

Then open <http://localhost:3000>. The health check is
<http://localhost:3000/health>.

- Your data is kept in the Docker volume `jobtrack-data`, so it survives
  restarts.
- Port 3000 already used? Run `PORT=3001 docker compose up --build`
  (PowerShell: `$env:PORT=3001; docker compose up --build`).
- Stop with `Ctrl+C` or `docker compose down`. `docker compose down -v`
  also deletes the data.

![The JobTrack container running in Docker Desktop](docs/docker-running.png)

### Develop in the DevContainer

1. Open the `JobTrack` folder in VS Code.
2. Run **Dev Containers: Reopen in Container**. The container uses Node 22,
   runs `npm install` after creation and installs the ESLint and Docker
   extensions.
3. In the container terminal:

   ```bash
   npm run dev   # server with auto-reload
   npm start     # or: normal start
   ```

4. Port 3000 is forwarded: open <http://localhost:3000>.

### Run the tests

In the DevContainer terminal (or locally, if you have Node 22.9+ and the
build tools, after `npm install`):

```bash
npm test
```

The suite has **28 tests** (`node --test`, files in `test/`). They use a
temporary database and never touch your data. The same tests run on GitHub
Actions for every push and pull request (`.github/workflows/ci.yml`).

### Deployed version

URL: *to be added after the first deployment.*

The deployment is prepared for [Render](https://render.com) (free web
service, Docker) with the blueprint [`render.yaml`](render.yaml); see
[section 5](#5-status-and-next-steps) for its limitation.

## 4. How it was built with AI

JobTrack was built step by step with **Claude Code**. Every important prompt
is logged in [`prompts.md`](prompts.md) (13 entries) with its result and what
worked or was difficult.

### Workflow

- **Git:** `main` is production and `develop` is integration. Each feature
  goes in a `feature/<name>` branch (other work: `fix/<name>`,
  `docs/<name>`) created from `develop`, and is merged back with `--no-ff`
  once validated. A release is a merge of `develop` into `main`, and
  deployment is done from `main`.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/)
  (`feat`, `fix`, `docs`, `refactor`, `test`, `chore`).
- **[`CLAUDE.md`](CLAUDE.md)** is the rulebook Claude reads at the start of
  each session: stack, commands, conventions, Git workflow, deployment, and
  working rules. Two of these rules shaped the work: *explain the plan and
  wait for approval before coding a feature*, and *always run the whole
  test suite and never change a test just to make it pass*.
- **A specialized agent and a skill**, in `.claude/`:
  - the **`code-reviewer`** agent reviews changes (or the whole project) for
    bugs, missing validation, SQL injection, XSS, secrets and missing tests.
    It is read-only: it reports by priority and never edits files;
  - the **`/test`** skill runs `npm test` and, on failure, explains each
    failing test in plain language with the likely cause and the file to
    look at.

### How the method evolved

At the start, prompts were precise but the process was loose. For example,
prompt #4 ("User stories 1 and 2: add an application and list/filter
applications") listed the routes, status codes and tests, and its 6 tests
passed on the first run. But the work went directly on `develop`, without a
branch, with no plan to approve, and with commit messages such as `Add POST
/api/applications to create an application`. Claude also made several
decisions on its own (URL and date validation, trimming text), which I only
discovered afterwards in its summary.

By the end, every change had its own branch, a plan approved before any
code, Conventional Commits and a `--no-ff` merge.

### Main example: preparing the deployment (prompt #12)

The prompt gave acceptance criteria and asked for a plan first:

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

**Result:**

- Claude created `feature/deployment` and answered with a plan: files,
  commits, checks, and what it could not check. It also pointed out that
  the data folder was already created at startup by `src/db.js`. Because
  nothing was coded yet, I could add one request in my approval: a Render
  blueprint (`render.yaml`).
- Six commits on the branch:
  - `feat: listen on 0.0.0.0 and the platform port`
  - `feat: seed demo data when SEED_DEMO_DATA is true` (new `src/seed.js`,
    only called from `src/server.js`, with tests)
  - `chore: add GitHub Actions CI workflow`
  - `chore: add render blueprint`
  - `docs: add deployment section to CLAUDE.md`
  - `docs: add prompts.md entry #12`
- The branch was then merged into `develop` with `--no-ff`.
- **Checks:**
  - The whole suite passed (28 tests). One test proves that loading the app
    with `SEED_DEMO_DATA=true` does not seed, so the flag cannot affect the
    tests.
  - The real server was started twice on a temporary database: it listened
    on `0.0.0.0`, inserted 4 demo rows the first time and none the second
    time.
  - The Docker image was run with Render's settings (`PORT=10000`): the
    health check answered and the demo data appeared.
- **CI proof:** the new GitHub Actions workflow ran on both pushes and
  passed:

![GitHub Actions: both CI runs passing](docs/ci-passing.png)

### The review-then-fix loop

1. **Review:** the `code-reviewer` agent reviewed the whole project. It
   found no High issue and 3 Medium ones:
   - no server-side length limits;
   - `.env.*` files not excluded from the Docker image;
   - missing tests for error cases.

   One Low finding was also chosen: `docker compose up` failed without a
   `.env` file.
2. **Fix:** one commit per fix, with these changes:
   - length limits (100 characters for company and position, 2048 for the
     URL);
   - `.dockerignore` excludes `.env.*`;
   - 7 new error-case tests;
   - `.env` made optional for Docker Compose.

   The tests went from 12 to 22. The fix for `.env` was checked on a fresh
   `git clone` with no `.env`.
3. **Re-review:** the agent checked the 4 fix commits and found no new High
   or Medium problem.

After the deployment work, a new full review was saved in
[`docs/code-review.md`](docs/code-review.md): no High findings, 4 Medium
(all missing tests) and 7 Low. They are not fixed yet.

### Why Render and not Vercel

JobTrack stores its data in **SQLite, which is a file on disk**, and runs as
a normal, long-running Express server. Vercel runs back-end code as
**serverless functions**: there is no long-running server, and the
filesystem is read-only except for a temporary folder that does not survive
between function runs. A SQLite file there would be lost or not even
writable. Render runs the existing Docker image as a normal web service, so
the app runs unchanged. (Render's free plan still has a limitation, see
[section 5](#5-status-and-next-steps).)

### What went well

- **Precise prompts:** clear prompts (routes, status codes, test lists,
  acceptance criteria) gave code that passed its tests on the first run.
- **Planning first:** "plan first, wait for approval" let me change the
  scope before any code was written.
- **Visual and real checks:** Claude checked the design with screenshots
  and the setup with real runs (Docker, a fresh clone, a temporary
  database), instead of assuming. This found real problems, such as a cut-off
  menu on small phones.
- **Separate reviewer:** a read-only reviewer plus a fix step gives a clear
  record of what was found and what was fixed.

### What was hard

A summary of the 11 entries in the *Difficulties* section of
[`prompts.md`](prompts.md#difficulties-and-lessons-learned):

- **Setup:**
  - Installing Claude Code on Windows failed with `EBUSY`; it worked from a
    normal, non-admin PowerShell after cleaning the staging folder.
  - The `claude` command was not in the PATH.
  - Claude Code needs a paid plan (I had to subscribe to Claude Pro).
- **Working with the AI:**
  - Auto mode created files without asking, so I had to review everything
    myself.
  - Claude added fields to a user story on its own.
  - A new agent and skill were not available until a new session was
    started.
- **Order of work:** I built the project skeleton before Docker, because
  the Dockerfile needs a `package.json`.
- **Workflow aligned afterwards:** the first steps (prompts #1 to #10) were
  done **directly on `develop`**, without feature branches and with
  non-conventional commit messages. The workflow was written into
  `CLAUDE.md` only at prompt #11. The old commits were not rewritten, to
  keep the pushed history intact.
- **Technical:**
  - The first Docker build failed: `better-sqlite3` compiles natively and
    the slim image had no build tools. A two-stage Dockerfile fixed it.
  - Git warned about LF/CRLF line endings on Windows.
  - The free Render filesystem is ephemeral (see below).

## 5. Status and next steps

### What works

- The 4 MVP user stories and the dashboard (edit, search, stats, views),
  through a validated REST API (`/api/applications`).
- 28 automated tests, run locally and by GitHub Actions on every push and
  pull request.
- Docker (`docker compose up`) and a DevContainer configuration.
- Deployment configuration for Render (`render.yaml`), with optional demo
  data.

### What does not work (yet)

- **Data on the free Render plan is not persistent.** The free web service
  has an ephemeral filesystem, so the SQLite database is lost on every
  restart or redeploy (and free services restart after inactivity). The
  deployed app can only be a demo, refilled with 4 fake applications at each
  start.
- **No authentication:** anyone with the URL can see and change all the
  data.
- **Not deployed yet:** no release has been merged into `main`, and the
  Render service has not been created, so there is no public URL yet.
- **Open review findings:** see [`docs/code-review.md`](docs/code-review.md)
  (missing tests, and smaller Docker and server improvements).
- **DevContainer not opened in VS Code yet:** its configuration exists, but
  it was never opened in VS Code during the project.

### Next step

Make the data persistent: move from the SQLite file to a **hosted database**
(for example PostgreSQL), or use a **paid Render plan with a persistent
disk** for the SQLite file. Then add authentication, so that each user only
sees their own applications.
