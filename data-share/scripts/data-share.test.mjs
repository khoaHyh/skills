import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseCliArgs } from "./data-share.mjs";
import {
  AUTO_DURATION_CAP,
  FPS,
  SIZES,
  SpecValidationError,
  buildRenderPlan,
  computeMinDuration,
  computeSceneInBase,
  countSlideWords,
  validateSpec,
} from "./spec.mjs";
import { generateHyperFramesProject } from "./render.mjs";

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

describe("content-aware slide timing, word counting, overrides, and frame allocation", () => {
  const sampleSlides = [
    { type: "big-number", label: "Deploys", before: 49, after: 836 },
    {
      type: "delta",
      title: "Cycle timings",
      rows: [
        { label: "Lead time", before: "6.8 days", after: "5.1 h", before_value: 163.2, after_value: 5.1, better: "lower" },
        { label: "Check time", before: "12 min", after: "4 min", before_value: 12, after_value: 4, better: "lower" },
      ],
    },
    {
      type: "list",
      kicker: "GUARDRAILS",
      stat: { before: 174, after: 85, unit: " lines", label: "Median diff per merged pull request", better: "lower" },
      items: [
        { label: "verify:changed", detail: "Runs unit and integration suites affected by branch diff" },
        { label: "ship:canary", detail: "Automated five percent rollout with error-budget rollback" },
        { label: "check:schema", detail: "Blocks incompatible database migrations before merge" },
        { label: "pr:split", detail: "Splits large refactors into stacked reviewable commits" },
      ],
    },
  ];

  it("matches exact GSAP build clocks across slide layouts and keeps intro/summary untimed", () => {
    assert.equal(computeSceneInBase("big-number", "plain", { before: 49, after: 836 }), 1.42);
    assert.equal(computeSceneInBase("big-number", "bars", { before: null, after: 836 }), 1.42);
    assert.equal(computeSceneInBase("big-number", "bars", { before: 49, after: 836 }), 1.55);
    assert.equal(computeSceneInBase("big-number", "pair", { before: 49, after: 836 }), 1.58);
    assert.equal(computeSceneInBase("delta", "ranked", sampleSlides[1]), 1.08);
    assert.equal(computeSceneInBase("delta", "columns", sampleSlides[1]), 1.14);
    assert.equal(computeSceneInBase("list", "grid", sampleSlides[2]), 1.17);
    assert.equal(computeSceneInBase("list", "rows", sampleSlides[2]), 1.01);
    assert.equal(computeSceneInBase("list", "rows", { ranked: true, items: ["A", "B"] }), 0.78);
    assert.equal(computeSceneInBase("list", "rows", { ranked: true, items: ["A", "B", "C"] }), 0.88);

    const brandedSpec = validateSpec({
      name: "timing-check",
      brand: "Acme",
      kicker: "REPEATED CHROME KICKER",
      url: "acme.dev/status",
      date: "Dec 2, 2026",
      source: "Internal telemetry",
      summary: true,
      slides: sampleSlides,
    });
    const plan = buildRenderPlan(brandedSpec, { size: "1:1" });
    const intro = plan.scenes[0];
    const summary = plan.scenes.at(-1);
    const slides = plan.scenes.slice(1, -1);

    for (const nonSlide of [intro, summary]) {
      for (const field of ["buildDuration", "settledHold", "exitDuration", "words", "targetHold"]) {
        assert.equal(field in nonSlide, false, `unexpected ${field} on ${nonSlide.type}`);
      }
    }
    assert.equal(plan._timeline.scenes[0].timing, undefined);
    assert.equal(plan._timeline.scenes.at(-1).timing, undefined);

    assert.equal(slides[0].buildDuration, 1.55);
    assert.ok(slides[2].duration > slides[0].duration * 2);
    assert.ok(slides[2].settledHold > slides[0].settledHold * 3);
    for (const sc of slides) {
      assert.ok(sc.settledHold >= sc.targetHold);
      const sum = Number((sc.buildDuration + sc.settledHold + sc.exitDuration).toFixed(3));
      assert.ok(Math.abs(sum - sc.duration) <= 0.002);
    }

    // Repeated chrome must not inflate slide prose word counts or target holds.
    const barePlan = buildRenderPlan(
      validateSpec({ name: "bare", summary: false, slides: sampleSlides }),
    );
    const chromeCardsPlan = buildRenderPlan(
      validateSpec({
        name: "chrome-cards",
        brand: "Acme Platform",
        kicker: "REPEATED CHROME KICKER",
        url: "acme.dev/status",
        date: "Dec 2, 2026",
        source: "Internal telemetry",
        summary: false,
        slides: sampleSlides,
      }),
    );
    chromeCardsPlan.scenes.slice(1).forEach((sc, idx) => {
      assert.equal(sc.words, barePlan.scenes[idx].words);
      assert.equal(sc.targetHold, barePlan.scenes[idx].targetHold);
    });

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-timing-tpl-"));
    try {
      generateHyperFramesProject(
        tmpDir,
        brandedSpec,
        SIZES["1:1"],
        plan.style,
        plan.palette,
        plan._timeline,
        plan._layouts,
      );
      for (const sc of plan._timeline.scenes) {
        const html = fs.readFileSync(path.join(tmpDir, "compositions", `${sc.id}.html`), "utf8");
        if (sc.type === "title-card" || sc.type === "summary") {
          assert.doesNotMatch(html, /var timing =/);
        } else {
          const match = html.match(/var timing = (\{[^;\n]+\});/);
          assert.ok(match, `expected embedded timing JSON in ${sc.id}.html`);
          assert.deepEqual(JSON.parse(match[1]), sc.timing);
        }
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("counts delta values and layout-visible big-number custom labels while keeping validation layout-independent", () => {
    const rawDelta = {
      type: "delta",
      title: "Timings",
      rows: [{ label: "Cold", before: 14.2, after: 4.8, unit: " s", better: "lower" }],
    };
    const validatedDelta = validateSpec({ name: "delta-words", slides: [rawDelta] }).slides[0];
    assert.equal(countSlideWords(rawDelta), 6);
    assert.equal(countSlideWords(validatedDelta), 6);

    const verboseDelta = {
      ...validatedDelta,
      rows: [{ ...validatedDelta.rows[0], before: "Manual weekly release", after: "Automated CI run" }],
    };
    assert.ok(countSlideWords(verboseDelta) > countSlideWords(validatedDelta));

    const bnSlide = {
      type: "big-number",
      label: "Deploys",
      subtitle: "Weekly production deploys across core services",
      before: 49,
      after: 836,
      before_label: "previous quarter",
      after_label: "current rolling quarter",
    };
    const bnSpec = validateSpec({ name: "bn-words", summary: false, slides: [bnSlide] });
    assert.equal(buildRenderPlan(bnSpec, { layout: "plain" }).scenes[0].words, 3);
    assert.equal(buildRenderPlan(bnSpec, { layout: "bars" }).scenes[0].words, 11);
    assert.equal(buildRenderPlan(bnSpec, { layout: "pair" }).scenes[0].words, 11);

    const minDur = computeMinDuration(bnSpec.slides, false, false);
    const fixedSpec = validateSpec({
      name: "bn-min",
      summary: false,
      duration: minDur,
      slides: [bnSlide],
    });
    for (const layout of ["plain", "bars", "pair"]) {
      assert.equal(buildRenderPlan(fixedSpec, { layout }).duration, minDur);
    }
  });

  it("enforces content-adjusted explicit duration minimums, hold: overrides, and capped auto-mode frame minima", () => {
    const minNoSummary = computeMinDuration(sampleSlides, false, false);
    assert.ok(minNoSummary > 12);

    assert.throws(
      () => validateSpec({ name: "too-short", summary: false, duration: 9, slides: sampleSlides }),
      (err) => err instanceof SpecValidationError && /\bduration:/.test(err.message) && err.message.includes(String(minNoSummary)),
    );

    const exactMinPlan = buildRenderPlan(
      validateSpec({ name: "exact-min", summary: false, duration: minNoSummary, slides: sampleSlides }),
    );
    assert.equal(exactMinPlan.duration, minNoSummary);
    for (const sc of exactMinPlan.scenes) {
      assert.ok(sc.settledHold >= sc.targetHold);
    }

    // Per-slide hold: overrides shorten or lengthen auto plans and reject invalid values
    const pairSlides = [sampleSlides[0], sampleSlides[2]];
    const basePlan = buildRenderPlan(validateSpec({ name: "hold-base", summary: false, slides: pairSlides }));
    const shortPlan = buildRenderPlan(
      validateSpec({ name: "hold-short", summary: false, slides: [sampleSlides[0], { ...sampleSlides[2], hold: 2 }] }),
    );
    assert.ok(shortPlan.duration < basePlan.duration - 5);
    assert.equal(shortPlan.scenes[1].targetHold, 2);
    assert.ok(shortPlan.scenes[1].settledHold >= 2 && shortPlan.scenes[1].settledHold <= 2.1);

    const longPlan = buildRenderPlan(
      validateSpec({ name: "hold-long", summary: false, slides: [{ ...sampleSlides[0], hold: 5.5 }, sampleSlides[2]] }),
    );
    assert.ok(longPlan.duration > basePlan.duration + 3);
    assert.equal(longPlan.scenes[0].targetHold, 5.5);
    assert.ok(longPlan.scenes[0].settledHold >= 5.5);

    for (const badHold of [0, -1, 0.2, 35, "3", true, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(
        () => validateSpec({ name: "bad-hold", slides: [{ type: "big-number", label: "Deploys", after: 10, hold: badHold }] }),
        (err) => err instanceof SpecValidationError && /slides\[0\]\.hold:/.test(err.message),
      );
    }

    // Capped auto mode with feasible candidate minima triggering over-allocation trims only scenes above their minima
    const cappedSpec = validateSpec({
      name: "capped-min-frames",
      summary: false,
      slides: [
        ...Array.from({ length: 7 }, (_, i) => ({
          type: "list",
          title: `Item ${i + 1}`,
          items: ["A"],
          hold: 6.887,
        })),
        { type: "big-number", label: "A", after: 10 },
        { type: "big-number", label: "B", after: 20 },
        { type: "big-number", label: "C", after: 30 },
      ],
    });
    const cappedPlan = buildRenderPlan(cappedSpec);
    assert.equal(cappedPlan.duration, AUTO_DURATION_CAP);
    for (let i = 0; i < 7; i += 1) {
      const sc = cappedPlan.scenes[i];
      assert.ok(Math.round(sc.duration * FPS) >= 230, `slide ${i} trimmed below min frames: ${sc.duration}s`);
      assert.ok(sc.settledHold >= sc.targetHold);
    }
    for (let i = 7; i < 10; i += 1) {
      const sc = cappedPlan.scenes[i];
      assert.ok(Math.round(sc.duration * FPS) >= 62, `slide ${i} trimmed below min frames: ${sc.duration}s`);
      assert.ok(sc.settledHold >= sc.targetHold);
    }
  });
});
