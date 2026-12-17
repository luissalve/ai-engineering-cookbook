import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { cases, evaluate, sample, splitText, echoUpper } from "../docs/recipes.mjs";

test("all three fixtures and responses match the Python harness", () => {
  const python = process.platform === "win32" ? "python" : "python3";
  const code = [
    "import json, runpy",
    "d = runpy.run_path('eval-harness/eval.py')",
    "print(json.dumps([dict(prompt=c.input, terms=c.expected_contains,",
    "    response=d['system_under_test'](c.input)) for c in d['CASES']]))",
  ].join("\n");
  const actual = execFileSync(python, ["-B", "-c", code], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    encoding: "utf8",
  });
  assert.deepEqual(cases, JSON.parse(actual));
});

const answers = cases.map(item => item.response);

test("any term accepts the three canned answers, all terms rejects the refusal", () => {
  const original = evaluate(answers, "any");
  assert.equal(original.passed, 3);
  assert.deepEqual(original.rows[1].hits, [true, false, false]);
  const stricter = evaluate(answers, "all");
  assert.equal(stricter.passed, 2);
  assert.deepEqual(stricter.rows.map(row => row.pass), [true, false, true]);
});

test("a partial summary ignores letter case and exposes the missing phrase", () => {
  const partial = [...answers.slice(0, 2), "PGVECTOR"];
  assert.equal(evaluate(partial, "any").passed, 3);
  const strict = evaluate(partial, "all");
  assert.equal(strict.passed, 1);
  assert.deepEqual(strict.rows[2].hits, [true, false]);
  assert.equal(evaluate(answers, "any").passed, 3);
});

test("uses substring matches, with no score for a blank response", () => {
  assert.equal(evaluate(["PARISian", "", ""], "any").passed, 1);
  assert.equal(evaluate(["", "", ""], "any").passed, 0);
  assert.throws(() => evaluate(answers, "either"), RangeError);
  assert.throws(() => evaluate(["absent"], "any"), TypeError);
});

test("the sample has two passages at the Python defaults", () => {
  const pair = splitText(sample, 400, 80);
  assert.equal(pair.length, 600);
  assert.equal(pair.count, 2);
  assert.equal(pair.shared, 80);
  assert.deepEqual(pair.windows.map(w => [w.start, w.end]), [[0, 400], [320, 600]]);
  assert.equal(pair.windows[0].text.slice(-80), pair.windows[1].text.slice(0, 80));
});

test("offsets use Unicode code points and collapse whitespace like rag.py", () => {
  const pair = splitText("  AB\t \n🌊de  ", 4, 1);
  assert.equal(pair.length, 6);
  assert.deepEqual(pair.windows, [
    { start: 0, end: 4, text: "AB 🌊" },
    { start: 3, end: 6, text: "🌊de" },
  ]);
  assert.equal(splitText("a\u0085b\u001Cc", 5, 0).windows[0].text, "a b c");
});

test("handles empty, short and disjoint documents", () => {
  assert.equal(splitText("   ", 400, 80).count, 0);
  assert.equal(splitText("short", 400, 80).shared, 0);
  const disjoint = splitText("abcdef", 3, 0);
  assert.equal(disjoint.shared, 0);
  assert.equal(disjoint.windows[1].text, "def");
});

test("keeps the last partial chunk and bounds work to two visible windows", () => {
  const last = splitText("abcde", 5, 4, 40);
  assert.equal(last.count, 5);
  assert.equal(last.index, 3);
  assert.equal(last.shared, 1);
  assert.deepEqual(last.windows.map(w => w.text), ["de", "e"]);
  const many = splitText("x".repeat(2000), 400, 399);
  assert.equal(many.count, 2000);
  assert.equal(many.windows.length, 2);
});

test("rejects invalid sizes and overlap instead of an infinite split", () => {
  for (const [size, overlap] of [[0, 0], [3.4, 2], [4, 4], [4, 5], [4, -1], [3, NaN], [3, 1.5]]) {
    assert.throws(() => splitText("abc", size, overlap), RangeError);
  }
});

test("echo_upper accepts nonempty strings and rejects invalid input", () => {
  assert.equal(echoUpper("Miami"), "MIAMI");
  assert.equal(echoUpper("Málaga"), "MÁLAGA");
  assert.equal(echoUpper(" "), " ");
  assert.throws(() => echoUpper(""), /text must not be empty/);
  assert.throws(() => echoUpper(0), TypeError);
});
