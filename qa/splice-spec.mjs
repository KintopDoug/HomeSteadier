// Replaces only the named acceptance-criterion tests in a feature-QA spec (#140). The repairing agent writes the
// replacement blocks; this script decides whether they may go in. It has no dependencies, because qa.yml's `plan`
// job runs it from a copy taken from the default branch, without installing anything.
//
//   node splice-spec.mjs --spec <previous qa.spec.ts> --replacement <repaired-test.ts> --ids "AC8 AC9" --out <file>
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const REGEX_BEFORE_CHARS = "(,=:[!&|?{};+-*%<>~^";
const REGEX_BEFORE_WORDS = /(?<![\w$.])(return|typeof|case|in|of|delete|void|throw|new|await|yield|else|do)\s*$/;

/**
 * The source with the contents of comments, strings, template text and regex literals blanked, same length as the
 * input. Quotes are kept, and so is the code inside `${...}`. Everything structural is searched in this mask, so a
 * bracket or `.skip` inside a string cannot confuse it. Throws on anything unterminated.
 */
export function mask(src) {
  const out = src.split("");
  const blank = (from, to) => {
    for (let i = from; i < to; i++) if (out[i] !== "\n") out[i] = " ";
  };
  const templates = []; // brace depth inside each open `${`
  let i = 0;

  // Scans template text from `i`; stops after the closing backtick or the next `${`.
  const templateText = () => {
    const from = i;
    while (i < src.length) {
      if (src[i] === "\\") i += 2;
      else if (src[i] === "`") return void (blank(from, i), i++);
      else if (src[i] === "$" && src[i + 1] === "{") return void (blank(from, i), (i += 2), templates.push(0));
      else i++;
    }
    throw new Error("unterminated template literal");
  };

  while (i < src.length) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") {
      const end = src.indexOf("\n", i);
      const to = end < 0 ? src.length : end;
      blank(i, to);
      i = to;
    } else if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      if (end < 0) throw new Error("unterminated comment");
      blank(i, end + 2);
      i = end + 2;
    } else if (c === "/" && startsRegex(out, i)) {
      let j = i + 1;
      let inClass = false;
      for (; j < src.length && (inClass || src[j] !== "/"); j++) {
        if (src[j] === "\n") throw new Error("unterminated regular expression");
        if (src[j] === "\\") j++;
        else if (src[j] === "[") inClass = true;
        else if (src[j] === "]") inClass = false;
      }
      if (j >= src.length) throw new Error("unterminated regular expression");
      blank(i + 1, j);
      i = j + 1;
    } else if (c === "'" || c === '"') {
      let j = i + 1;
      for (; j < src.length && src[j] !== c; j++) {
        if (src[j] === "\n") throw new Error("unterminated string");
        if (src[j] === "\\") j++;
      }
      if (j >= src.length) throw new Error("unterminated string");
      blank(i + 1, j);
      i = j + 1;
    } else if (c === "`") {
      i++;
      templateText();
    } else if (templates.length && c === "{") {
      templates[templates.length - 1]++;
      i++;
    } else if (templates.length && c === "}") {
      if (templates[templates.length - 1] === 0) {
        templates.pop();
        i++;
        templateText();
      } else {
        templates[templates.length - 1]--;
        i++;
      }
    } else i++;
  }
  if (templates.length) throw new Error("unterminated template literal");
  return out.join("");
}

function startsRegex(out, i) {
  const before = out.slice(Math.max(0, i - 40), i).join("").trimEnd();
  return before === "" || REGEX_BEFORE_CHARS.includes(before.at(-1)) || REGEX_BEFORE_WORDS.test(before);
}

/** Index just past the bracket that closes the one at `open`. */
function closing(code, open) {
  const stack = [];
  for (let i = open; i < code.length; i++) {
    const c = code[i];
    if ("([{".includes(c)) stack.push(c);
    else if (")]}".includes(c)) {
      if (stack.pop() !== "([{"[")]}".indexOf(c)]) break;
      if (stack.length === 0) return i + 1;
    }
  }
  throw new Error("unbalanced brackets");
}

/** Every `test("title", ...)` call: its title, criterion ID and source range (a trailing `;` included). */
export function findTests(src) {
  const code = mask(src);
  const found = [];
  for (const m of code.matchAll(/(?<![\w$.])test\s*\(/g)) {
    const open = m.index + m[0].length - 1;
    let q = open + 1;
    while (/\s/.test(src[q] ?? "")) q++;
    const quote = src[q];
    if (!["'", '"', "`"].includes(quote)) continue;
    const titleEnd = code.indexOf(quote, q + 1);
    const title = src.slice(q + 1, titleEnd);
    let end = closing(code, open);
    if (code[end] === ";") end++;
    found.push({ title, id: /^(AC\d+)\b/.exec(title)?.[1] ?? null, start: m.index, end, code: code.slice(m.index, end) });
  }
  return found;
}

const BANNED = [
  // On any object, so test.info().fail() and testInfo.slow() count too.
  [/\.\s*(skip|fixme|only|fail|slow)\b/, ".skip / .fixme / .only / .fail / .slow"],
  [/\}\s*=\s*test\b/, "destructuring from test"],
  [/(?<![\w$.])test\s*\[/, "bracket access on test"],
];

const countExpects = (code) => [...code.matchAll(/(?<![\w$.])expect(\s*\.\s*(soft|poll))?\s*\(/g)].length;

/**
 * `original` with the tests for `ids` replaced by the blocks in `replacement`; everything else is byte-identical.
 * Throws, and so publishes nothing, if the replacement breaks any rule.
 */
export function splice(original, replacement, ids) {
  const wanted = [...new Set(ids)];
  if (wanted.length === 0) throw new Error("no criterion IDs given");
  const before = findTests(original);
  const after = findTests(replacement);

  let outside = mask(replacement);
  for (const t of [...after].reverse()) outside = outside.slice(0, t.start) + outside.slice(t.end);
  if (outside.trim() !== "") throw new Error("the replacement must contain only test() blocks (and comments)");
  const extra = after.filter((t) => !wanted.includes(t.id));
  if (extra.length) throw new Error(`the replacement has a test that was not asked for: "${extra[0].title}"`);

  const changes = wanted.map((id) => {
    const olds = before.filter((t) => t.id === id);
    if (olds.length !== 1) throw new Error(`${id}: the previous spec has ${olds.length} tests for it, expected exactly 1`);
    const news = after.filter((t) => t.id === id);
    if (news.length !== 1) throw new Error(`${id}: the replacement has ${news.length} tests naming it, expected exactly 1`);
    const [from] = olds;
    const [to] = news;
    if (to.title !== from.title) throw new Error(`${id}: the replacement must keep the title "${from.title}"`);
    for (const [pattern, name] of BANNED) if (pattern.test(to.code)) throw new Error(`${id}: the replacement uses ${name}`);
    const [had, has] = [countExpects(from.code), countExpects(to.code)];
    if (has < had) throw new Error(`${id}: the replacement has ${has} expect() calls, the previous test had ${had}`);
    return { from, text: replacement.slice(to.start, to.end) };
  });

  return changes
    .sort((a, b) => b.from.start - a.from.start)
    .reduce((src, { from, text }) => src.slice(0, from.start) + text + src.slice(from.end), original);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = Object.fromEntries(
    process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
  );
  try {
    const read = (f) => fs.readFileSync(f, "utf8");
    const ids = (args.ids ?? "").split(/[\s,]+/).filter(Boolean);
    fs.writeFileSync(args.out, splice(read(args.spec), read(args.replacement), ids));
    console.log(`replaced the test(s) for ${ids.join(", ")}`);
  } catch (error) {
    console.error(`Spec repair rejected: ${error.message}`);
    process.exit(1);
  }
}
