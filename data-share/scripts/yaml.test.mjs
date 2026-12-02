import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseYaml, YamlSyntaxError } from "./yaml.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXAMPLES_DIR = path.resolve(__dirname, "..", "examples");

describe("parseYaml", () => {
  it("parses nested maps, block sequences, scalars, comments, and colons in values", () => {
    const doc = `
---
# Release metadata
name: kestrel-2-4
brand: KESTREL
size: 16:9
url: https://kestrel.dev/releases/2.4
accent: "#E85CF0" # hex color must be quoted
duration: 10.5
negative: -42
enabled: true
disabled: false
nothing: null
tilde_null: ~
slides:
  - type: big-number
    label: "Build time: p50"
    before: 840
    after: 210
    unit: 'ms'
  - type: list
    items:
      - "Item with 'quotes' and # hash"
      - 'Single ''escaped'' quote'
      - bare item with 1:1 ratio
...
`;
    const parsed = parseYaml(doc);
    assert.equal(parsed.name, "kestrel-2-4");
    assert.equal(parsed.brand, "KESTREL");
    assert.equal(parsed.size, "16:9");
    assert.equal(parsed.url, "https://kestrel.dev/releases/2.4");
    assert.equal(parsed.accent, "#E85CF0");
    assert.equal(parsed.duration, 10.5);
    assert.equal(parsed.negative, -42);
    assert.equal(parsed.enabled, true);
    assert.equal(parsed.disabled, false);
    assert.equal(parsed.nothing, null);
    assert.equal(parsed.tilde_null, null);
    assert.equal(parsed.slides.length, 2);
    assert.equal(parsed.slides[0].label, "Build time: p50");
    assert.equal(parsed.slides[0].after, 210);
    assert.deepEqual(parsed.slides[1].items, [
      "Item with 'quotes' and # hash",
      "Single 'escaped' quote",
      "bare item with 1:1 ratio",
    ]);
  });

  it("supports indentless sequences and inline flow collections", () => {
    const doc = `
name: flow-demo
tags: [alpha, "beta, two", 3]
meta: { owner: "oss", count: 4, ok: true }
slides:
- type: list
  items:
  - { label: "One", detail: "10x" }
  - { label: "Two", detail: "2x" }
`;
    const parsed = parseYaml(doc);
    assert.deepEqual(parsed.tags, ["alpha", "beta, two", 3]);
    assert.deepEqual(parsed.meta, { owner: "oss", count: 4, ok: true });
    assert.equal(parsed.slides.length, 1);
    assert.deepEqual(parsed.slides[0].items, [
      { label: "One", detail: "10x" },
      { label: "Two", detail: "2x" },
    ]);
  });

  it("parses all bundled example specs without error", () => {
    for (const file of ["card-set.yaml", "release-stats.yaml", "ship-log.yaml", "team-velocity.yaml"]) {
      const raw = fs.readFileSync(path.join(EXAMPLES_DIR, file), "utf8");
      const parsed = parseYaml(raw);
      assert.equal(typeof parsed.name, "string");
      assert.ok(Array.isArray(parsed.slides) && parsed.slides.length >= 2);
    }
  });

  it("strips comments in plain scalars containing apostrophes or mid-value quotes", () => {
    const doc = `
title: What's new # note
note: don't say "hi" # trailing
lang: C# # hash inside token stays
items:
  - What's new # list comment
  - label: What's next # nested map comment
tags: [What's new, "keep # hash", 'don''t # strip'] # flow seq comment
meta: { title: What's new, color: "#E85CF0" } # flow map comment
`;
    const parsed = parseYaml(doc);
    assert.equal(parsed.title, "What's new");
    assert.equal(parsed.note, 'don\'t say "hi"');
    assert.equal(parsed.lang, "C#");
    assert.deepEqual(parsed.items, ["What's new", { label: "What's next" }]);
    assert.deepEqual(parsed.tags, ["What's new", "keep # hash", "don't # strip"]);
    assert.deepEqual(parsed.meta, { title: "What's new", color: "#E85CF0" });
  });

  it("reports line-numbered syntax errors for tabs, bad indentation, and unterminated quotes", () => {
    assert.throws(
      () => parseYaml("name: ok\n\tslides:\n  - type: list\n"),
      (err) => err instanceof YamlSyntaxError && err.lineNo === 2 && /tabs/i.test(err.message),
    );

    assert.throws(
      () => parseYaml('name: "unterminated\n'),
      (err) => err instanceof YamlSyntaxError && err.lineNo === 1 && /unterminated/i.test(err.message),
    );

    assert.throws(
      () => parseYaml("name: ok\n  bad: indent\n"),
      (err) => err instanceof YamlSyntaxError && err.lineNo === 2 && /indentation/i.test(err.message),
    );

    assert.throws(
      () => parseYaml("tags: [1, 2\n"),
      (err) => err instanceof YamlSyntaxError && err.lineNo === 1,
    );
  });
});
