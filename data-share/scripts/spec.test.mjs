import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  AUTO_DURATION_CAP,
  CURATED_ACCENTS,
  FPS,
  SIZES,
  SpecValidationError,
  buildRenderPlan,
  computeMinDuration,
  computeSingleTrackBar,
  computeSlideSettledTime,
  contrastRatio,
  countDecimals,
  formatNumeric,
  isAfterBetter,
  parseSpecText,
  resolveBigNumberCount,
  resolvePalette,
  resolveShuffle,
  validateSpec,
} from "./spec.mjs";
import { generateHyperFramesProject, renderEmbedHtml } from "./render.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXAMPLES_DIR = path.resolve(__dirname, "..", "examples");

function loadExample(filename) {
  const full = path.join(EXAMPLES_DIR, filename);
  return validateSpec(parseSpecText(fs.readFileSync(full, "utf8"), full), {
    baseDir: path.dirname(full),
  });
}

describe("spec validation", () => {
  it("validates all bundled example YAML specs and JSON specs", () => {
    const release = loadExample("release-stats.yaml");
    assert.equal(release.name, "kestrel-2-4-stats");
    assert.equal(release.brand?.name, "Kestrel");
    assert.equal(release.brand?.logo, null);
    assert.equal(release.style, "dark");
    assert.equal(release.slides.length, 3);

    const shipLog = loadExample("ship-log.yaml");
    assert.equal(shipLog.name, "bramble-q4-wins");
    assert.equal(shipLog.brand, null);
    assert.equal(shipLog.style, "light");
    assert.equal(shipLog.slides.length, 2);

    const velocity = loadExample("team-velocity.yaml");
    assert.equal(velocity.name, "meridian-team-velocity");
    assert.equal(velocity.brand, null);
    assert.equal(velocity.slides.length, 4);
    assert.equal(velocity.slides[0].before, 49);
    assert.equal(velocity.slides[0].after, 836);
    assert.equal(velocity.slides[1].rows[0].before, "6.8 days");
    assert.equal(velocity.slides[1].rows[0].after, "5.1 h");
    assert.equal(velocity.slides[1].rows[1].before, "~10 min");
    assert.equal(velocity.slides[1].rows[1].after, "~5 min");
    assert.equal(velocity.slides[2].unit, " lines");
    assert.equal(velocity.slides[2].better, "lower");
    assert.equal(velocity.slides[3].items[0].label, "verify:changed");

    const jsonSpec = validateSpec(
      parseSpecText(
        JSON.stringify({
          name: "My Release 1.0",
          slides: [{ type: "big-number", label: "Throughput", after: 4200, unit: " req/s" }],
        }),
        "spec.json",
      ),
    );
    assert.equal(jsonSpec.name, "my-release-1-0");
    assert.equal(jsonSpec.brand, null);
    assert.equal(jsonSpec.style, "dark");
    assert.equal(jsonSpec.size, "1:1");
  });

  it("names the offending fields on top-level validation errors", () => {
    assert.throws(
      () =>
        validateSpec({
          name: "",
          style: "neon",
          accent: "magenta",
          size: "9:16",
          layout: "spiral",
          duration: 1,
          slides: [],
        }),
      (err) => {
        assert.ok(err instanceof SpecValidationError);
        const msg = err.message;
        assert.match(msg, /\bname:/);
        assert.match(msg, /\bstyle:/);
        assert.match(msg, /\baccent:/);
        assert.match(msg, /\bsize:/);
        assert.match(msg, /\blayout:/);
        assert.match(msg, /\bduration:/);
        assert.match(msg, /\bslides:/);
        return true;
      },
    );
  });

  it("names exact nested slide fields on slide validation errors", () => {
    assert.throws(
      () =>
        validateSpec({
          name: "bad-slides",
          slides: [
            { type: "big-number", label: "", after: "oops", layout: "columns" },
            {
              type: "delta",
              rows: [{ label: "Latency", before: "400 ms", after: "100 ms", better: "faster" }],
            },
            { type: "list", items: [] },
            { type: "chart" },
          ],
        }),
      (err) => {
        assert.ok(err instanceof SpecValidationError);
        const msg = err.message;
        assert.match(msg, /slides\[0\]\.label:/);
        assert.match(msg, /slides\[0\]\.after:/);
        assert.match(msg, /slides\[0\]\.layout:/);
        assert.match(msg, /slides\[1\]\.rows\[0\]\.before_value:/);
        assert.match(msg, /slides\[1\]\.rows\[0\]\.after_value:/);
        assert.match(msg, /slides\[1\]\.rows\[0\]\.better:/);
        assert.match(msg, /slides\[2\]\.items:/);
        assert.match(msg, /slides\[3\]\.type:/);
        return true;
      },
    );
  });
});

describe("palette, shuffle, layouts, and output naming", () => {
  it("guarantees WCAG AA contrast across curated and custom accents on dark and light", () => {
    const accents = [...CURATED_ACCENTS, "#2563EB", "#FFE600", "#111111"];
    for (const style of ["dark", "light"]) {
      for (const hex of accents) {
        const p = resolvePalette(style, hex);
        assert.ok(contrastRatio(p.fg, p.bg) >= 10, `fg contrast failed for ${style} ${hex}`);
        assert.ok(contrastRatio(p.muted, p.bg) >= 4.5, `muted contrast failed for ${style} ${hex}`);
        assert.ok(
          contrastRatio(p.accentText, p.bg) >= 4.5,
          `accentText contrast failed for ${style} ${hex}`,
        );
        assert.ok(
          contrastRatio(p.accentInk, p.accent) >= 4.5,
          `accentInk contrast failed for ${style} ${hex}`,
        );
        assert.ok(
          contrastRatio(p.accentInkMuted, p.accent) >= 4.5,
          `accentInkMuted contrast failed for ${style} ${hex}`,
        );
      }
    }
  });

  it("picks accent and layout deterministically for --shuffle [seed]", () => {
    const spec = loadExample("release-stats.yaml");
    const a = resolveShuffle("seed-42", spec, "dark");
    const b = resolveShuffle("seed-42", spec, "dark");
    assert.deepEqual(a, b);
    assert.ok(CURATED_ACCENTS.includes(a.accent));

    const plan1 = buildRenderPlan(spec, { shuffle: true, shuffleSeed: "seed-42" });
    const plan2 = buildRenderPlan(spec, { shuffle: true, shuffleSeed: "seed-42" });
    assert.equal(plan1.palette.accent, plan2.palette.accent);
    assert.deepEqual(plan1.layouts, plan2.layouts);
    assert.equal(plan1.shuffle.seed, "seed-42");
  });

  it("names outputs <name>-<1x1|16x9|4x5>-<dark|light>.<ext> across sizes and formats", () => {
    const spec = loadExample("release-stats.yaml");
    const plan = buildRenderPlan(spec, {
      size: "all",
      style: "light",
      format: "mp4,gif,png,embed",
      out: "/tmp/ds-out",
    });

    assert.equal(plan.outputs.length, 12);
    const names = plan.outputs.map((o) => path.basename(o.path));
    assert.deepEqual(names, [
      "kestrel-2-4-stats-1x1-light.mp4",
      "kestrel-2-4-stats-1x1-light.gif",
      "kestrel-2-4-stats-1x1-light.png",
      "kestrel-2-4-stats-1x1-light.html",
      "kestrel-2-4-stats-16x9-light.mp4",
      "kestrel-2-4-stats-16x9-light.gif",
      "kestrel-2-4-stats-16x9-light.png",
      "kestrel-2-4-stats-16x9-light.html",
      "kestrel-2-4-stats-4x5-light.mp4",
      "kestrel-2-4-stats-4x5-light.gif",
      "kestrel-2-4-stats-4x5-light.png",
      "kestrel-2-4-stats-4x5-light.html",
    ]);

    // Intro (~0.85s) + 3 slides + summary
    assert.equal(plan.scenes[0].type, "title-card");
    assert.ok(plan.scenes[0].duration >= 0.7 && plan.scenes[0].duration <= 1.0);
    assert.equal(plan.scenes.at(-1).type, "summary");
  });

  it("generates complete HyperFrames project files and offline embed HTML with no leftover placeholders", () => {
    const specs = [
      loadExample("release-stats.yaml"),
      loadExample("ship-log.yaml"),
      loadExample("team-velocity.yaml"),
    ];
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-unit-"));
    try {
      for (const spec of specs) {
        for (const layout of ["default", "alt"]) {
          for (const style of ["dark", "light"]) {
            const plan = buildRenderPlan(spec, { size: "all", style, layout });
            for (const sizeObj of Object.values(SIZES)) {
              const dir = path.join(tmpRoot, `${spec.name}-${layout}-${style}-${sizeObj.slug}`);
              generateHyperFramesProject(
                dir,
                spec,
                sizeObj,
                style,
                plan.palette,
                plan._timeline,
                plan._layouts,
              );
              const indexHtml = fs.readFileSync(path.join(dir, "index.html"), "utf8");
              assert.doesNotMatch(indexHtml, /\{\{[A-Z0-9_]+\}\}/);
              assert.match(indexHtml, /JetBrains Mono/);

              const embedHtml = renderEmbedHtml(spec, sizeObj, style, plan.palette, plan._layouts);
              assert.doesNotMatch(embedHtml, /\{\{[A-Z0-9_]+\}\}/);
              assert.doesNotMatch(embedHtml, /<script/i);
              assert.doesNotMatch(embedHtml, /https?:\/\//i);
            }
          }
        }
      }
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("bounds auto duration at <= AUTO_DURATION_CAP (60 s) while keeping duration: as an override", () => {
    const velocity = loadExample("team-velocity.yaml");
    const autoPlan = buildRenderPlan(velocity);
    assert.ok(
      autoPlan.duration <= AUTO_DURATION_CAP,
      `expected 4-slide auto duration <= ${AUTO_DURATION_CAP}s, got ${autoPlan.duration}s`,
    );
    const slideScenes = autoPlan.scenes.filter((sc) => sc.type !== "title-card" && sc.type !== "summary");
    for (const sc of slideScenes) {
      assert.ok(sc.duration >= 1.95, `expected ${sc.id} duration >= 1.95s for >=1.2s settled hold, got ${sc.duration}s`);
      assert.ok(
        sc.settledHold >= sc.targetHold,
        `expected ${sc.id} settledHold ${sc.settledHold}s >= targetHold ${sc.targetHold}s`,
      );
    }
    const summaryScene = autoPlan.scenes.at(-1);
    assert.ok(summaryScene.duration >= 1.85, `expected summary duration >= 1.85s, got ${summaryScene.duration}s`);

    // 6-slide auto-timed spec also stays <= AUTO_DURATION_CAP
    const sixSlides = validateSpec({
      name: "six-slides-demo",
      slides: [
        { type: "big-number", label: "Metric A", before: 10, after: 40 },
        { type: "big-number", label: "Metric B", before: 200, after: 90, better: "lower" },
        { type: "delta", title: "D1", rows: [{ label: "R1", before: 10, after: 5, better: "lower" }] },
        { type: "delta", title: "D2", rows: [{ label: "R2", before: 50, after: 95, better: "higher" }] },
        { type: "list", title: "L1", items: ["One", "Two", "Three"] },
        { type: "list", title: "L2", items: ["Four", "Five", "Six"] },
      ],
    });
    const sixPlan = buildRenderPlan(sixSlides);
    assert.ok(
      sixPlan.duration <= AUTO_DURATION_CAP,
      `expected 6-slide duration <= ${AUTO_DURATION_CAP}s, got ${sixPlan.duration}s`,
    );
    for (const sc of sixPlan.scenes.filter((s) => s.type !== "title-card" && s.type !== "summary")) {
      assert.ok(sc.duration >= 1.95, `expected slide >= 1.95s, got ${sc.duration}s`);
      assert.ok(sc.settledHold >= 1.2, `expected settledHold >= 1.2s, got ${sc.settledHold}s`);
    }

    // Explicit duration: override is honored exactly
    const overridden = validateSpec({
      ...velocity,
      name: "meridian-override",
      duration: 25,
    });
    const overridePlan = buildRenderPlan(overridden);
    assert.equal(overridePlan.duration, 25);
  });

  it("counts down on better: lower big-number slides, formats thousands separators, and handles word units", () => {
    const down = resolveBigNumberCount({
      before: 174,
      after: 85,
      unit: " lines",
      prefix: "",
      better: "lower",
    });
    assert.equal(down.direction, "down");
    assert.equal(down.startValue, 174);
    assert.equal(down.endValue, 85);
    assert.equal(down.startFormatted, "174");
    assert.equal(down.endFormatted, "85");
    assert.equal(down.afterDisplay, "85 lines");
    assert.equal(down.isWordUnit, true);

    const up = resolveBigNumberCount({
      before: 49,
      after: 836,
      unit: "",
      prefix: "",
      better: "higher",
    });
    assert.equal(up.direction, "up");
    assert.equal(up.startValue, 49);
    assert.equal(up.endValue, 836);
    assert.equal(up.endFormatted, "836");
    assert.equal(up.isWordUnit, false);

    const thousands = resolveBigNumberCount({
      before: null,
      after: 1719,
      unit: "T",
      prefix: "",
      better: "higher",
    });
    assert.equal(thousands.direction, "up");
    assert.equal(thousands.startValue, 0);
    assert.equal(thousands.endFormatted, "1,719");
    assert.equal(thousands.afterDisplay, "1,719T");
    assert.equal(thousands.isWordUnit, false);

    const velocity = loadExample("team-velocity.yaml");
    const plan = buildRenderPlan(velocity, { size: "1:1" });
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-bn-"));
    try {
      generateHyperFramesProject(
        tmpDir,
        velocity,
        SIZES["1:1"],
        plan.style,
        plan.palette,
        plan._timeline,
        plan._layouts,
      );
      const slide3Html = fs.readFileSync(
        path.join(tmpDir, "compositions", "slide-3-big-number.html"),
        "utf8",
      );
      assert.match(slide3Html, /"direction":"down"/);
      assert.match(slide3Html, /"startValue":174/);
      assert.match(slide3Html, /"afterValue":85/);
      assert.match(slide3Html, /<span class="ds-bn-affix is-word-unit">lines<\/span>/);
      assert.match(slide3Html, /\.ds-bn-affix\.is-word-unit\s*\{[^}]*margin-left:\s*0\.22em;/);
      assert.match(slide3Html, />174</);

      const wordUnitSpec = validateSpec({
        name: "word-unit-hero",
        slides: [{ type: "big-number", label: "Median PR size", before: 174, after: 85, unit: " lines", better: "lower" }],
      });
      const wordUnitPlan = buildRenderPlan(wordUnitSpec, { size: "1:1" });
      const wordUnitDir = path.join(tmpDir, "word-unit");
      generateHyperFramesProject(
        wordUnitDir,
        wordUnitSpec,
        SIZES["1:1"],
        wordUnitPlan.style,
        wordUnitPlan.palette,
        wordUnitPlan._timeline,
        wordUnitPlan._layouts,
      );
      const summaryHtml = fs.readFileSync(path.join(wordUnitDir, "compositions", "summary.html"), "utf8");
      assert.match(summaryHtml, /<span class="ds-sm-unit is-word-unit">lines<\/span>/);
      assert.match(summaryHtml, /\.ds-sm-unit\.is-word-unit\s*\{[^}]*margin-left:\s*0\.22em;/);

      const embedHtml = renderEmbedHtml(
        wordUnitSpec,
        SIZES["1:1"],
        wordUnitPlan.style,
        wordUnitPlan.palette,
        wordUnitPlan._layouts,
      );
      assert.match(embedHtml, /<span class="ds-embed-unit is-word-unit">lines<\/span>/);
      assert.match(embedHtml, /\.ds-embed-unit\.is-word-unit\s*\{[^}]*margin-left:\s*0\.22em;/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("deduplicates redundant summary section headings and preserves layout craft invariants", () => {
    const shipLog = loadExample("ship-log.yaml");
    const plan = buildRenderPlan(shipLog, { size: "4:5", style: "dark" });
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-craft-"));
    try {
      generateHyperFramesProject(
        tmpDir,
        shipLog,
        SIZES["4:5"],
        plan.style,
        plan.palette,
        plan._timeline,
        plan._layouts,
      );
      const summaryHtml = fs.readFileSync(path.join(tmpDir, "compositions", "summary.html"), "utf8");
      // List slide title duplicates card title ("Five upgrades in Bramble 3.0"), so fall back to slide kicker.
      assert.doesNotMatch(summaryHtml, /ds-sm-sec-label">Five upgrades in Bramble 3\.0</);
      assert.match(summaryHtml, /ds-sm-sec-label">TOP SHIPPED FEATURES · 60 DAYS</);
      // Craft invariants: fit-to-box, nowrap kickers, balanced wrap, header/footer gaps, immediate build.
      assert.match(summaryHtml, /function fitToBox/);
      assert.match(summaryHtml, /white-space:\s*nowrap/);
      assert.match(summaryHtml, /text-wrap:\s*balance/);
      assert.match(summaryHtml, /margin-bottom:\s*44px/);
      assert.match(summaryHtml, /margin-top:\s*36px/);
      assert.match(summaryHtml, /opacity:\s*0\.85/);

      const embedHtml = renderEmbedHtml(shipLog, SIZES["4:5"], plan.style, plan.palette, plan._layouts);
      assert.doesNotMatch(embedHtml, /ds-embed-sec-label">Five upgrades in Bramble 3\.0</);
      assert.match(embedHtml, /ds-embed-sec-label">TOP SHIPPED FEATURES · 60 DAYS</);
      assert.match(embedHtml, /text-wrap:\s*balance/);
      assert.match(embedHtml, /white-space:\s*nowrap/);

      // When list title equals card title AND has no distinct kicker, omit section label.
      const omitSpec = validateSpec({
        name: "omit-dup",
        kicker: "SAME KICKER",
        title: "Same heading",
        slides: [
          { type: "delta", title: "Numbers", rows: [{ label: "Latency", before: 100, after: 40, better: "lower" }] },
          { type: "list", kicker: "SAME KICKER", title: "Same heading", items: ["Alpha", "Beta"] },
        ],
      });
      const omitPlan = buildRenderPlan(omitSpec);
      const omitEmbed = renderEmbedHtml(omitSpec, SIZES["1:1"], omitPlan.style, omitPlan.palette, omitPlan._layouts);
      assert.doesNotMatch(omitEmbed, /ds-embed-sec-label">Same heading</);
      assert.doesNotMatch(omitEmbed, /ds-embed-sec-label">SAME KICKER</);

      // At 16:9, delta slide spans kicker full width above the two-column split.
      const release = loadExample("release-stats.yaml");
      const widePlan = buildRenderPlan(release, { size: "16:9", style: "light" });
      const wideDir = path.join(tmpDir, "wide");
      generateHyperFramesProject(
        wideDir,
        release,
        SIZES["16:9"],
        widePlan.style,
        widePlan.palette,
        widePlan._timeline,
        widePlan._layouts,
      );
      const deltaWideHtml = fs.readFileSync(path.join(wideDir, "compositions", "slide-2-delta.html"), "utf8");
      assert.match(deltaWideHtml, /ds-dl-kicker is-full/);
      assert.match(deltaWideHtml, /white-space:\s*nowrap/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe("card sets, plain hero, list stat header, unranked lists, and single-track bars", () => {
  it("names per-slide PNGs <name>-<size>-<style>-<NN>.png and omits summary scene when summary: false", () => {
    const cardSet = loadExample("card-set.yaml");
    assert.equal(cardSet.summary, false);
    assert.equal(cardSet.slides.length, 3);
    assert.equal(cardSet.slides[1].rows[0].before, "6.8 days");
    assert.equal(cardSet.slides[1].rows[0].after, "5.1h");
    assert.equal(cardSet.slides[1].rows[0].before_value, 163.2);
    assert.equal(cardSet.slides[1].rows[0].after_value, 5.1);
    assert.equal(cardSet.slides[2].stat.before, 174);
    assert.equal(cardSet.slides[2].stat.after, 85);
    assert.equal(cardSet.slides[2].stat.unit, " lines");

    const plan = buildRenderPlan(cardSet, {
      size: "1:1",
      style: "dark",
      format: "mp4,png,embed",
      out: "/tmp/ds-cards",
    });

    assert.equal(plan.summary, false);
    assert.equal(plan.header, false);
    assert.equal(plan.counter, false);
    assert.equal(plan.footer, false);
    assert.ok(
      plan.duration <= AUTO_DURATION_CAP,
      `expected 3-slide card-set duration <= ${AUTO_DURATION_CAP}s, got ${plan.duration}s`,
    );
    assert.equal(plan.scenes[0].type, "big-number");
    assert.equal(plan.scenes[0].start, 0);
    assert.equal(plan.scenes.some((sc) => sc.type === "title-card"), false);
    assert.equal(plan.scenes.some((sc) => sc.type === "summary"), false);
    assert.equal(plan.scenes.length, 3); // no brand -> opens straight on slide 1
    assert.equal(plan.layouts.slides[0], "plain");
    assert.equal(plan._timeline.scenes.at(-1).isLast, true);
    assert.equal(plan._timeline.scenes.at(-1).slideIndex, "");

    const names = plan.outputs.map((o) => path.basename(o.path));
    assert.deepEqual(names, [
      "harbor-delivery-cards-1x1-dark.mp4",
      "harbor-delivery-cards-1x1-dark-01.png",
      "harbor-delivery-cards-1x1-dark-02.png",
      "harbor-delivery-cards-1x1-dark-03.png",
      "harbor-delivery-cards-1x1-dark.html",
    ]);

    // Settled timestamps sit inside each slide's hold window before exit.
    const slideScenes = plan._timeline.scenes.filter((sc) => sc.type !== "title-card");
    for (const sc of slideScenes) {
      const settledAt = computeSlideSettledTime(sc);
      assert.ok(settledAt > sc.start, `settled time ${settledAt} should be after start ${sc.start}`);
      assert.ok(settledAt < sc.start + sc.duration, `settled time ${settledAt} should be before end`);
    }

    // --no-summary override on a summary: true branded spec produces per-slide PNGs, intro, and slide counter
    const release = loadExample("release-stats.yaml");
    assert.equal(release.summary, true);
    const noSumPlan = buildRenderPlan(release, {
      size: "16:9",
      style: "light",
      format: "png,embed",
      summary: false,
      out: "/tmp/ds-cards",
    });
    assert.equal(noSumPlan.summary, false);
    assert.equal(noSumPlan.header, true);
    assert.equal(noSumPlan.counter, true);
    assert.equal(noSumPlan.footer, false);
    assert.equal(noSumPlan.scenes[0].type, "title-card");
    assert.equal(noSumPlan._timeline.scenes.at(-1).slideIndex, "03 / 03");
    assert.equal(noSumPlan.layouts.slides[0], "plain");
    assert.deepEqual(
      noSumPlan.outputs.map((o) => path.basename(o.path)),
      [
        "kestrel-2-4-stats-16x9-light-01.png",
        "kestrel-2-4-stats-16x9-light-02.png",
        "kestrel-2-4-stats-16x9-light-03.png",
        "kestrel-2-4-stats-16x9-light.html",
      ],
    );
  });

  it("defaults list.ranked to false and renders unranked stacked items unless ranked: true", () => {
    const spec = validateSpec({
      name: "list-defaults",
      summary: false,
      slides: [
        {
          type: "list",
          kicker: "TOOLS",
          items: [
            { label: "verify:changed", detail: "Runs affected tests" },
            { label: "ship:canary", detail: "5% staged rollout" },
          ],
        },
        {
          type: "list",
          layout: "grid",
          ranked: true,
          kicker: "TOP PICKS",
          items: [
            { label: "Alpha", detail: "Leader" },
            { label: "Beta", detail: "Runner up" },
          ],
        },
      ],
    });

    assert.equal(spec.slides[0].ranked, false);
    assert.equal(spec.slides[1].ranked, true);

    const plan = buildRenderPlan(spec, { size: "1:1" });
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-list-"));
    try {
      generateHyperFramesProject(
        tmpDir,
        spec,
        SIZES["1:1"],
        plan.style,
        plan.palette,
        plan._timeline,
        plan._layouts,
      );
      const unrankedHtml = fs.readFileSync(
        path.join(tmpDir, "compositions", "slide-1-list.html"),
        "utf8",
      );
      assert.doesNotMatch(unrankedHtml, /ds-ls-bar-cell is-lead/);
      assert.match(unrankedHtml, /var isRanked = false;/);
      assert.match(unrankedHtml, /\.ds-ls-copy\s*\{[^}]*flex-direction:\s*column;/);

      const rankedHtml = fs.readFileSync(
        path.join(tmpDir, "compositions", "slide-2-list.html"),
        "utf8",
      );
      assert.match(rankedHtml, /ds-ls-grid-item is-lead/);
      assert.match(rankedHtml, /var isRanked = true;/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("names offending fields on list stat:, ranked:, and summary: validation errors", () => {
    assert.throws(
      () =>
        validateSpec({
          name: "bad-stat",
          summary: "no",
          slides: [
            {
              type: "list",
              ranked: "yes",
              stat: "not-an-object",
              items: ["One"],
            },
            {
              type: "list",
              stat: {
                before: "bad",
                after: "nope",
                unit: 123,
                label: "",
                better: "best",
              },
              items: ["Two"],
            },
          ],
        }),
      (err) => {
        assert.ok(err instanceof SpecValidationError);
        const msg = err.message;
        assert.match(msg, /\bsummary:/);
        assert.match(msg, /slides\[0\]\.ranked:/);
        assert.match(msg, /slides\[0\]\.stat:/);
        assert.match(msg, /slides\[1\]\.stat\.before:/);
        assert.match(msg, /slides\[1\]\.stat\.after:/);
        assert.match(msg, /slides\[1\]\.stat\.unit:/);
        assert.match(msg, /slides\[1\]\.stat\.label:/);
        assert.match(msg, /slides\[1\]\.stat\.better:/);
        return true;
      },
    );
  });

  it("computes single-track bar fill ratio as after / max with before-tick when after > before", () => {
    // after < before: 6.8 days (163.2h) -> 5.1h
    const reduced = computeSingleTrackBar(163.2, 5.1);
    assert.equal(reduced.max, 163.2);
    assert.ok(Math.abs(reduced.fillRatio - 5.1 / 163.2) < 1e-12);
    assert.equal(reduced.beforeRatio, 1);
    assert.equal(reduced.showBeforeTick, false);

    // after < before: 10 -> 5
    const halved = computeSingleTrackBar(10, 5);
    assert.equal(halved.max, 10);
    assert.equal(halved.fillRatio, 0.5);
    assert.equal(halved.showBeforeTick, false);

    // after > before: 61 -> 94 (full accent fill + tick at 61 / 94)
    const increased = computeSingleTrackBar(61, 94);
    assert.equal(increased.max, 94);
    assert.equal(increased.fillRatio, 1);
    assert.ok(Math.abs(increased.beforeRatio - 61 / 94) < 1e-12);
    assert.equal(increased.showBeforeTick, true);

    // equal values: no tick
    const equal = computeSingleTrackBar(50, 50);
    assert.equal(equal.fillRatio, 1);
    assert.equal(equal.showBeforeTick, false);

    // zero baseline with positive after: no tick at 0
    const fromZero = computeSingleTrackBar(0, 100);
    assert.equal(fromZero.fillRatio, 1);
    assert.equal(fromZero.showBeforeTick, false);
  });

  it("generates complete card-set compositions and multi-section offline embed for examples/card-set.yaml", () => {
    const cardSet = loadExample("card-set.yaml");
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-cardset-"));
    try {
      for (const style of ["dark", "light"]) {
        const plan = buildRenderPlan(cardSet, { size: "all", style });
        for (const sizeObj of Object.values(SIZES)) {
          const dir = path.join(tmpRoot, `${style}-${sizeObj.slug}`);
          generateHyperFramesProject(
            dir,
            cardSet,
            sizeObj,
            style,
            plan.palette,
            plan._timeline,
            plan._layouts,
          );
          const indexHtml = fs.readFileSync(path.join(dir, "index.html"), "utf8");
          assert.doesNotMatch(indexHtml, /\{\{[A-Z0-9_]+\}\}/);
          assert.doesNotMatch(indexHtml, /compositions\/summary\.html/);

          const slide1 = fs.readFileSync(
            path.join(dir, "compositions", "slide-1-big-number.html"),
            "utf8",
          );
          assert.doesNotMatch(slide1, /\{\{[A-Z0-9_]+\}\}/);
          assert.match(slide1, /up from 49/);
          assert.doesNotMatch(slide1, /class="ds-bn-delta-pill"/);
          assert.doesNotMatch(slide1, /class="ds-bn-data-col"/);
          assert.match(slide1, /margin-bottom:\s*56px/);

          const slide2 = fs.readFileSync(
            path.join(dir, "compositions", "slide-2-delta.html"),
            "utf8",
          );
          assert.doesNotMatch(slide2, /\{\{[A-Z0-9_]+\}\}/);
          assert.match(slide2, /class="ds-dl-track"/);
          assert.doesNotMatch(slide2, /ds-dl-bars-stack/);
          assert.match(slide2, /"fillRatio":0\.031[23]/);

          const slide3 = fs.readFileSync(
            path.join(dir, "compositions", "slide-3-list.html"),
            "utf8",
          );
          assert.doesNotMatch(slide3, /\{\{[A-Z0-9_]+\}\}/);
          assert.match(slide3, /ds-ls-stat-before">174</);
          assert.match(slide3, /ds-ls-stat-after">85<span class="ds-ls-stat-unit is-word-unit">lines</);
          assert.match(slide3, /ds-ls-section-kicker">AUTOMATED GUARDRAILS</);
          assert.doesNotMatch(slide3, /ds-ls-bar-cell is-lead/);

          const embedHtml = renderEmbedHtml(
            cardSet,
            sizeObj,
            style,
            plan.palette,
            plan._layouts,
            plan.summary,
          );
          assert.doesNotMatch(embedHtml, /\{\{[A-Z0-9_]+\}\}/);
          assert.doesNotMatch(embedHtml, /<script/i);
          assert.doesNotMatch(embedHtml, /https?:\/\//i);
          const sections = embedHtml.match(/<section class="ds-embed-shell ds-card-section"/g) ?? [];
          assert.equal(sections.length, 3);
          assert.match(embedHtml, /up from 49/);
          assert.match(embedHtml, /6\.8 days/);
          assert.match(embedHtml, /ds-embed-stat-before">174</);
          assert.doesNotMatch(embedHtml, /ds-embed-list-cell is-lead/);
        }
      }
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});

describe("review regressions", () => {
  it("renders $, $&, $`, $', $$, and {{VERSION}} literally without replacement-pattern injection", () => {
    const weirdTitle = "Show `$` and $& and {{VERSION}}";
    const weirdLabel = "Cost $$ + $` + $' + {{PAGE_TITLE}}";
    const spec = validateSpec({
      name: "template-safety",
      title: weirdTitle,
      slides: [{ type: "big-number", label: weirdLabel, before: 10, after: 20 }],
    });
    const expectedTitle = "Show `$` and $&amp; and {{VERSION}}";
    const expectedLabel = "Cost $$ + $` + $&#39; + {{PAGE_TITLE}}";

    for (const summary of [true, false]) {
      const plan = buildRenderPlan(spec, { size: "1:1", summary });
      const embedHtml = renderEmbedHtml(
        spec,
        SIZES["1:1"],
        plan.style,
        plan.palette,
        plan._layouts,
        plan.summary,
      );
      assert.ok(
        embedHtml.includes(`<title>${expectedTitle}</title>`),
        `expected escaped literal title in embed (summary=${summary})`,
      );
      assert.ok(
        embedHtml.includes(`aria-label="${expectedTitle}"`),
        `expected escaped literal aria-label in embed (summary=${summary})`,
      );
      assert.ok(
        embedHtml.includes(expectedLabel),
        `expected escaped literal label in embed (summary=${summary})`,
      );
      assert.doesNotMatch(embedHtml, /\{\{PAGE_TITLE\}\}amp;/);
    }

    const plan = buildRenderPlan(spec, { size: "1:1", summary: true });
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-tpl-"));
    try {
      generateHyperFramesProject(
        tmpDir,
        spec,
        SIZES["1:1"],
        plan.style,
        plan.palette,
        plan._timeline,
        plan._layouts,
      );
      const indexHtml = fs.readFileSync(path.join(tmpDir, "index.html"), "utf8");
      assert.ok(indexHtml.includes(`<title>${expectedTitle}</title>`));
      const slideHtml = fs.readFileSync(
        path.join(tmpDir, "compositions", "slide-1-big-number.html"),
        "utf8",
      );
      assert.ok(slideHtml.includes(expectedLabel));
      const summaryHtml = fs.readFileSync(
        path.join(tmpDir, "compositions", "summary.html"),
        "utf8",
      );
      assert.ok(summaryHtml.includes(expectedLabel));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("compares signed values for better: higher/lower across slide, summary, embed, and bar math", () => {
    assert.equal(isAfterBetter(-100, -25, "higher"), true);
    assert.equal(isAfterBetter(-100, -25, "lower"), false);

    const track = computeSingleTrackBar(-100, -25);
    assert.equal(track.max, 100);
    assert.equal(track.fillRatio, 0.25);
    assert.equal(track.beforeRatio, 1);
    assert.equal(track.showBeforeTick, false);

    const spec = validateSpec({
      name: "signed-better",
      slides: [
        {
          type: "big-number",
          label: "Net loss",
          before: -100,
          after: -25,
          better: "higher",
        },
      ],
    });

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-signed-"));
    try {
      for (const layout of ["default", "alt"]) {
        const plan = buildRenderPlan(spec, { size: "1:1", layout, summary: true });
        const dir = path.join(tmpDir, layout);
        generateHyperFramesProject(
          dir,
          spec,
          SIZES["1:1"],
          plan.style,
          plan.palette,
          plan._timeline,
          plan._layouts,
        );

        const summaryHtml = fs.readFileSync(path.join(dir, "compositions", "summary.html"), "utf8");
        const embedHtml = renderEmbedHtml(
          spec,
          SIZES["1:1"],
          plan.style,
          plan.palette,
          plan._layouts,
          true,
        );

        if (layout === "default") {
          assert.match(summaryHtml, /class="ds-sm-muted">-100<\/span>/);
          assert.match(summaryHtml, /class="ds-sm-better">-25<\/span>/);
          assert.match(embedHtml, /class="ds-embed-muted">-100<\/span>/);
          assert.match(embedHtml, /class="ds-embed-better">-25<\/span>/);

          const slideHtml = fs.readFileSync(
            path.join(dir, "compositions", "slide-1-big-number.html"),
            "utf8",
          );
          assert.match(slideHtml, /class="ds-bn-st-muted">-100<\/span>/);
          assert.match(slideHtml, /class="ds-bn-st-accent">-25<\/span>/);
        } else {
          assert.match(summaryHtml, /class="ds-sm-col-val">-100<\/span>/);
          assert.match(summaryHtml, /class="ds-sm-col-val is-better">-25<\/span>/);
          assert.match(embedHtml, /class="ds-embed-muted">-100<\/span>/);
          assert.match(embedHtml, /class="ds-embed-better">-25<\/span>/);

          const slideHtml = fs.readFileSync(
            path.join(dir, "compositions", "slide-1-big-number.html"),
            "utf8",
          );
          assert.match(slideHtml, /class="ds-bn-pair-val is-muted">-100<\/span>/);
          assert.match(slideHtml, /class="ds-bn-pair-val">-25<\/span>/);
        }
      }

      // Card-set embed (bars layout) also highlights -25, not -100
      const cardPlan = buildRenderPlan(spec, { size: "1:1", layout: "bars", summary: false });
      const cardEmbed = renderEmbedHtml(
        spec,
        SIZES["1:1"],
        cardPlan.style,
        cardPlan.palette,
        cardPlan._layouts,
        false,
      );
      assert.match(cardEmbed, /class="ds-embed-muted">-100<\/span>/);
      assert.match(cardEmbed, /class="ds-embed-better">-25<\/span>/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("formats very small exponent-form numbers without rounding non-zero values to 0", () => {
    assert.equal(countDecimals(0.0000005), 7);
    assert.equal(countDecimals(0.0000002), 7);
    assert.equal(countDecimals(1.25e-7), 9);
    assert.equal(formatNumeric(0.0000005), "0.0000005");
    assert.equal(formatNumeric(0.0000002), "0.0000002");
    assert.equal(formatNumeric(0.000000523), "0.00000052");

    const countInfo = resolveBigNumberCount({
      before: 0.0000005,
      after: 0.0000002,
      unit: " s",
      prefix: "",
      better: "lower",
    });
    assert.equal(countInfo.startFormatted, "0.0000005");
    assert.equal(countInfo.endFormatted, "0.0000002");
    assert.equal(countInfo.beforeDisplay, "0.0000005 s");
    assert.equal(countInfo.afterDisplay, "0.0000002 s");
    assert.equal(countInfo.decimals, 7);

    const spec = validateSpec({
      name: "small-numbers",
      slides: [
        {
          type: "big-number",
          label: "Error rate",
          before: 0.0000005,
          after: 0.0000002,
          better: "lower",
        },
      ],
    });
    const plan = buildRenderPlan(spec, { size: "1:1" });
    const embedHtml = renderEmbedHtml(spec, SIZES["1:1"], plan.style, plan.palette, plan._layouts);
    assert.ok(embedHtml.includes("0.0000005"));
    assert.ok(embedHtml.includes("0.0000002"));
    assert.doesNotMatch(embedHtml, /5e-7|2e-7/i);
  });

  it("never overshoots AUTO_DURATION_CAP in auto mode and enforces exact explicit duration with minimum validation", () => {
    // 1) Nine text-heavy list slides (minTotal > 60 s) must stay <= AUTO_DURATION_CAP (both summary: true and false)
    const nineDenseListSlides = Array.from({ length: 9 }, (_, i) => ({
      type: "list",
      title: `Quarterly engineering milestone ${i + 1}`,
      items: [
        {
          label: "Incremental build cache",
          detail: "Eliminates redundant package rebuilds across monorepo targets",
        },
        {
          label: "Deterministic test sharding",
          detail: "Balances worker load across parallel CI runners automatically",
        },
        {
          label: "Zero-downtime schema checks",
          detail: "Validates backward-compatible migrations before merge approval",
        },
      ],
    }));

    for (const summary of [true, false]) {
      const spec = validateSpec({
        name: `nine-lists-${summary ? "sum" : "cards"}`,
        brand: "Nine",
        summary,
        slides: nineDenseListSlides,
      });
      const plan = buildRenderPlan(spec);
      assert.ok(
        plan.duration <= AUTO_DURATION_CAP,
        `expected 9-slide auto duration <= ${AUTO_DURATION_CAP}s (summary=${summary}), got ${plan.duration}s`,
      );
      const sceneSum = Number(plan.scenes.reduce((s, sc) => s + sc.duration, 0).toFixed(3));
      assert.equal(sceneSum, plan.duration);
      // Intro and slide holds compress proportionally when minTotal > AUTO_DURATION_CAP
      assert.ok(plan.scenes[0].duration > 0 && plan.scenes[0].duration < 0.6);
      // Final total sits on the 30 fps frame grid
      const expectedGrid = Number((Math.round(plan.duration * FPS) / FPS).toFixed(3));
      assert.equal(plan.duration, expectedGrid);
    }

    // Non-frame-aligned auto duration under AUTO_DURATION_CAP rounds down to the 30 fps frame grid
    const oddNaturalSpec = validateSpec({
      name: "frame-grid-down",
      summary: false,
      slides: [{ type: "list", title: "Five", items: ["1", "2", "3", "4", "5"] }],
    });
    // 6 words -> 1.818s hold + 1.14s build (last slide, no exit) = 2.958s -> 88.74 frames -> floor = 88 frames = 2.933s
    const oddPlan = buildRenderPlan(oddNaturalSpec);
    assert.equal(oddPlan.duration, Number((Math.floor(2.958 * FPS) / FPS).toFixed(3)));
    assert.ok(oddPlan.scenes[0].settledHold >= oddPlan.scenes[0].targetHold);

    // 2) Explicit duration below slide minimum fails validation naming `duration` and the minimum
    const threeSlides = [
      { type: "big-number", label: "Throughput", before: 10, after: 40 },
      { type: "delta", title: "Latency", rows: [{ label: "p95", before: 100, after: 40, better: "lower" }] },
      { type: "list", title: "Wins", items: ["One", "Two"] },
    ];
    const minWithSummary = computeMinDuration(threeSlides, true, false);
    assert.throws(
      () =>
        validateSpec({
          name: "too-short-duration",
          duration: 3,
          slides: threeSlides,
        }),
      (err) => {
        assert.ok(err instanceof SpecValidationError);
        assert.match(err.message, /\bduration:/);
        assert.ok(
          err.message.includes(String(minWithSummary)),
          `expected error to name minimum ${minWithSummary}, got: ${err.message}`,
        );
        return true;
      },
    );

    // Explicit valid duration (including right at the minimum) is met exactly
    const minNoSummary = computeMinDuration(threeSlides, false, false);
    const exactMinSpec = validateSpec({
      name: "exact-min-duration",
      summary: false,
      duration: minNoSummary,
      slides: threeSlides,
    });
    const exactMinPlan = buildRenderPlan(exactMinSpec);
    assert.equal(exactMinPlan.duration, minNoSummary);
    const exactMinSum = Number(
      exactMinPlan.scenes.reduce((s, sc) => s + sc.duration, 0).toFixed(3),
    );
    assert.equal(exactMinSum, minNoSummary);

    const explicitSpec = validateSpec({
      name: "exact-explicit-duration",
      summary: true,
      duration: 10.5,
      slides: threeSlides,
    });
    const explicitPlan = buildRenderPlan(explicitSpec);
    assert.equal(explicitPlan.duration, 10.5);
    const explicitSum = Number(
      explicitPlan.scenes.reduce((s, sc) => s + sc.duration, 0).toFixed(3),
    );
    assert.equal(explicitSum, 10.5);
  });
});

describe("branding, logos, footer defaults, and slide counter", () => {
  it("omits header, intro scene, square brand mark, and default DATA wordmark when brand is absent", () => {
    const spec = validateSpec({
      name: "plain-default",
      kicker: "WEEKLY SNAPSHOT",
      slides: [
        { type: "big-number", label: "Builds completed", before: 120, after: 480 },
        {
          type: "delta",
          title: "Timings",
          rows: [{ label: "Lint", before: "8 s", after: "2 s", before_value: 8, after_value: 2, better: "lower" }],
        },
        { type: "list", title: "Notes", items: ["Zero config", "Fast startup"] },
      ],
    });
    assert.equal(spec.brand, null);

    for (const summary of [true, false]) {
      const plan = buildRenderPlan(spec, { size: "1:1", summary });
      assert.equal(plan.brand, null);
      assert.equal(plan.header, false);
      assert.equal(plan.counter, false);
      assert.equal(plan.footer, false);
      assert.equal(plan.scenes.some((sc) => sc.type === "title-card"), false);
      assert.equal(plan.scenes[0].id, "slide-1-big-number");
      assert.equal(plan.scenes[0].start, 0);

      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-nobrand-"));
      try {
        generateHyperFramesProject(
          tmpDir,
          spec,
          SIZES["1:1"],
          plan.style,
          plan.palette,
          plan._timeline,
          plan._layouts,
        );
        assert.equal(fs.existsSync(path.join(tmpDir, "compositions", "intro.html")), false);
        const indexHtml = fs.readFileSync(path.join(tmpDir, "index.html"), "utf8");
        assert.doesNotMatch(indexHtml, /compositions\/intro\.html/);

        for (const compFile of fs.readdirSync(path.join(tmpDir, "compositions"))) {
          const html = fs.readFileSync(path.join(tmpDir, "compositions", compFile), "utf8");
          assert.doesNotMatch(html, /<svg\b/i, `unexpected square mark SVG in ${compFile}`);
          assert.doesNotMatch(html, /class="ds-(?:bn|dl|ls|sm)-header"/, `unexpected header in ${compFile}`);
          assert.doesNotMatch(html, /class="ds-(?:bn|dl|ls|sm)-index"/, `unexpected counter in ${compFile}`);
          assert.doesNotMatch(html, /class="ds-(?:bn|dl|ls|sm)-footer"/, `unexpected footer in ${compFile}`);
          assert.doesNotMatch(html, />DATA</, `unexpected default DATA wordmark in ${compFile}`);
        }

        const embedHtml = renderEmbedHtml(
          spec,
          SIZES["1:1"],
          plan.style,
          plan.palette,
          plan._layouts,
          plan.summary,
        );
        assert.doesNotMatch(embedHtml, /<svg\b/i);
        assert.doesNotMatch(embedHtml, /<header\b/i);
        assert.doesNotMatch(embedHtml, /class="ds-embed-index"/);
        assert.doesNotMatch(embedHtml, /<footer\b/i);
        assert.doesNotMatch(embedHtml, />DATA</);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    }
  });

  it("supports string brand with tracked uppercase header, ~0.8 s intro, counter, and no square mark", () => {
    const spec = validateSpec({
      name: "string-brand-demo",
      brand: "Kestrel",
      slides: [
        { type: "big-number", label: "Median latency", before: 840, after: 210, unit: "ms", better: "lower" },
        { type: "list", title: "Highlights", items: ["Fast", "Small"] },
      ],
    });
    assert.deepEqual(spec.brand, {
      name: "Kestrel",
      logo: null,
      logoPath: null,
      logoMime: null,
      logo_height: null,
    });

    const plan = buildRenderPlan(spec, { size: "1:1", summary: false });
    assert.deepEqual(plan.brand, { name: "Kestrel" });
    assert.equal(plan.header, true);
    assert.equal(plan.counter, true);
    assert.equal(plan.footer, false);
    assert.equal(plan.scenes[0].type, "title-card");
    assert.ok(plan.scenes[0].duration >= 0.7 && plan.scenes[0].duration <= 0.9);
    assert.equal(plan._timeline.scenes[1].slideIndex, "01 / 02");
    assert.equal(plan._timeline.scenes[2].slideIndex, "02 / 02");

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-strbrand-"));
    try {
      generateHyperFramesProject(
        tmpDir,
        spec,
        SIZES["1:1"],
        plan.style,
        plan.palette,
        plan._timeline,
        plan._layouts,
      );
      const introHtml = fs.readFileSync(path.join(tmpDir, "compositions", "intro.html"), "utf8");
      assert.match(introHtml, /class="ds-intro-wordmark">Kestrel<\/span>/);
      assert.doesNotMatch(introHtml, /<svg\b/i);

      const slide1Html = fs.readFileSync(
        path.join(tmpDir, "compositions", "slide-1-big-number.html"),
        "utf8",
      );
      assert.match(slide1Html, /class="ds-bn-header"/);
      assert.match(slide1Html, /class="ds-bn-wordmark">Kestrel<\/span>/);
      assert.match(slide1Html, /class="ds-bn-index">01 \/ 02<\/span>/);
      assert.doesNotMatch(slide1Html, /<svg\b/i);
      assert.doesNotMatch(slide1Html, /class="ds-bn-footer"/);

      const embedCards = renderEmbedHtml(
        spec,
        SIZES["1:1"],
        plan.style,
        plan.palette,
        plan._layouts,
        false,
      );
      assert.match(embedCards, /<header class="ds-embed-header">/);
      assert.match(embedCards, /class="ds-embed-wordmark">Kestrel<\/span>/);
      assert.match(embedCards, /class="ds-embed-index">01 \/ 02<\/span>/);
      assert.doesNotMatch(embedCards, /<svg\b/i);
      assert.doesNotMatch(embedCards, /<footer\b/i);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("supports brand map with logo copying to assets/, data URI inlining in embeds, and logo_height", () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-logo-"));
    try {
      const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#fff"/></svg>`;
      const svgPath = path.join(tmpRoot, "acme-logo.svg");
      fs.writeFileSync(svgPath, svgContent, "utf8");

      const pngPath = path.join(tmpRoot, "mark.png");
      // Minimal valid 1x1 PNG bytes
      fs.writeFileSync(
        pngPath,
        Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
          "base64",
        ),
      );

      // 1) Map with name + svg logo + logo_height (parsed via YAML)
      const yamlSpec = parseSpecText(
        `
name: acme-branded
brand:
  name: Acme
  logo: acme-logo.svg
  logo_height: 48
slides:
  - type: big-number
    label: Requests per second
    after: 12500
`,
        path.join(tmpRoot, "spec.yaml"),
      );
      const spec = validateSpec(yamlSpec, { baseDir: tmpRoot });
      assert.equal(spec.brand.name, "Acme");
      assert.equal(spec.brand.logo, "acme-logo.svg");
      assert.equal(spec.brand.logoPath, svgPath);
      assert.equal(spec.brand.logoMime, "image/svg+xml");
      assert.equal(spec.brand.logo_height, 48);

      const plan = buildRenderPlan(spec, { size: "1:1", summary: true });
      assert.deepEqual(plan.brand, { name: "Acme", logo: "acme-logo.svg", logo_height: 48 });
      assert.equal(plan.header, true);
      assert.equal(plan.scenes[0].type, "title-card");

      const projDir = path.join(tmpRoot, "proj-svg");
      generateHyperFramesProject(
        projDir,
        spec,
        SIZES["1:1"],
        plan.style,
        plan.palette,
        plan._timeline,
        plan._layouts,
      );
      const copiedAsset = path.join(projDir, "assets", "brand-logo.svg");
      assert.equal(fs.existsSync(copiedAsset), true);
      assert.equal(fs.readFileSync(copiedAsset, "utf8"), svgContent);

      const introHtml = fs.readFileSync(path.join(projDir, "compositions", "intro.html"), "utf8");
      assert.match(introHtml, /<img class="ds-intro-logo" src="assets\/brand-logo\.svg" alt="" \/>/);
      assert.match(introHtml, /class="ds-intro-wordmark">Acme<\/span>/);

      const slide1Html = fs.readFileSync(
        path.join(projDir, "compositions", "slide-1-big-number.html"),
        "utf8",
      );
      assert.match(slide1Html, /<img class="ds-bn-logo" src="assets\/brand-logo\.svg" alt="" \/>/);
      assert.match(slide1Html, /height:\s*48px;/);

      const summaryHtml = fs.readFileSync(path.join(projDir, "compositions", "summary.html"), "utf8");
      assert.match(summaryHtml, /<img class="ds-sm-logo" src="assets\/brand-logo\.svg" alt="" \/>/);
      assert.match(summaryHtml, /class="ds-sm-wordmark">Acme<\/span>/);

      const expectedB64 = Buffer.from(svgContent, "utf8").toString("base64");
      for (const summaryFlag of [true, false]) {
        const embedHtml = renderEmbedHtml(
          spec,
          SIZES["1:1"],
          plan.style,
          plan.palette,
          plan._layouts,
          summaryFlag,
        );
        assert.ok(embedHtml.includes(`src="data:image/svg+xml;base64,${expectedB64}"`));
        assert.doesNotMatch(embedHtml, /https?:\/\//i);
        assert.doesNotMatch(embedHtml, /<script/i);
      }

      // 2) Logo-only brand map (no text name) with PNG
      const logoOnlySpec = validateSpec(
        {
          name: "png-logo-only",
          brand: { logo: "mark.png" },
          slides: [{ type: "big-number", label: "Active users", after: 900 }],
        },
        { baseDir: tmpRoot },
      );
      assert.equal(logoOnlySpec.brand.name, null);
      assert.equal(logoOnlySpec.brand.logoMime, "image/png");
      const logoOnlyPlan = buildRenderPlan(logoOnlySpec, { size: "1:1", summary: false });
      const projPng = path.join(tmpRoot, "proj-png");
      generateHyperFramesProject(
        projPng,
        logoOnlySpec,
        SIZES["1:1"],
        logoOnlyPlan.style,
        logoOnlyPlan.palette,
        logoOnlyPlan._timeline,
        logoOnlyPlan._layouts,
      );
      assert.equal(fs.existsSync(path.join(projPng, "assets", "brand-logo.png")), true);
      const pngIntro = fs.readFileSync(path.join(projPng, "compositions", "intro.html"), "utf8");
      assert.match(pngIntro, /<img class="ds-intro-logo" src="assets\/brand-logo\.png"/);
      assert.doesNotMatch(pngIntro, /class="ds-intro-wordmark"/);

      const pngEmbed = renderEmbedHtml(
        logoOnlySpec,
        SIZES["1:1"],
        logoOnlyPlan.style,
        logoOnlyPlan.palette,
        logoOnlyPlan._layouts,
        false,
      );
      assert.match(pngEmbed, /src="data:image\/png;base64,/);
      assert.doesNotMatch(pngEmbed, /class="ds-embed-wordmark"/);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("reports field-named errors for missing brand.logo, unsupported extensions, bad logo_height, and bad counter", () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-badbrand-"));
    try {
      const gifPath = path.join(tmpRoot, "anim.gif");
      fs.writeFileSync(gifPath, "GIF89a", "utf8");

      // Missing logo file -> error naming brand.logo
      assert.throws(
        () =>
          validateSpec(
            {
              name: "missing-logo",
              brand: { name: "Acme", logo: "does-not-exist.svg" },
              slides: [{ type: "big-number", label: "Count", after: 10 }],
            },
            { baseDir: tmpRoot },
          ),
        (err) => {
          assert.ok(err instanceof SpecValidationError);
          assert.match(err.message, /brand\.logo:/);
          assert.match(err.message, /not found/i);
          return true;
        },
      );

      // Unsupported extension -> error naming brand.logo
      assert.throws(
        () =>
          validateSpec(
            {
              name: "bad-ext",
              brand: { logo: "anim.gif" },
              slides: [{ type: "big-number", label: "Count", after: 10 }],
            },
            { baseDir: tmpRoot },
          ),
        (err) => {
          assert.ok(err instanceof SpecValidationError);
          assert.match(err.message, /brand\.logo:/);
          assert.match(err.message, /unsupported/i);
          return true;
        },
      );

      // Invalid logo_height & counter & empty brand map
      assert.throws(
        () =>
          validateSpec(
            {
              name: "bad-height-counter",
              brand: { name: "Acme", logo_height: 0 },
              counter: "no",
              slides: [{ type: "big-number", label: "Count", after: 10 }],
            },
            { baseDir: tmpRoot },
          ),
        (err) => {
          assert.ok(err instanceof SpecValidationError);
          assert.match(err.message, /brand\.logo_height:/);
          assert.match(err.message, /\bcounter:/);
          return true;
        },
      );

      assert.throws(
        () =>
          validateSpec({
            name: "empty-brand-map",
            brand: {},
            slides: [{ type: "big-number", label: "Count", after: 10 }],
          }),
        (err) => err instanceof SpecValidationError && /\bbrand:/.test(err.message),
      );
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("hides the footer when absent and renders url/footer and date only when explicitly set", () => {
    const noFooterSpec = validateSpec({
      name: "no-footer",
      slides: [{ type: "big-number", label: "Throughput", after: 500 }],
    });
    const noFooterPlan = buildRenderPlan(noFooterSpec, { size: "1:1" });
    assert.equal(noFooterPlan.footer, false);
    const noFooterEmbed = renderEmbedHtml(
      noFooterSpec,
      SIZES["1:1"],
      noFooterPlan.style,
      noFooterPlan.palette,
      noFooterPlan._layouts,
      true,
    );
    assert.doesNotMatch(noFooterEmbed, /<footer\b/i);
    assert.doesNotMatch(noFooterEmbed, /Updated /);

    const withFooterSpec = validateSpec({
      name: "with-footer",
      footer: "acme.dev/stats",
      date: "Dec 1, 2026",
      slides: [{ type: "big-number", label: "Throughput", after: 500 }],
    });
    const withFooterPlan = buildRenderPlan(withFooterSpec, { size: "1:1" });
    assert.equal(withFooterPlan.footer, true);
    const withFooterEmbed = renderEmbedHtml(
      withFooterSpec,
      SIZES["1:1"],
      withFooterPlan.style,
      withFooterPlan.palette,
      withFooterPlan._layouts,
      true,
    );
    assert.match(withFooterEmbed, /<footer class="ds-embed-footer">/);
    assert.match(withFooterEmbed, /acme\.dev\/stats/);
    assert.match(withFooterEmbed, /Updated Dec 1, 2026/);
  });

  it("hides the 01 / 02 slide counter when counter: false even if a brand header is shown", () => {
    const spec = validateSpec({
      name: "no-counter",
      brand: "Kestrel",
      counter: false,
      summary: false,
      slides: [
        { type: "big-number", label: "Build time", after: 210, unit: "ms" },
        { type: "list", title: "Changes", items: ["A", "B"] },
      ],
    });
    const plan = buildRenderPlan(spec, { size: "1:1" });
    assert.equal(plan.header, true);
    assert.equal(plan.counter, false);
    assert.equal(plan._timeline.scenes[1].slideIndex, "");
    assert.equal(plan._timeline.scenes[2].slideIndex, "");

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "data-share-nocounter-"));
    try {
      generateHyperFramesProject(
        tmpDir,
        spec,
        SIZES["1:1"],
        plan.style,
        plan.palette,
        plan._timeline,
        plan._layouts,
      );
      const slide1 = fs.readFileSync(
        path.join(tmpDir, "compositions", "slide-1-big-number.html"),
        "utf8",
      );
      assert.match(slide1, /class="ds-bn-header"/);
      assert.match(slide1, /class="ds-bn-wordmark">Kestrel<\/span>/);
      assert.doesNotMatch(slide1, /class="ds-bn-index"/);
      assert.doesNotMatch(slide1, /01 \/ 02/);

      const embedCards = renderEmbedHtml(
        spec,
        SIZES["1:1"],
        plan.style,
        plan.palette,
        plan._layouts,
        false,
      );
      assert.match(embedCards, /<header class="ds-embed-header">/);
      assert.match(embedCards, /class="ds-embed-wordmark">Kestrel<\/span>/);
      assert.doesNotMatch(embedCards, /class="ds-embed-index"/);
      assert.doesNotMatch(embedCards, /01 \/ 02/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
