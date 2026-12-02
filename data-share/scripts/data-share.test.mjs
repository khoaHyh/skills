import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseCliArgs } from "./data-share.mjs";
import { SpecValidationError } from "./spec.mjs";

describe("parseCliArgs", () => {
  it("parses check and render flags in both space-separated and equals forms", () => {
    const parsed = parseCliArgs([
      "render",
      "examples/release-stats.yaml",
      "--size",
      "all",
      "--style=light",
      "--layout",
      "columns",
      "--shuffle",
      "demo-7",
      "--format",
      "mp4,gif,png,embed",
      "--out",
      "out/cards",
      "--keep",
      "--no-summary",
      "--gif-width=540",
      "--gif-fps",
      "12",
      "--quality",
      "draft",
    ]);

    assert.equal(parsed.command, "render");
    assert.equal(parsed.specPath, "examples/release-stats.yaml");
    assert.equal(parsed.size, "all");
    assert.equal(parsed.style, "light");
    assert.equal(parsed.layout, "columns");
    assert.equal(parsed.shuffle, true);
    assert.equal(parsed.shuffleSeed, "demo-7");
    assert.equal(parsed.format, "mp4,gif,png,embed");
    assert.equal(parsed.out, "out/cards");
    assert.equal(parsed.keep, true);
    assert.equal(parsed.noSummary, true);
    assert.equal(parsed.gifWidth, 540);
    assert.equal(parsed.gifFps, 12);
    assert.equal(parsed.quality, "draft");
  });

  it("handles --shuffle without a seed before or after positional args", () => {
    const after = parseCliArgs(["render", "spec.yaml", "--shuffle"]);
    assert.equal(after.shuffle, true);
    assert.equal(after.shuffleSeed, null);
    assert.equal(after.noSummary, false);
    assert.equal(after.specPath, "spec.yaml");

    const beforeSpec = parseCliArgs(["render", "--shuffle", "spec.yaml"]);
    assert.equal(beforeSpec.shuffle, true);
    assert.equal(beforeSpec.shuffleSeed, null);
    assert.equal(beforeSpec.specPath, "spec.yaml");

    const withEquals = parseCliArgs(["check", "spec.json", "--shuffle=42"]);
    assert.equal(withEquals.shuffle, true);
    assert.equal(withEquals.shuffleSeed, "42");

    const help = parseCliArgs(["--help"]);
    assert.equal(help.help, true);
  });

  it("rejects unknown flags, missing flag values, invalid gif integers, and bad quality", () => {
    assert.throws(() => parseCliArgs(["render", "spec.yaml", "--bogus"]), SpecValidationError);
    assert.throws(() => parseCliArgs(["render", "spec.yaml", "--size"]), SpecValidationError);
    assert.throws(
      () => parseCliArgs(["render", "spec.yaml", "--gif-width", "0"]),
      (err) => err instanceof SpecValidationError && /--gif-width/.test(err.message),
    );
    assert.throws(
      () => parseCliArgs(["render", "spec.yaml", "--gif-fps", "abc"]),
      (err) => err instanceof SpecValidationError && /--gif-fps/.test(err.message),
    );
    assert.throws(
      () => parseCliArgs(["render", "spec.yaml", "--quality", "ultra"]),
      (err) => err instanceof SpecValidationError && /--quality/.test(err.message),
    );
    assert.throws(
      () => parseCliArgs(["render", "spec.yaml", "extra.yaml"]),
      (err) => err instanceof SpecValidationError && /Unexpected extra argument/.test(err.message),
    );
  });
});
