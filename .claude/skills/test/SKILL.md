---
name: test
description: Run the JobTrack test suite (npm test) and explain the result. If all tests pass, report it in one line; if tests fail, summarize each failure in plain language with the likely cause and the file to look at. Use when the user types /test or asks to run the tests.
allowed-tools: Bash(npm test), PowerShell(npm test)
---

# Run the JobTrack tests

1. Run `npm test` from the project root. It runs `node --test`, which finds
   the test files in `test/`. The tests use a temporary database, never
   `data/jobtrack.db`.

2. Read the summary lines at the end of the output (`# tests`, `# pass`,
   `# fail`).

3. **If every test passes**, answer with one line only, for example:
   `All 12 tests pass.`

4. **If some tests fail**, for each `not ok` test give:
   - **Test:** its name, as written in the output.
   - **What happened:** the failure in plain language (for example
     "expected status 201 but got 400"), using the `expected` / `actual`
     values and the error message from the output.
   - **Likely cause:** the most probable reason, based on the route or
     function the test calls.
   - **Where to look:** the file and line to check first. Use the test file
     location from the output (`test/...:line`) and the source file the
     test exercises (routes and validation are in `src/applications.js`,
     the Express app in `src/app.js`, the database in `src/db.js`).

   End with one line: `X of Y tests failed.`

5. If `npm test` itself cannot run (missing dependencies, syntax error,
   Node version), say so in plain language and suggest the fix, such as
   running `npm install`.

Do not edit any file. This skill only runs the tests and explains the result.
