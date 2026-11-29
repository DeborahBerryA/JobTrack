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
