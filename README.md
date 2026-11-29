# JobTrack

> Version 0.1.0 (MVP) · Final project of the course *Building digital products with generative AI*

## 1. What it is

When you look for a job, your applications end up scattered across job sites, emails and notes, and it becomes hard to remember where you applied and what stage each one is at. **JobTrack** is a small web app for job seekers who send many applications and want to follow them in one place.

**Minimum moment of value:** you add an application (company, position, status) and it immediately appears in your dashboard, with its status badge and the counters updated.

![JobTrack dashboard](docs/screenshot.png)

## 2. Features

| User story | In the app |
|---|---|
| **Add** an application | "+ New application": company and position (required), job offer URL, applied date, status. |
| **List / filter** applications | Table, newest first, filter by status, "Interviews" view in the sidebar. |
| **Update the status** | The edit button opens the form pre-filled; the status can be changed there. |
| **Delete** an application | The delete button asks for confirmation first. |

![The "New application" form](docs/new-application-modal.png)

Also in the app: editing every field, search by company or position, 4 stat cards (Total, Applied, Interviews, Offers), a responsive layout, escaped user text, and a validated API (required fields, allowed statuses, http/https URLs, real dates, length limits).

**Backlog (not built yet):** notes per application, follow-up reminders, authentication, CSV export, richer statistics.

## 3. How to run it

**Requirements:** [Git](https://git-scm.com/) and [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Docker Compose 2.24 or newer). Optional: VS Code with the Dev Containers extension. Without Docker you need Node.js 22.9+ and C/C++ build tools, because `better-sqlite3` compiles natively, so Docker is the recommended way.

```bash
git clone https://github.com/DeborahBerryA/JobTrack.git
cd JobTrack
docker compose up --build
```

Open <http://localhost:3000> (health check: `/health`). Stop with `Ctrl+C`; `docker compose down -v` also deletes the data.

**Configuration:** copying `.env.example` to `.env` is optional, every variable has a default. `.env` is ignored by Git.

- `PORT` (default `3000`): port of the web server.
- `DB_PATH` (default `./data/jobtrack.db`): SQLite file.
- `SEED_DEMO_DATA` (default `false`): if `true` and the database is empty, 4 fake demo applications are inserted.

**Tests:** `npm test` (28 tests with `node --test`, on a temporary database). The same tests run on GitHub Actions for every push and pull request.

**DevContainer:** open the folder in VS Code and run *Dev Containers: Reopen in Container*.

**Live demo:** <https://jobtrack-m3p7.onrender.com> (deployed on [Render](https://render.com), free plan, from `main` with [`render.yaml`](render.yaml)). The free service sleeps after inactivity, so the first load can take about a minute. It is a shared public demo: see the limitations in section 5.

![The public demo on Render](docs/deployed-app.png)
*The public demo on Render*

![The JobTrack container running in Docker Desktop](docs/docker-running.png)

## 4. How it was built with AI

JobTrack was built step by step with **Claude Code**. Every important prompt
is logged in [`prompts.md`](prompts.md), with its result and what worked or
was difficult.

**Workflow.** `main` is production, `develop` is integration. Each change goes on its own branch (`feature/`, `fix/`, `docs/`) created from `develop` and merged with `--no-ff`. Commits follow [Conventional Commits](https://www.conventionalcommits.org/). A release merges `develop` into `main`.

**[`CLAUDE.md`](CLAUDE.md)** is the rulebook Claude reads at the start of each session: stack, commands, conventions, Git workflow, deployment and working rules. Two rules shaped the work: *explain the plan and wait for approval before coding*, and *run the whole test suite and never change a test just to make it pass*.

**Agent and skill** (in `.claude/`): the read-only **`code-reviewer`** agent reports bugs, missing validation, injection risks, secrets and missing tests by priority; the **`/test`** skill runs `npm test` and explains each failure in plain language.

**How the method evolved.** The first prompts (#1 to #10) were precise, but the work went directly on `develop`, without branches, plans or Conventional Commits. The workflow was written into `CLAUDE.md` at prompt #11; old commits were not rewritten.

### A real prompt: preparing the deployment (prompt #12)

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

**Result:** Claude answered with a plan first, and my approval added one request (a `render.yaml` blueprint). It made six commits on `feature/deployment`, ran the whole suite, started the real server twice on a temporary database and ran the Docker image with Render's settings. The new CI passed on both pushes:

![GitHub Actions: both CI runs passing](docs/ci-passing.png)

### The review-then-fix loop

1. **Review:** the `code-reviewer` agent found no High issue and 3 Medium ones (no server-side length limits, `.env.*` not excluded from the Docker image, missing error-case tests).
2. **Fix:** one commit per fix; tests went from 12 to 22.
3. **Re-review:** the agent found no new High or Medium problem.

A later full review is saved in [`docs/code-review.md`](docs/code-review.md): no High findings, 4 Medium (missing tests) and 7 Low, still open.

### Why Render and not Vercel

JobTrack stores its data in **SQLite, a file on disk**, and runs as a normal Express server. Vercel runs back-end code as serverless functions, with a read-only filesystem except a temporary folder, so a SQLite file would be lost or not writable. Render runs the existing Docker image as a normal web service.

### What went well

- **Precise prompts** (routes, status codes, acceptance criteria) gave code that passed its tests on the first run.
- **"Plan first, wait for approval"** let me change the scope before any code was written.
- **Real checks** (Docker, a fresh clone, a temporary database) found real problems instead of assuming.

### What was hard

- **Setup:** installing Claude Code on Windows failed with `EBUSY` (fixed from a normal, non-admin PowerShell), the `claude` command was not in the PATH, and Claude Code needs a paid plan (I subscribed to Claude Pro).
- **Working with the AI:** auto mode created files without asking, Claude added fields to a user story on its own, and a new agent was not available until a new session.
- **Docker:** the first build failed because `better-sqlite3` compiles natively and the slim image had no build tools; a two-stage Dockerfile fixed it.
- **Hosting:** the free Render filesystem is ephemeral (see section 5).
- **Order of work:** I built the skeleton before Docker, because the Dockerfile needs a `package.json`.

## 5. Status and next steps

**What works:** the 4 MVP user stories and the dashboard through a validated REST API, automated tests locally and on GitHub Actions, Docker and a DevContainer configuration, and the app deployed on Render (free plan) from `main` with the `render.yaml` blueprint, with demo data.

**Known limitations of v0.1.0** (a shared public demo, no accounts):

- On the free Render plan the SQLite data is lost on every restart or redeploy, so the deployed app is a demo refilled with 4 fake applications.
- No authentication: anyone with the URL can see and change all the data.
- Open review findings in [`docs/code-review.md`](docs/code-review.md).
- The DevContainer configuration exists but was never opened in VS Code during the project.

**Roadmap:**

| Version | Content |
|---|---|
| **v0.1.0** (current) | MVP: 4 user stories, dashboard, tests, CI, Docker, public demo on Render |
| v0.2.0 | Persistent data (hosted PostgreSQL or a paid Render disk), review findings fixed |
| v0.3.0 | User accounts and authentication, so each user only sees their own applications |
| v1.0.0 | Notes per application, follow-up reminders, CSV export, statistics |