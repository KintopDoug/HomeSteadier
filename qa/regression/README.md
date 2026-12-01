# Regression suite

Step-by-step regression instructions for HomeSteadier, kept as Markdown and run as Playwright tests.

- **`cases/<area>/<ID>.md`**: the instructions. These are the source of truth, and they're what you edit.
- **`specs/<area>/<ID>.spec.ts`**: a Playwright spec compiled from each case and committed. Its header records
  the SHA-256 of the case it was compiled from.
- **`regression.mjs`**: checks the suite and selects cases. It has no dependencies and never calls Claude.

If you edit a case, its spec becomes **stale**. A stale suite refuses to run, locally and in CI, until the spec
is recompiled and re-stamped. This means the tests that run always match the written instructions.

Nothing runs this suite automatically. Start it by hand (see **Running** below).

## Writing a case

```markdown
---
id: FARM-001                 # <PREFIX>-NNN, same as the file name; get one with: next-id FARM
title: A farm admin can rename their farm
area: farms                  # same as the folder under cases/
tags: [smoke, farms]         # free-form; used to select runs (smoke, negative, mobile, slow, ...)
priority: P1                 # P0 (critical) – P3, same scale as issue labels
---

## Preconditions
- A signed-in user who is the Admin of exactly one farm.

## Steps
1. Open the user menu (the avatar in the header) and choose **Edit Farm**.
   - Expect: the "Edit Farm" form opens with the farm's current name filled in.
2. Change Farm Name to a new name and press **Save Changes**.
   - Expect: a message says "Farm details saved."
```

Rules:

- **Write steps the way a person would say them.** Use the visible labels, wrapped in **bold**, and say where
  things are ("the avatar in the header"). Don't use CSS selectors or test ids.
- **Every `Expect:` line is an assertion** and must be something you could see fail: an exact message, a
  heading, a URL, or a value read back through the API. "The page loads" is not an expectation.
- **Preconditions are set up through the API**, using `qa/fixtures.ts`: fresh users, fresh farms. Every run
  starts from an empty database, so a case must never depend on another case or on existing data.
- **Keep each case focused on one behaviour.** Several short cases are easier to maintain than one long
  journey, and a failure tells you more.
- Optional sections: `## Notes` (context for whoever maintains the case) and `## Not covered` (what this case
  deliberately leaves out). Both are free text.

## Adding or changing a case

The easiest way is to use Claude Code: run `/regression-case` with a description, an issue or PR number, or
the ID of a case you've edited. The skill writes or updates the Markdown, compiles the spec, stamps it, and runs
the check.

To do it by hand:

1. Write or edit `cases/<area>/<ID>.md`.
2. Write or update `specs/<area>/<ID>.spec.ts` to match. Spec rules:
   - One `test("<ID>: <title>", ...)`.
   - One `test.step("<n>. <step text>", ...)` per numbered step.
   - An `expect` for every `Expect:` line, followed by `shot(page, ...)`.
   - Imports only from `@playwright/test` and `../../../fixtures`.
3. Run `node qa/regression/regression.mjs stamp <ID>` to record the new hash.
4. Run `node qa/regression/regression.mjs check`.

To delete a case, delete both files. `check` reports any spec left without a case.

## Running

**Locally**, against a stack that is already running (Aspire, or `qa/stack.sh start-api` + `start-web`):

```bash
bash qa/regression.sh                 # everything
bash qa/regression.sh smoke           # by tag
bash qa/regression.sh farms,-slow     # an area, minus a tag
bash qa/regression.sh AUTH-003 --headed
```

If your stack isn't on `http://localhost:5173` / `http://localhost:5128`, set `QA_WEB_URL` / `QA_API_URL`.
To use your installed Chrome instead of Playwright's browser, set `QA_CHROME_CHANNEL=chrome`.

**On GitHub**: open Actions → **Regression** → **Run workflow**, or:

```bash
gh workflow run regression.yml                               # default branch, all cases
gh workflow run regression.yml -f filter=smoke -f shards=2
gh workflow run regression.yml -f ref=my-branch -f triage=true
```

The workflow boots a throwaway Postgres, the API and the web app from `ref`, runs the selected cases (split
over `shards` parallel runners), and writes the report to the run summary. Screenshots go to the `qa-evidence`
branch under `regression/`, and videos and traces of failures are attached to the run. With `triage=true`,
Claude reads the evidence for each failure and labels it as a **regression**, **stale instructions** (with a
suggested edit to the case), **flaky**, or **environment**.

### Cases written automatically after a merge

When a PR that changes UI source (`ReactApp/src/**`, not counting generated files) merges into `main`,
[`regression-author.yml`](../../.github/workflows/regression-author.yml) runs `/regression-case` for it
(started through [`regression-author-trigger.yml`](../../.github/workflows/regression-author-trigger.yml),
since the Claude action can't run on a `push` event):

- Claude adds cases for the behaviour the PR shipped, and updates existing cases the change made stale.
- It runs those cases against the merged code, then commits them to one running **backlog PR** (branch
  `wip/main/claude/regression-backlog-…`).
- The merged PR gets a comment saying what was added, or why nothing was.
- If a case didn't pass, the backlog PR becomes a draft labelled `needs-human`.
- If a run fails (an outage, a stack or publish failure, cases that no longer apply), the PR is retried
  once, automatically, with the next UI-facing merge. After that, only a manual re-run retries it.

Nothing is ever pushed to `main`. The cases join the suite only when you merge the backlog PR, and the full
suite still runs only by hand. To redo one PR:

```bash
gh workflow run regression-author.yml -f pr_number=<n>
```

### Filters

Separate terms with commas or spaces. A case is selected if any term equals its id, area, priority or one of
its tags (case-insensitive). A term starting with `-` excludes cases instead. An empty filter, or `all`,
selects everything.

```bash
node qa/regression/regression.mjs list smoke     # preview what a filter selects
```
