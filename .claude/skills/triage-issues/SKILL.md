---
name: triage-issues
description: Review all open GitHub issues, assign a severity/priority label to each, map dependencies between open issues, and produce a ranked work queue. Use when asked to triage, prioritize, or decide what to work on next.
---

# Triage open issues

Goal: turn the open issue list into a ranked, dependency-aware work queue and record the result on GitHub so it survives this session. **Do not write code or open PRs here** — that is `/work-issue`.

## 1. Gather

```bash
gh issue list --state open --limit 200 --json number,title,body,labels,assignees,createdAt,comments
gh pr list --state open --json number,title,headRefName,body   # work already in flight
```

For each issue read the body and comments (`gh issue view <n> --comments`). Where an issue names code, skim the relevant files so the severity call is grounded in the repo, not the title. Skip issues that already have an open PR linked (`Closes #n`) — report them as "in flight".

## 2. Assign priority

First ensure the supporting labels exist (`gh label create` if missing): `blocked`, `needs-human`, `NEXT UP` (the lasting record of the pick in step 5), and `claude-ready` (the human-applied trigger that sends an issue to the GitHub-hosted agent — never apply it yourself).

Use exactly these priority labels (create any that are missing):

| Label | Meaning |
|---|---|
| `priority: P0` | Security hole, data loss/corruption, production down, deploy broken |
| `priority: P1` | Core flow broken (auth, signup, farms) for many users, no workaround |
| `priority: P2` | Real bug with a workaround, or a feature other work depends on |
| `priority: P3` | Polish, cleanup, nice-to-have, tech debt with no user impact |

Judge by **impact × likelihood**, then bump up one level if the issue blocks other open issues. Existing `bug` outranks `enhancement` at equal impact. This is a public repo deployed to Azure: anything touching auth, tokens, secrets, CORS or the DB is at least P2.

Also assign a size estimate in your report only (S/M/L) — do not label it.

## 3. Map dependencies

An issue B *depends on* A when B cannot be finished or verified until A lands (shared migration, shared model/endpoint, B edits code A is about to rewrite). Sources, in order of trust:

1. GitHub's native relationship, if present: `gh api repos/{owner}/{repo}/issues/<n>/dependencies/blocked_by`
2. "Blocked by #n" / "Depends on #n" text in the body or comments.
3. Your own reading of the code. Mark these as **inferred** and say why.

Record real dependencies on GitHub: use the native API (`gh api -X POST repos/{owner}/{repo}/issues/<n>/dependencies/blocked_by -f issue_id=<A's numeric id>`) when available, otherwise add one comment `Blocked by #A (reason)`. Add the `blocked` label to blocked issues. Never record an *inferred* dependency without saying it is inferred.

Check for cycles; if you find one, flag it for the user instead of picking a side.

## 4. Apply and report

- Apply the priority labels (replace any existing `priority:` label on that issue).
- Add `needs-human` to any issue whose fix involves: DB migrations, auth/token/secret handling, Azure infra or `.github/workflows`, or where the issue is ambiguous enough that you would be guessing at the requirement. Add a comment saying which.
- Print a table ordered by **ready first, then priority**: `# | title | priority | size | blocked by | needs-human | notes`.
- Finish with **"Next up"**, which must match the `NEXT UP` label set in step 5 and give the same reason (or say no issue qualifies and why).

## 5. Pick the next issue and label it `NEXT UP`

Choose one issue best suited to be worked next, and keep the `NEXT UP` label on exactly that issue.

**Rule out** any issue that:
- is blocked by an open issue (native "blocked by", "Blocked by #n" text, or a dependency you inferred in step 3),
- is labelled `needs-human` or `blocked`,
- already has an open PR (`Closes #n`).

**Rank** what is left by priority (`P0` first, `P3` last). Break ties within the same priority, in this order:
1. **Unblocks the most.** The issue that unblocks the most other open issues.
2. **Codebase state.** An issue whose code is settled and ready to build on. Avoid one that edits code an open PR or a higher-ranked issue is about to rewrite (conflicts, wasted work).
3. **Clear and verifiable.** An issue whose requirement is well defined and checkable.
4. **Size.** The smaller one (S < M < L).
If still tied, take the lowest issue number.

**Apply:**
- `gh issue edit <pick> --add-label "NEXT UP"`, and remove it from every other open issue (`gh issue list --label "NEXT UP" --state open`; `gh issue edit <n> --remove-label "NEXT UP"`), including one a person applied by hand.
- If no issue qualifies, remove the label everywhere and say why in the report.
- Comment once on the pick with the reason (priority, what it unblocks, why it beats the runner-up). If the pick is unchanged since the last triage (it already had the label), do not comment again.
- Never apply `claude-ready`.

Ask before changing anything beyond labels and the comments described above (never close, reassign, or edit issue bodies).
