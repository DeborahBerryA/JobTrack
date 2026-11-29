# JobTrack

JobTrack is a simple web app for tracking job applications. Users can record the
companies and positions they have applied to, follow each application's status
(e.g. applied, interview, offer, rejected), and keep their job search organized
in one place. It is the final project of a course on building digital products
with generative AI.

## Stack

- **Backend:** Node.js + Express
- **Database:** SQLite via `better-sqlite3`
- **Frontend:** plain HTML + vanilla JavaScript (no framework)

## Environment

- **Development:** in the DevContainer (`.devcontainer/devcontainer.json`).
- **Deployment:** with Docker (`Dockerfile`, `docker-compose.yml`).

## Commands (planned)

- `npm start` — start the server
- `npm run dev` — start the server with auto-reload for development
- `npm test` — run the test suite

## Working rules

- **Plan first:** before writing code for a feature, explain the plan and
  the files that will be touched, then wait for approval.
- **Tests:** always run the whole suite (`npm test`), never a single test
  file. Never change a test just to make it pass: explain the cause of a
  failure first, then fix the code (or the test, if the test is wrong).

## Conventions

- Small commits, one change per commit.
- Commit messages follow
  [Conventional Commits](https://www.conventionalcommits.org/):
  `<type>: <description>`, with type `feat`, `fix`, `docs`, `refactor`,
  `test` or `chore` (e.g. `feat: add status filter`).
- English for all code, comments, and commit messages.
- Never write secrets in code. `.env` is ignored by Git; `.env.example`
  (with no real values) is versioned.

## Git workflow

- `main` is production; `develop` is integration.
- Each feature goes in a `feature/<name>` branch created from `develop`.
  Other work uses its type as prefix (e.g. `fix/<name>`, `docs/<name>`).
- When validated, the branch is merged into `develop` with `--no-ff`.
- A release is a merge of `develop` into `main`. Never push directly to
  `main`.
- Deployment is done from `main`.

## Agents and skills

Project-specific Claude Code helpers live in `.claude/`:

- **`code-reviewer` subagent** (`.claude/agents/code-reviewer.md`): reviews
  the changes since the last commit (or the whole project when asked) for
  bugs, missing input validation, security issues (SQL injection, XSS,
  secrets) and missing tests. Read-only: it reports by priority and never
  edits files. Use it before committing.
- **`/test` skill** (`.claude/skills/test/SKILL.md`): runs `npm test`. If
  everything passes, it says so in one line; otherwise it explains each
  failure with the likely cause and the file to look at.

New agents and skills are loaded when a Claude Code session starts, so
restart the session after adding or renaming one.

## MVP user stories

1. **Add** — As a user, I can add a job application (company, position, date, status).
2. **List / filter** — As a user, I can see all my applications and filter them by status.
3. **Update status** — As a user, I can change the status of an application.
4. **Delete** — As a user, I can delete an application.
