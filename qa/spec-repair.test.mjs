// Run with: node --test qa/spec-repair.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { gate, outcome, repairsUsed, REPAIR_MARKER } from "./spec-repair.mjs";

const eligible = {
  fixResult: "success",
  attempted: "true",
  pushed: "0",
  qaVerdict: "INCONCLUSIVE",
  qaProblems: "AC8 AC9",
  fixerDefects: "AC8",
  used: 0,
};

test("repairs only the criteria both QA and the fixer named", () => {
  assert.deepEqual(gate(eligible).action, "repair");
  assert.equal(gate(eligible).ids, "AC8");
  assert.equal(gate({ ...eligible, fixerDefects: "AC8 AC3" }).ids, "AC8");
});

test("never repairs after a push", () => {
  assert.equal(gate({ ...eligible, pushed: "1" }).action, "none");
  assert.equal(gate({ ...eligible, pushed: "2", fixResult: "failure" }).action, "none");
});

test("does nothing when the fixer's budget gate declined to start", () => {
  assert.equal(gate({ ...eligible, attempted: "false", pushed: "" }).action, "none");
});

for (const [name, change, reason] of [
  ["no spec defect was reported", { fixerDefects: "" }, /did not report a defect/],
  ["QA said FAIL", { qaVerdict: "FAIL" }, /not INCONCLUSIVE/],
  ["QA did not list the criterion", { qaProblems: "AC2" }, /did not list/],
  ["the repair budget is spent", { used: 1 }, /already been used/],
  ["the fixer crashed", { fixResult: "failure" }, /did not finish/],
  ["the push count is unknown", { pushed: "unknown" }, /did not finish/],
  ["the fixer left commits unpushed", { pushed: "unpushed" }, /did not finish/],
]) {
  test(`escalates when ${name}`, () => {
    const result = gate({ ...eligible, ...change });
    assert.equal(result.action, "escalate");
    assert.match(result.reason, reason);
  });
}

const bot = (body) => ({ user: { login: "github-actions[bot]" }, body });

test("counts repairs since the newest reset, separately from fix attempts", () => {
  assert.equal(repairsUsed([bot("<!-- claude-fix-attempt -->")]), 0);
  assert.equal(repairsUsed([bot(`${REPAIR_MARKER}\nrepairing`)]), 1);
  assert.equal(repairsUsed([bot(`${REPAIR_MARKER}\n`), bot("<!-- claude-fix-reset -->\n<!-- claude-fix-attempt -->")]), 0);
});

test("ignores markers from other authors and markers quoted inside a comment", () => {
  assert.equal(repairsUsed([{ user: { login: "someone" }, body: REPAIR_MARKER }]), 0);
  assert.equal(repairsUsed([bot(`The report mentions ${REPAIR_MARKER}`)]), 0);
});

const green = { qaVerdict: "PASS", rejected: "", reviewApproved: "true", ciGreen: "true", otherFailures: "" };

test("passes only when repaired QA, review and CI are all good", () => {
  assert.equal(outcome(green).passed, "true");
  for (const [change, reason] of [
    [{ qaVerdict: "INCONCLUSIVE" }, /INCONCLUSIVE/],
    [{ qaVerdict: "FAIL" }, /FAIL/],
    [{ qaVerdict: "" }, /not completed/],
    [{ rejected: "true", qaVerdict: "INCONCLUSIVE" }, /splice check rejected/],
    [{ otherFailures: "CI failed: react" }, /CI failed: react/],
    [{ ciGreen: "false" }, /could not be confirmed/],
    [{ reviewApproved: "false" }, /could not be confirmed/],
  ]) {
    const result = outcome({ ...green, ...change });
    assert.equal(result.passed, "false");
    assert.match(result.reason, reason);
  }
});
