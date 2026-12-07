// The two decisions of the QA spec repair (#140), as plain functions so they can be tested. claude.yml runs this
// from the default branch; it prints `key=value` lines for $GITHUB_OUTPUT.
//
//   node spec-repair.mjs gate <comments.json>   after the fixer: repair, escalate to a human, or do nothing
//   node spec-repair.mjs outcome                after the repaired QA: passed, or escalate to a human
import fs from "node:fs";
import { pathToFileURL } from "node:url";

export const REPAIR_MARKER = "<!-- claude-qa-repair -->";
const RESET_MARKER = "<!-- claude-fix-reset -->";
export const MAX_REPAIRS = 1;

/**
 * Repairs used since the owner's newest budget reset. `comments` are oldest first, as the API returns them. Only
 * github-actions[bot] counts, and a repair marker must open the comment, so quoted text cannot spend the budget.
 */
export function repairsUsed(comments) {
  let used = 0;
  for (const c of comments) {
    if (c.user?.login !== "github-actions[bot]") continue;
    if (c.body?.includes(RESET_MARKER)) used = 0;
    if (c.body?.startsWith(REPAIR_MARKER)) used++;
  }
  return used;
}

const ids = (text) => [...new Set(String(text ?? "").match(/\bAC\d+\b/g) ?? [])];

/**
 * What to do after an automatic fix attempt. A push takes the normal path (review and QA run again). Otherwise a
 * repair needs both agents: QA said INCONCLUSIVE and listed the criterion as a test problem, and the fixer named
 * it as a spec defect.
 */
export function gate({ fixResult, attempted, pushed, qaVerdict, qaProblems, fixerDefects, used }) {
  const none = (reason) => ({ action: "none", ids: "", reason });
  const escalate = (reason) => ({ action: "escalate", ids: "", reason });
  // The fixer's own gate declined to start (its budget is spent); it has already escalated.
  if (attempted === "false") return none("no fix attempt was started");
  if (Number(pushed) > 0) return none("the fixer pushed, so review and QA run again");
  if (fixResult !== "success" || pushed !== "0") {
    return escalate("the fix attempt did not finish cleanly and pushed nothing that can be confirmed");
  }
  const named = ids(fixerDefects);
  if (named.length === 0) return escalate("the fixer pushed nothing and did not report a defect in the QA spec");
  if (qaVerdict !== "INCONCLUSIVE") {
    return escalate(`the fixer reported a spec defect, but QA's verdict was ${qaVerdict || "missing"}, not INCONCLUSIVE`);
  }
  const listed = ids(qaProblems);
  const agreed = named.filter((id) => listed.includes(id));
  if (agreed.length === 0) {
    return escalate(`the fixer blamed the spec for ${named.join(", ")}, but the QA report did not list it as a test problem`);
  }
  if (used >= MAX_REPAIRS) return escalate("the one spec repair for this round has already been used");
  return { action: "repair", ids: agreed.join(" "), reason: `QA and the fixer agree the test is wrong for ${agreed.join(", ")}` };
}

/** After the repaired spec has run: a pass needs everything green, and anything else goes to a person. */
export function outcome({ qaVerdict, rejected, reviewApproved, ciGreen, otherFailures }) {
  const reasons = [];
  if (rejected === "true") reasons.push("the splice check rejected the repair");
  else if (qaVerdict !== "PASS") reasons.push(`QA with the repaired spec was ${qaVerdict || "not completed"}`);
  if (otherFailures) reasons.push(otherFailures);
  const passed = reasons.length === 0 && reviewApproved === "true" && ciGreen === "true";
  if (!passed && reasons.length === 0) reasons.push("the review approval or a green CI run could not be confirmed");
  return { passed: String(passed), reason: reasons.join("; ") };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  const [command, file] = process.argv.slice(2);
  let result;
  if (command === "gate") {
    result = gate({
      fixResult: env.FIX_RESULT,
      attempted: env.ATTEMPTED,
      pushed: env.PUSHED,
      qaVerdict: env.QA_VERDICT,
      qaProblems: env.QA_PROBLEMS,
      fixerDefects: env.FIXER_DEFECTS,
      used: repairsUsed(JSON.parse(fs.readFileSync(file, "utf8"))),
    });
  } else if (command === "outcome") {
    result = outcome({
      qaVerdict: env.QA_VERDICT,
      rejected: env.REJECTED,
      reviewApproved: env.REVIEW_APPROVED,
      ciGreen: env.CI_GREEN,
      otherFailures: env.OTHER_FAILURES,
    });
  } else {
    console.error("usage: spec-repair.mjs gate <comments.json> | outcome");
    process.exit(2);
  }
  for (const [key, value] of Object.entries(result)) console.log(`${key}=${String(value).replace(/\r?\n/g, " ")}`);
}
