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

## Commands (planned)

- `npm start` — start the server
- `npm run dev` — start the server with auto-reload for development
- `npm test` — run the test suite

## Conventions

- Small commits, one feature per commit.
- English for all code, comments, and commit messages.
- Never commit `.env` (or any secrets).

## Git workflow

- Work on the `develop` branch.
- Never push directly to `main`; changes reach `main` through pull requests.

## MVP user stories

1. **Add** — As a user, I can add a job application (company, position, date, status).
2. **List / filter** — As a user, I can see all my applications and filter them by status.
3. **Update status** — As a user, I can change the status of an application.
4. **Delete** — As a user, I can delete an application.
