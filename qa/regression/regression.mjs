// Regression suite bookkeeping. No dependencies, no network, no LLM.
//
// The suite's source of truth is the Markdown under qa/regression/cases/<area>/<ID>.md. Each case has a
// Playwright spec compiled from it at qa/regression/specs/<area>/<ID>.spec.ts, committed, whose header records
// the SHA-256 of the case it was compiled from. Editing a case makes its spec "stale" until it is recompiled
// (the /regression-case skill) and re-stamped, and a stale suite refuses to run, so what runs is always what
// the instructions say.
//
//   node qa/regression/regression.mjs check              validate every case + spec; exit 1 on any problem
//   node qa/regression/regression.mjs list [filter]      markdown table of the selected cases
//   node qa/regression/regression.mjs select [filter]    spec paths (relative to qa/), one per line
//   node qa/regression/regression.mjs stamp <ID>         write the case's current hash into its spec header
//   node qa/regression/regression.mjs next-id <PREFIX>   next free id, e.g. next-id FARM -> FARM-004
//
// Filter: comma- or space-separated terms; a case is selected if any term equals its id, area, priority or one
// of its tags (case-insensitive). A term starting with "-" excludes instead ("smoke,-slow"). Empty or "all"
// selects everything.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const QA_DIR = path.dirname(HERE);
export const CASES_DIR = path.join(HERE, "cases");
export const SPECS_DIR = path.join(HERE, "specs");
const FIXTURES = path.join(QA_DIR, "fixtures");

const ID_RE = /^[A-Z][A-Z0-9]*-\d{3}$/;
const PRIORITIES = ["P0", "P1", "P2", "P3"];
const HASH_RE = /^\/\/ case-sha256: ([0-9a-f]{64})\s*$/m;
const posix = (p) => p.split(path.sep).join("/");

/** SHA-256 of a case file, with line endings normalised so a Windows checkout hashes like Linux CI. */
export const hashCase = (text) =>
  crypto.createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex");

/** Minimal frontmatter reader: `key: value` and `key: [a, b]` lines between `---` fences. */
function parseFrontmatter(text) {
  const match = text.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return null;
  const data = {};
  for (const line of match[1].split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const kv = line.match(/^([a-zA-Z_]+):\s*(.*)$/);
    if (!kv) return { __error: `cannot parse frontmatter line: ${line}` };
    const [, key, raw] = kv;
    const value = raw.trim();
    data[key] = value.startsWith("[")
      ? value.replace(/^\[|\]$/g, "").split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).filter(Boolean)
      : value.replace(/^["']|["']$/g, "");
  }
  return data;
}

const walk = (dir, ext) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);
        return e.isDirectory() ? walk(full, ext) : e.name.endsWith(ext) ? [full] : [];
      })
    : [];

/** Every case, parsed, plus the problems found while reading it. */
export function loadCases() {
  const problems = [];
  const cases = [];
  const seen = new Map();

  for (const file of walk(CASES_DIR, ".md").sort()) {
    const rel = posix(path.relative(QA_DIR, file));
    const area = posix(path.relative(CASES_DIR, path.dirname(file)));
    const fileId = path.basename(file, ".md");
    const text = fs.readFileSync(file, "utf8");
    const fm = parseFrontmatter(text);
    const say = (msg) => problems.push(`${rel}: ${msg}`);

    if (!fm) { say("missing frontmatter (--- id/title/area/tags/priority ---)"); continue; }
    if (fm.__error) { say(fm.__error); continue; }
    if (area.includes("/") || area === ".") say("cases live exactly one folder deep: cases/<area>/<ID>.md");
    if (!ID_RE.test(fm.id ?? "")) say(`id "${fm.id ?? ""}" must look like AREA-001`);
    if (fm.id !== fileId) say(`id "${fm.id}" must match the file name "${fileId}"`);
    if (!fm.title) say("title is required");
    if (fm.area !== area) say(`area "${fm.area ?? ""}" must match its folder "${area}"`);
    if (!Array.isArray(fm.tags)) say("tags must be a list, e.g. tags: [smoke, farms]");
    if (!PRIORITIES.includes(fm.priority)) say(`priority must be one of ${PRIORITIES.join(", ")}`);
    if (!/^## Steps\s*$/m.test(text)) say('needs a "## Steps" section');
    if (seen.has(fm.id)) say(`duplicate id ${fm.id} (also ${seen.get(fm.id)})`);
    seen.set(fm.id, rel);

    cases.push({
      id: fm.id,
      title: fm.title ?? "",
      area,
      tags: Array.isArray(fm.tags) ? fm.tags : [],
      priority: fm.priority,
      caseFile: file,
      specFile: path.join(SPECS_DIR, area, `${fileId}.spec.ts`),
      hash: hashCase(text),
    });
  }
  return { cases, problems };
}

/** Static checks a spec must pass before it may run. Mirrors the guard qa.yml applies to per-PR specs. */
function checkSpecSource(spec, c, rel, problems) {
  const say = (msg) => problems.push(`${rel}: ${msg}`);
  const header = spec.match(HASH_RE);
  if (!header) say("missing `// case-sha256: <hash>` header (run: node qa/regression/regression.mjs stamp " + c.id + ")");
  else if (header[1] !== c.hash)
    say(`STALE: ${posix(path.relative(QA_DIR, c.caseFile))} changed since this spec was compiled. ` +
        `Recompile it from the case (/regression-case ${c.id}), then: node qa/regression/regression.mjs stamp ${c.id}`);

  const lines = spec.split(/\r?\n/);
  lines.forEach((line, i) => {
    if (/process\.|child_process|require\(|node:|\beval\b|new Function|globalThis|XMLHttpRequest|import\(/.test(line))
      say(`line ${i + 1}: specs may only drive the browser and API (${line.trim()})`);
    // Any module specifier: `... from "x"` wherever it sits (including the last line of a multi-line import)
    // and side-effect imports (`import "x";`), which have no `from`.
    const imp = line.match(/\bfrom\s*["']([^"']+)["']/) ?? line.match(/^\s*import\s*["']([^"']+)["']/);
    if (imp) {
      const target = imp[1];
      const ok = target === "@playwright/test" ||
        (target.startsWith(".") && path.resolve(path.dirname(c.specFile), target) === FIXTURES);
      if (!ok) say(`line ${i + 1}: imports may only be "@playwright/test" or the qa/fixtures module (got "${target}")`);
    }
  });
  if (!new RegExp(`test\\(\\s*["'\`]${c.id}: `).test(spec))
    say(`needs a test titled "${c.id}: <title>" so results map back to the case`);
}

/** Every problem in the suite: bad cases, missing/stale/unsafe specs, specs with no case. */
export function check() {
  const { cases, problems } = loadCases();
  const expected = new Set();
  for (const c of cases) {
    expected.add(path.resolve(c.specFile));
    const rel = posix(path.relative(QA_DIR, c.specFile));
    if (!fs.existsSync(c.specFile)) { problems.push(`${rel}: missing; compile it from the case (/regression-case ${c.id})`); continue; }
    checkSpecSource(fs.readFileSync(c.specFile, "utf8"), c, rel, problems);
  }
  for (const spec of walk(SPECS_DIR, ".spec.ts"))
    if (!expected.has(path.resolve(spec)))
      problems.push(`${posix(path.relative(QA_DIR, spec))}: has no case under qa/regression/cases/ (delete it, or write the case)`);
  return { cases, problems };
}

/** Cases matching a filter (see the header comment). */
export function select(cases, filter = "") {
  const terms = filter.split(/[,\s]+/).map((t) => t.trim().toLowerCase()).filter((t) => t && t !== "all");
  const include = terms.filter((t) => !t.startsWith("-"));
  const exclude = terms.filter((t) => t.startsWith("-")).map((t) => t.slice(1));
  const keys = (c) => [c.id, c.area, c.priority, ...c.tags].map((k) => String(k).toLowerCase());
  return cases.filter((c) => {
    const k = keys(c);
    if (exclude.some((t) => k.includes(t))) return false;
    return include.length === 0 || include.some((t) => k.includes(t));
  });
}

export function table(cases) {
  const esc = (s) => String(s).replace(/\|/g, "\\|");
  return [
    `${cases.length} regression case${cases.length === 1 ? "" : "s"} selected.`,
    "",
    "| ID | Case | Area | Priority | Tags |",
    "|---|---|---|---|---|",
    ...cases.map((c) => `| ${c.id} | ${esc(c.title)} | ${c.area} | ${c.priority} | ${c.tags.join(", ")} |`),
  ].join("\n");
}

function stamp(id) {
  const { cases } = loadCases();
  const c = cases.find((x) => x.id === id);
  if (!c) throw new Error(`no case with id ${id}`);
  if (!fs.existsSync(c.specFile)) throw new Error(`${posix(path.relative(QA_DIR, c.specFile))} does not exist yet`);
  const spec = fs.readFileSync(c.specFile, "utf8");
  const line = `// case-sha256: ${c.hash}`;
  const next = HASH_RE.test(spec) ? spec.replace(HASH_RE, line) : `${line}\n${spec}`;
  fs.writeFileSync(c.specFile, next);
  return `${c.id}: stamped ${c.hash.slice(0, 12)}…`;
}

function nextId(prefix) {
  const p = String(prefix ?? "").toUpperCase();
  if (!/^[A-Z][A-Z0-9]*$/.test(p)) throw new Error("usage: next-id <PREFIX>, e.g. next-id FARM");
  const { cases } = loadCases();
  const used = cases.filter((c) => c.id.startsWith(`${p}-`)).map((c) => Number(c.id.slice(p.length + 1)));
  return `${p}-${String(Math.max(0, ...used) + 1).padStart(3, "0")}`;
}

// CLI
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [cmd, ...rest] = process.argv.slice(2);
  const arg = rest.join(",");
  try {
    switch (cmd) {
      case "check": {
        const { cases, problems } = check();
        if (problems.length) {
          console.error(`Regression suite has ${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join("\n")}`);
          process.exit(1);
        }
        console.log(`Regression suite OK: ${cases.length} case(s), every spec current.`);
        break;
      }
      case "list": console.log(table(select(loadCases().cases, arg))); break;
      case "select":
        for (const c of select(loadCases().cases, arg)) console.log(posix(path.relative(QA_DIR, c.specFile)));
        break;
      case "stamp": console.log(stamp(rest[0])); break;
      case "next-id": console.log(nextId(rest[0])); break;
      default:
        console.error(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(7, 19).join("\n").replace(/^\/\/ ?/gm, ""));
        process.exit(2);
    }
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
