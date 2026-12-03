/**
 * Template loader and HyperFrames / static embed HTML generator for data-share.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_LOGO_HEIGHT,
  computeSingleTrackBar,
  formatNumeric,
  formatPercentDelta,
  isAfterBetter,
  resolveBigNumberCount,
  resolveSceneTiming,
} from "./spec.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.resolve(__dirname, "..", "templates");

const templateCache = new Map();

function loadTemplate(relPath) {
  if (!templateCache.has(relPath)) {
    const absPath = path.join(TEMPLATES_DIR, relPath);
    templateCache.set(relPath, fs.readFileSync(absPath, "utf8"));
  }
  return templateCache.get(relPath);
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeJson(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

function applyTemplate(relPath, vars) {
  const template = loadTemplate(relPath);
  return template.replace(/\{\{([A-Z0-9_]+)\}\}/g, (match, key) => {
    if (!Object.prototype.hasOwnProperty.call(vars, key)) {
      throw new Error(`Unreplaced template placeholder ${match} in ${relPath}`);
    }
    return String(vars[key]);
  });
}

function layoutPadding(size) {
  if (size.key === "16:9") return { padX: 104, padY: 54 };
  if (size.key === "4:5") return { padX: 68, padY: 68 };
  return { padX: 68, padY: 54 };
}

function resolveHeaderLogoHeight(brand, size) {
  const base = brand?.logo_height ?? DEFAULT_LOGO_HEIGHT;
  return size.key === "16:9" ? Math.round(base * 1.125) : Math.round(base);
}

function resolveIntroLogoHeight(brand, size) {
  const headerH = resolveHeaderLogoHeight(brand, size);
  const hasName = Boolean(brand?.name);
  const scaled = Math.round(headerH * (hasName ? 1.75 : 2.4));
  const maxH = Math.round(size.height * (hasName ? 0.25 : 0.35));
  return Math.max(24, Math.min(maxH, scaled));
}

function embedLogoHeightCss(brand) {
  const base = brand?.logo_height ?? DEFAULT_LOGO_HEIGHT;
  const minPx = Math.max(12, Math.round(base * 0.45));
  const cqi = Number(((base / 1080) * 100).toFixed(2));
  return `clamp(${minPx}px, ${cqi}cqi, ${base}px)`;
}

function buildLogoDataUri(brand) {
  if (!brand?.logoPath || !brand?.logoMime) return null;
  const buf = fs.readFileSync(brand.logoPath);
  return `data:${brand.logoMime};base64,${buf.toString("base64")}`;
}

function renderBrandLogoImg(brand, cls, logoSrc, fallbackAlt) {
  if (!brand?.logo || !logoSrc) return "";
  const alt = brand.name ? "" : fallbackAlt;
  return `<img class="${cls}" src="${escapeHtml(logoSrc)}" alt="${escapeHtml(alt)}" />`;
}

function renderHeaderHtml(spec, clsPrefix, options = {}) {
  if (!spec.brand) return "";
  const { slideIndex = "", isEmbed = false, logoSrc = null, headerId = "" } = options;
  const logoHtml = renderBrandLogoImg(
    spec.brand,
    `ds-${clsPrefix}-logo`,
    logoSrc,
    spec.title || spec.rawName,
  );
  const nameHtml = spec.brand.name
    ? `<span class="ds-${clsPrefix}-wordmark">${escapeHtml(spec.brand.name)}</span>`
    : "";
  if (!logoHtml && !nameHtml) return "";

  const indexHtml =
    slideIndex && spec.counter !== false
      ? `<span class="ds-${clsPrefix}-index">${escapeHtml(slideIndex)}</span>`
      : "";
  const tag = isEmbed ? "header" : "div";
  const idAttr = headerId ? ` id="${escapeHtml(headerId)}"` : "";
  return `<${tag}${idAttr} class="ds-${clsPrefix}-header"><div class="ds-${clsPrefix}-brand">${logoHtml}${nameHtml}</div>${indexHtml}</${tag}>`;
}

function resolveFooterParts(spec) {
  const left = spec.url || spec.footer || spec.source || "";
  let right = "";
  if (spec.date) {
    right = /^updated\b/i.test(spec.date) ? spec.date : `Updated ${spec.date}`;
  } else if ((spec.url || spec.footer) && spec.source && spec.source !== left) {
    right = spec.source;
  }
  return { left, right };
}

function renderFooterHtml(spec, clsPrefix, isEmbed = false) {
  const { left, right } = resolveFooterParts(spec);
  if (!left && !right) return "";
  const tag = isEmbed ? "footer" : "div";
  const leftHtml = left ? `<span class="ds-${clsPrefix}-footer-left">${escapeHtml(left)}</span>` : "<span></span>";
  const rightHtml = right ? `<span class="ds-${clsPrefix}-footer-right">${escapeHtml(right)}</span>` : "";
  return `<${tag} class="ds-${clsPrefix}-footer">${leftHtml}${rightHtml}</${tag}>`;
}

function computeRowMetrics(row) {
  const track = computeSingleTrackBar(row.before_value, row.after_value);
  const colBeforeRatio = Math.max(0.05, track.beforeRatio);
  const colAfterRatio = Math.max(0.05, track.fillRatio);
  const afterIsBetter = isAfterBetter(row.before_value, row.after_value, row.better);
  const beforeIsBetter = !afterIsBetter;
  const deltaText = formatPercentDelta(row.before_value, row.after_value);
  return {
    fillRatio: Number(track.fillRatio.toFixed(4)),
    beforeRatio: Number(track.beforeRatio.toFixed(4)),
    afterRatio: Number(track.fillRatio.toFixed(4)),
    colBeforeRatio: Number(colBeforeRatio.toFixed(4)),
    colAfterRatio: Number(colAfterRatio.toFixed(4)),
    showBeforeTick: track.showBeforeTick,
    afterIsBetter,
    beforeIsBetter,
    deltaText,
  };
}

function effectiveHeroCharCount(prefix, numStr, unit, isWordUnit) {
  const base = Array.from(String(prefix ?? "")).length + Array.from(String(numStr ?? "")).length;
  const unitLen = Array.from(String(unit ?? "")).length;
  return Math.max(2, base + (isWordUnit ? unitLen * 0.48 : unitLen));
}

function fitHeroFontSize(textOrChars, availWidth, targetMax, minSize = 96) {
  const chars =
    typeof textOrChars === "number"
      ? Math.max(2, textOrChars)
      : Math.max(2, Array.from(String(textOrChars)).length);
  // JetBrains Mono glyph advance is ~0.60em; at -0.04em tracking each glyph is ~0.56em.
  const fitted = Math.floor((availWidth * 0.94) / (chars * 0.57));
  return Math.max(minSize, Math.min(targetMax, fitted));
}

function fitKickerFontSize(text, availWidth, targetMax = 28, minSize = 22) {
  const chars = Math.max(4, Array.from(String(text ?? "")).length);
  // JetBrains Mono uppercase with 0.12em letter-spacing averages ~0.72em per char.
  const fitted = Math.floor((availWidth * 0.96) / (chars * 0.72));
  return Math.max(minSize, Math.min(targetMax, fitted));
}

function normalizeHeading(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function dedupeSectionHeading(candidateTitle, candidateKicker, cardTitle, specTitle, cardKicker) {
  const normTitle = normalizeHeading(candidateTitle);
  if (!normTitle) return "";
  const normCardTitle = normalizeHeading(cardTitle);
  const normSpecTitle = normalizeHeading(specTitle);
  const normCardKicker = normalizeHeading(cardKicker);

  if (normTitle === normCardTitle || (normSpecTitle && normTitle === normSpecTitle)) {
    const normCandKicker = normalizeHeading(candidateKicker);
    if (
      normCandKicker &&
      normCandKicker !== normCardKicker &&
      normCandKicker !== normCardTitle &&
      normCandKicker !== normSpecTitle
    ) {
      return candidateKicker.trim();
    }
    return "";
  }
  return candidateTitle.trim();
}

function renderTitleCard(scene, spec, size, logoSrc = null) {
  const isWide = size.key === "16:9";
  const brand = scene.data.brand || spec.brand;
  const brandName = brand?.name || "";
  const hasLogo = Boolean(brand?.logo && logoSrc);
  const baseWordmark = isWide ? 74 : 60;
  const maxWordmarkW = size.width * (hasLogo ? 0.56 : 0.72);
  const wordmarkSize = brandName
    ? Math.max(
        34,
        Math.min(
          baseWordmark,
          Math.floor(maxWordmarkW / Math.max(4, Array.from(brandName).length * 0.82)),
        ),
      )
    : baseWordmark;
  const introLogoHeight = resolveIntroLogoHeight(brand, size);
  const introLogoMaxW = Math.round(size.width * (brandName ? 0.4 : 0.68));
  const logoHtml = renderBrandLogoImg(brand, "ds-intro-logo", logoSrc, spec.title || spec.rawName);
  const nameHtml = brandName ? `<span class="ds-intro-wordmark">${escapeHtml(brandName)}</span>` : "";
  const lockupHtml = [logoHtml, nameHtml].filter(Boolean).join("\n          ");

  return applyTemplate("compositions/title-card.html", {
    COMP_ID: scene.id,
    DURATION: scene.duration,
    LOCKUP_GAP: isWide ? 34 : 26,
    INTRO_LOGO_HEIGHT: introLogoHeight,
    INTRO_LOGO_MAX_W: introLogoMaxW,
    WORDMARK_SIZE: wordmarkSize,
    BRAND_LOCKUP_HTML: lockupHtml,
    HAS_EXIT: scene.isLast ? "false" : "true",
  });
}

function renderBigNumber(scene, spec, size, isCardSet = false, logoSrc = null) {
  const d = scene.data;
  const layoutMode =
    scene.layout === "plain" ? "plain" : scene.layout === "pair" ? "pair" : "bars";
  const isPlain = layoutMode === "plain";
  const isWide = size.key === "16:9";
  const isPortrait = size.key === "4:5";
  const pad = layoutPadding(size);
  const innerWidth = size.width - pad.padX * 2;

  const countInfo = resolveBigNumberCount(d);
  const {
    decimals,
    startValue,
    direction,
    startFormatted,
    endFormatted: afterFormatted,
    beforeDisplay,
    afterDisplay,
    isWordUnit,
  } = countInfo;

  const startEffChars = effectiveHeroCharCount(d.prefix, startFormatted, d.unit, isWordUnit);
  const afterEffChars = effectiveHeroCharCount(d.prefix, afterFormatted, d.unit, isWordUnit);
  const longestEffChars = Math.max(startEffChars, afterEffChars);

  const mainGap = isPlain ? 0 : isWide ? 72 : isCardSet ? 56 : isPortrait ? 44 : 36;
  const heroAvailW =
    !isPlain && isWide ? Math.round((innerWidth - mainGap) * (1.08 / 2.08)) : innerWidth;
  // Generous hero scale: larger when plain has the whole stage.
  const targetHero = isPlain
    ? isWide
      ? 310
      : isPortrait
        ? 268
        : 260
    : isWide
      ? 268
      : isPortrait
        ? 236
        : 228;
  const numSize = fitHeroFontSize(longestEffChars, heroAvailW, targetHero, 96);

  const kickerText = d.kicker || d.title || spec.kicker || "KEY METRIC";
  const kickerSize = fitKickerFontSize(
    kickerText,
    heroAvailW,
    isWide ? 32 : 28,
    isCardSet ? 26 : 22,
  );
  const sentenceText = isPlain ? d.label || d.subtitle : d.subtitle || d.label;
  const deltaText = d.before !== null ? formatPercentDelta(d.before, d.after) : null;

  const track =
    d.before !== null
      ? computeSingleTrackBar(d.before, d.after)
      : { max: 1, fillRatio: d.after === 0 ? 0 : 1, beforeRatio: 0, showBeforeTick: false };
  const afterRatio = Number(Math.max(0.08, track.fillRatio).toFixed(4));
  const beforeRatio =
    d.before !== null ? Number(Math.max(0.08, track.beforeRatio).toFixed(4)) : 0;
  const afterIsBetter = isAfterBetter(d.before, d.after, d.better);

  const rowsConfig = [];
  let dataBlockHtml = "";
  let baselineHtml = "";
  let pairValSize = isWide ? 72 : 62;

  if (isPlain) {
    if (d.before !== null && beforeDisplay) {
      const baselineLine = `${d.before_label} ${beforeDisplay}`;
      baselineHtml = `<p id="${scene.id}-baseline" class="ds-bn-baseline">${escapeHtml(baselineLine)}</p>`;
    }
  } else if (layoutMode === "pair") {
    const pairChars = Math.max(
      Array.from(afterDisplay).length,
      beforeDisplay ? Array.from(beforeDisplay).length : 3,
    );
    const pairColW = isWide
      ? Math.round(((innerWidth - mainGap) * (1 / 2.08)) / 2 - 36)
      : Math.round(innerWidth / 2 - 44);
    pairValSize = Math.max(
      36,
      Math.min(isWide ? 78 : 66, Math.floor((pairColW * 0.92) / (pairChars * 0.6))),
    );

    const leftVal = beforeDisplay ?? `${d.prefix}${formatNumeric(0, decimals)}${d.unit}`;
    const leftRatio = d.before !== null ? beforeRatio : 0.08;
    const leftFillCls = d.before !== null && !afterIsBetter ? " is-accent" : "";
    const rightFillCls = afterIsBetter ? " is-accent" : "";

    const leftRowId = `${scene.id}-pair-0`;
    const leftFillId = `${scene.id}-pair-fill-0`;
    const rightRowId = `${scene.id}-pair-1`;
    const rightFillId = `${scene.id}-pair-fill-1`;

    rowsConfig.push({ rowId: leftRowId, fillId: leftFillId, ratio: leftRatio });
    rowsConfig.push({ rowId: rightRowId, fillId: rightFillId, ratio: afterRatio });

    const deltaStrip = deltaText
      ? `            <div id="${scene.id}-delta" class="ds-bn-delta-strip">
              <span class="ds-bn-delta-pill">${escapeHtml(deltaText)}</span>
              <span class="ds-bn-delta-note">${escapeHtml(d.before_label)} \u2192 ${escapeHtml(d.after_label)}</span>
            </div>`
      : "";

    dataBlockHtml = `            <div id="${scene.id}-data" class="ds-bn-data-col">
              <div class="ds-bn-pair-grid">
                <div id="${leftRowId}" class="ds-bn-pair-col">
                  <span class="ds-bn-pair-tag">${escapeHtml(d.before !== null ? d.before_label : "baseline")}</span>
                  <span class="ds-bn-pair-val${d.before !== null && !afterIsBetter ? "" : " is-muted"}">${escapeHtml(leftVal)}</span>
                  <div class="ds-bn-pair-bar-track" data-layout-ignore>
                    <div id="${leftFillId}" class="ds-bn-pair-bar-fill${leftFillCls}"></div>
                  </div>
                </div>
                <div id="${rightRowId}" class="ds-bn-pair-col">
                  <span class="ds-bn-pair-tag">${escapeHtml(d.after_label)}</span>
                  <span class="ds-bn-pair-val${afterIsBetter ? "" : " is-muted"}">${escapeHtml(afterDisplay)}</span>
                  <div class="ds-bn-pair-bar-track" data-layout-ignore>
                    <div id="${rightFillId}" class="ds-bn-pair-bar-fill${rightFillCls}"></div>
                  </div>
                </div>
              </div>
${deltaStrip}
            </div>`;
  } else {
    // Single-track horizontal bar layout (bars)
    const barsTrack =
      d.before !== null
        ? track
        : { max: 1, fillRatio: 1, beforeRatio: 0, showBeforeTick: false };

    const rowId = `${scene.id}-row-0`;
    const fillId = `${scene.id}-fill-0`;
    const tickId = barsTrack.showBeforeTick ? `${scene.id}-tick-0` : null;
    rowsConfig.push({
      rowId,
      fillId,
      tickId,
      ratio: Number(barsTrack.fillRatio.toFixed(4)),
    });

    const headLabel =
      d.before !== null
        ? `${d.before_label} \u2192 ${d.after_label}`
        : d.after_label !== "now"
          ? d.after_label
          : d.label;

    const beforeValCls = !afterIsBetter ? "ds-bn-st-accent" : "ds-bn-st-muted";
    const afterValCls = afterIsBetter ? "ds-bn-st-accent" : "ds-bn-st-muted";
    const headValsHtml =
      d.before !== null && beforeDisplay
        ? `<span class="${beforeValCls}">${escapeHtml(beforeDisplay)}</span>
                    <span class="ds-bn-st-muted">\u2192</span>
                    <span class="${afterValCls}">${escapeHtml(afterDisplay)}</span>`
        : `<span class="ds-bn-st-accent">${escapeHtml(afterDisplay)}</span>`;

    const tickHtml = tickId
      ? `<span id="${tickId}" class="ds-bn-st-tick" style="left: ${(barsTrack.beforeRatio * 100).toFixed(2)}%"></span>`
      : "";

    const deltaStrip = deltaText
      ? `              <div id="${scene.id}-delta" class="ds-bn-delta-strip">
                <span class="ds-bn-delta-pill">${escapeHtml(deltaText)}</span>
                <span class="ds-bn-delta-note">vs ${escapeHtml(d.before_label)}</span>
              </div>`
      : "";

    dataBlockHtml = `            <div id="${scene.id}-data" class="ds-bn-data-col">
              <div id="${rowId}" class="ds-bn-st-row">
                <div class="ds-bn-st-head">
                  <span class="ds-bn-st-label">${escapeHtml(headLabel)}</span>
                  <span class="ds-bn-st-vals">
                    ${headValsHtml}
                  </span>
                </div>
                <div class="ds-bn-st-track" data-layout-ignore>
                  <div id="${fillId}" class="ds-bn-st-fill"></div>
                  ${tickHtml}
                </div>
              </div>
${deltaStrip}
            </div>`;
  }

  const prefixHtml = d.prefix ? `<span class="ds-bn-affix">${escapeHtml(d.prefix)}</span>` : "";
  const unitText = isWordUnit ? d.unit.trim() : d.unit;
  const unitHtml = unitText
    ? `<span class="ds-bn-affix${isWordUnit ? " is-word-unit" : ""}">${escapeHtml(unitText)}</span>`
    : "";

  const config = {
    startValue,
    afterValue: d.after,
    direction,
    startFormatted,
    afterFormatted,
    decimals,
    rows: rowsConfig,
  };

  const timing = scene.timing ?? resolveSceneTiming(scene);

  return applyTemplate("compositions/big-number.html", {
    COMP_ID: scene.id,
    DURATION: scene.duration,
    HEADER_GAP: isCardSet ? 56 : 40,
    FOOTER_GAP: isCardSet ? 56 : 36,
    WORDMARK_SIZE: isWide ? 36 : 32,
    INDEX_SIZE: isWide ? 32 : 28,
    FOOTER_SIZE: isWide ? 32 : 28,
    MAIN_DISPLAY: !isPlain && isWide ? "grid" : "flex",
    MAIN_COLS: !isPlain && isWide ? "1.08fr 1fr" : "1fr",
    MAIN_JUSTIFY: isPlain || isWide || isCardSet ? "center" : "space-between",
    MAIN_ALIGN: !isPlain && isWide ? "center" : "stretch",
    MAIN_GAP: mainGap,
    MAIN_PAD_Y: isPlain || isWide ? 0 : isPortrait ? 24 : 8,
    HERO_GAP: isPlain ? (isPortrait ? 28 : 24) : isPortrait ? 24 : 18,
    KICKER_SIZE: kickerSize,
    NUM_SIZE: numSize,
    SENTENCE_SIZE: isPlain ? (isWide ? 40 : 36) : isWide ? 36 : 32,
    BASELINE_SIZE: isWide ? 34 : 30,
    DATA_GAP: layoutMode === "pair" ? (isPortrait ? 38 : 30) : isPortrait ? 38 : 30,
    RANK_SIZE: isWide ? 34 : 30,
    LABEL_SIZE: isWide ? 36 : 32,
    STACK_BAR_H: isWide ? 18 : 16,
    PAIR_VAL_SIZE: pairValSize,
    PAIR_BAR_H: isPortrait ? 26 : isWide ? 24 : 22,
    DELTA_SIZE: isWide ? 34 : 30,
    LOGO_HEIGHT: resolveHeaderLogoHeight(spec.brand, size),
    HEADER_HTML: renderHeaderHtml(spec, "bn", { slideIndex: scene.slideIndex, logoSrc }),
    KICKER: escapeHtml(kickerText),
    PREFIX_HTML: prefixHtml,
    INITIAL_DISPLAY: escapeHtml(startFormatted),
    UNIT_HTML: unitHtml,
    SENTENCE: escapeHtml(sentenceText),
    BASELINE_HTML: baselineHtml,
    DATA_BLOCK_HTML: dataBlockHtml,
    FOOTER_HTML: renderFooterHtml(spec, "bn"),
    HAS_EXIT: scene.isLast ? "false" : "true",
    CONFIG_JSON: safeJson(config),
    TIMING_JSON: safeJson(timing),
  });
}

function renderDelta(scene, spec, size, isCardSet = false, logoSrc = null) {
  const d = scene.data;
  const layoutMode = scene.layout === "columns" ? "columns" : "ranked";
  const isWide = size.key === "16:9";
  const isPortrait = size.key === "4:5";
  const pad = layoutPadding(size);
  const innerWidth = size.width - pad.padX * 2;
  const count = d.rows.length;
  const dense = count >= 4;
  const sideBySide = isWide && (layoutMode === "ranked" || count <= 4);

  const labelSize = isWide
    ? count >= 5
      ? 34
      : dense
        ? 36
        : 38
    : count >= 5
      ? 30
      : dense
        ? 32
        : 34;
  const valSize = isWide ? (count >= 5 ? 32 : 34) : count >= 5 ? 28 : 30;

  const rowsData = [];
  let maxValChars = 4;
  const computed = d.rows.map((row) => {
    const m = computeRowMetrics(row);
    maxValChars = Math.max(
      maxValChars,
      Array.from(row.before).length,
      Array.from(row.after).length,
    );
    rowsData.push({
      fillRatio: m.fillRatio,
      beforeRatio: m.colBeforeRatio,
      afterRatio: m.colAfterRatio,
    });
    return { row, m };
  });

  const legendHtml =
    layoutMode === "columns"
      ? `<div class="ds-dl-legend">
              <span class="ds-dl-legend-item"><span class="ds-dl-legend-swatch" data-layout-ignore></span><span>Baseline</span></span>
              <span class="ds-dl-legend-item"><span class="ds-dl-legend-swatch is-accent" data-layout-ignore></span><span>Better side</span></span>
            </div>`
      : `<div class="ds-dl-legend">
              <span class="ds-dl-legend-item"><span class="ds-dl-legend-swatch" data-layout-ignore></span><span>Before</span></span>
              <span class="ds-dl-legend-item"><span class="ds-dl-legend-swatch is-accent" data-layout-ignore></span><span>After</span></span>
            </div>`;

  let dataHtml = "";
  const colGap = count >= 4 ? 20 : 28;
  const plotHeight = isPortrait ? 500 : isWide ? 440 : dense ? 320 : 390;
  const mainColGap = sideBySide ? 64 : 0;

  if (layoutMode === "columns") {
    const chartAvailW = sideBySide ? Math.round((innerWidth - mainColGap) * (1.48 / 2.2)) : innerWidth;
    const groupW = (chartAvailW - colGap * Math.max(0, count - 1)) / Math.max(1, count);
    const subColW = (groupW - 18) / 2;
    const showValAboveBars = maxValChars * (valSize * 0.62) <= subColW;

    const groupsHtml = computed
      .map(({ row, m }, idx) => {
        const beforeCls = m.beforeIsBetter ? " is-better" : "";
        const afterCls = m.afterIsBetter ? " is-better" : "";
        const beforeTop = showValAboveBars
          ? `<span class="ds-dl-col-val${beforeCls}">${escapeHtml(row.before)}</span>`
          : "";
        const afterTop = showValAboveBars
          ? `<span class="ds-dl-col-val${afterCls}">${escapeHtml(row.after)}</span>`
          : "";

        const metaValsHtml = showValAboveBars
          ? m.deltaText
            ? `<span class="ds-dl-col-delta">${escapeHtml(m.deltaText)}</span>`
            : ""
          : `<div class="ds-dl-col-vals">
                  <span class="${m.beforeIsBetter ? "ds-dl-val-better" : "ds-dl-val-muted"}">${escapeHtml(row.before)}</span>
                  <span class="ds-dl-val-muted">\u2192</span>
                  <span class="${m.afterIsBetter ? "ds-dl-val-better" : "ds-dl-val-muted"}">${escapeHtml(row.after)}</span>
                </div>`;

        return `              <div id="${scene.id}-row-${idx}" class="ds-dl-col-group">
                <div class="ds-dl-col-plot">
                  <div class="ds-dl-col-bar-wrap">
                    ${beforeTop}
                    <div class="ds-dl-col-bar-area" data-layout-ignore>
                      <div id="${scene.id}-before-fill-${idx}" class="ds-dl-col-fill${beforeCls}"></div>
                    </div>
                  </div>
                  <div class="ds-dl-col-bar-wrap">
                    ${afterTop}
                    <div class="ds-dl-col-bar-area" data-layout-ignore>
                      <div id="${scene.id}-after-fill-${idx}" class="ds-dl-col-fill${afterCls}"></div>
                    </div>
                  </div>
                </div>
                <div class="ds-dl-col-meta">
                  <span class="ds-dl-col-label">${escapeHtml(row.label)}</span>
                  ${metaValsHtml}
                </div>
              </div>`;
      })
      .join("\n");

    dataHtml = `          <div class="ds-dl-cols-wrap">
            <div class="ds-dl-cols-grid">
${groupsHtml}
            </div>
          </div>`;
  } else {
    // Single-track horizontal comparison rows
    const rowsHtml = computed
      .map(({ row, m }, idx) => {
        const rank = String(idx + 1).padStart(2, "0");
        const beforeValCls = m.beforeIsBetter ? "ds-dl-val-better" : "ds-dl-val-muted";
        const afterValCls = m.afterIsBetter ? "ds-dl-val-better" : "ds-dl-val-muted";
        const tickHtml = m.showBeforeTick
          ? `<span id="${scene.id}-tick-${idx}" class="ds-dl-tick" style="left: ${(m.beforeRatio * 100).toFixed(2)}%"></span>`
          : "";

        return `            <div id="${scene.id}-row-${idx}" class="ds-dl-row">
              <span class="ds-dl-rank">${rank}</span>
              <div class="ds-dl-row-body">
                <div class="ds-dl-row-head">
                  <span class="ds-dl-row-label">${escapeHtml(row.label)}</span>
                  <span class="ds-dl-row-vals">
                    <span class="${beforeValCls}">${escapeHtml(row.before)}</span>
                    <span class="ds-dl-val-muted">\u2192</span>
                    <span class="${afterValCls}">${escapeHtml(row.after)}</span>
                  </span>
                </div>
                <div class="ds-dl-track" data-layout-ignore>
                  <div id="${scene.id}-fill-${idx}" class="ds-dl-fill"></div>
                  ${tickHtml}
                </div>
              </div>
            </div>`;
      })
      .join("\n");

    dataHtml = `          <div class="ds-dl-rows">
${rowsHtml}
          </div>`;
  }

  const kickerText = d.kicker || spec.kicker || "BEFORE & AFTER";
  const kickerSize = fitKickerFontSize(
    kickerText,
    innerWidth,
    isWide ? 32 : 28,
    isCardSet ? 26 : 22,
  );
  const kickerTopHtml = sideBySide
    ? `<div id="${scene.id}-kicker-top" class="ds-dl-kicker is-full">${escapeHtml(kickerText)}</div>`
    : "";
  const kickerInlineHtml = sideBySide
    ? ""
    : `<div class="ds-dl-kicker">${escapeHtml(kickerText)}</div>`;
  const subtitleHtml = d.subtitle
    ? `<p class="ds-dl-subtitle">${escapeHtml(d.subtitle)}</p>`
    : "";

  const barHeight = isWide ? 18 : 16;
  const timing = scene.timing ?? resolveSceneTiming(scene);

  return applyTemplate("compositions/delta.html", {
    COMP_ID: scene.id,
    DURATION: scene.duration,
    HEADER_GAP: isCardSet ? 56 : 40,
    FOOTER_GAP: isCardSet ? 56 : 36,
    WORDMARK_SIZE: isWide ? 36 : 32,
    INDEX_SIZE: isWide ? 32 : 28,
    FOOTER_SIZE: isWide ? 32 : 28,
    MAIN_DISPLAY: sideBySide ? "grid" : "flex",
    MAIN_COLS: sideBySide ? (layoutMode === "columns" ? "0.72fr 1.48fr" : "0.78fr 1.32fr") : "1fr",
    MAIN_JUSTIFY: sideBySide || isCardSet ? "center" : "space-between",
    MAIN_ALIGN: sideBySide ? "start" : "stretch",
    MAIN_ROW_GAP: sideBySide ? 24 : isCardSet ? 56 : dense ? 28 : isPortrait ? 42 : 34,
    MAIN_COL_GAP: mainColGap,
    MAIN_PAD_Y: sideBySide || isCardSet ? 0 : isPortrait ? 16 : 6,
    KICKER_SIZE: kickerSize,
    TITLE_SIZE: isWide ? 62 : dense ? 50 : 58,
    SUBTITLE_SIZE: isWide ? 34 : 30,
    LEGEND_SIZE: isWide ? 32 : 28,
    ROWS_FLEX: sideBySide || isCardSet ? "0 0 auto" : "1 0 auto",
    ROWS_JUSTIFY: sideBySide || isCardSet ? "center" : count <= 2 ? "space-evenly" : "space-between",
    ROW_GAP: isCardSet
      ? count >= 5
        ? 26
        : dense
          ? 34
          : 44
      : sideBySide
        ? dense
          ? 26
          : 42
        : count >= 5
          ? 20
          : dense
            ? 24
            : 34,
    ROWS_PAD_Y: sideBySide || isCardSet ? 0 : count <= 3 ? 12 : 4,
    RANK_SIZE: isWide ? 34 : 30,
    LABEL_SIZE: labelSize,
    VAL_SIZE: valSize,
    BAR_HEIGHT: barHeight,
    COL_COUNT: count,
    COL_GAP: colGap,
    PLOT_HEIGHT: plotHeight,
    LOGO_HEIGHT: resolveHeaderLogoHeight(spec.brand, size),
    HEADER_HTML: renderHeaderHtml(spec, "dl", { slideIndex: scene.slideIndex, logoSrc }),
    KICKER_TOP_HTML: kickerTopHtml,
    KICKER_INLINE_HTML: kickerInlineHtml,
    TITLE: escapeHtml(d.title),
    SUBTITLE_HTML: subtitleHtml,
    LEGEND_TOP_HTML: legendHtml,
    DATA_HTML: dataHtml,
    FOOTER_HTML: renderFooterHtml(spec, "dl"),
    HAS_EXIT: scene.isLast ? "false" : "true",
    LAYOUT_MODE: layoutMode,
    ROWS_JSON: safeJson(rowsData),
    TIMING_JSON: safeJson(timing),
  });
}

function renderListStatBlockHtml(stat, clsPrefix, idAttr = "", hasDivider = false) {
  const c = resolveBigNumberCount(stat);
  const unitText = c.isWordUnit ? stat.unit.trim() : stat.unit;
  const unitHtml = unitText
    ? `<span class="${clsPrefix}-stat-unit${c.isWordUnit ? " is-word-unit" : ""}">${escapeHtml(unitText)}</span>`
    : "";
  const valueHtml =
    stat.before !== null
      ? `<span class="${clsPrefix}-stat-before">${escapeHtml(`${stat.prefix}${c.startFormatted}`)}</span><span class="${clsPrefix}-stat-arrow">\u2192</span><span class="${clsPrefix}-stat-after">${escapeHtml(`${stat.prefix}${c.endFormatted}`)}${unitHtml}</span>`
      : `<span class="${clsPrefix}-stat-after">${escapeHtml(`${stat.prefix}${c.endFormatted}`)}${unitHtml}</span>`;

  const dividerCls = hasDivider ? " has-divider" : "";
  const effChars =
    (stat.before !== null ? Array.from(`${stat.prefix}${c.startFormatted}`).length + 3 : 0) +
    Array.from(`${stat.prefix}${c.endFormatted}`).length +
    (c.isWordUnit ? Array.from(stat.unit).length * 0.65 : Array.from(stat.unit).length);

  return {
    effChars: Math.max(4, effChars),
    html: `<div${idAttr} class="${clsPrefix}-stat-block${dividerCls}">
              <div class="${clsPrefix}-stat-value">${valueHtml}</div>
              <p class="${clsPrefix}-stat-label">${escapeHtml(stat.label)}</p>
            </div>`,
  };
}

function renderList(scene, spec, size, isCardSet = false, logoSrc = null) {
  const d = scene.data;
  const layoutMode = scene.layout === "grid" ? "grid" : "rows";
  const isRanked = d.ranked === true;
  const hasStat = Boolean(d.stat);
  const isWide = size.key === "16:9";
  const isPortrait = size.key === "4:5";
  const pad = layoutPadding(size);
  const innerWidth = size.width - pad.padX * 2;
  const count = d.items.length;
  const dense = count >= 5;

  const itemSize = isWide
    ? count >= 6
      ? 32
      : dense
        ? 34
        : 36
    : count >= 6
      ? 28
      : dense
        ? 30
        : 32;
  const detailSize = isWide ? (count >= 6 ? 28 : 30) : count >= 6 ? 26 : 28;

  let itemsListHtml = "";
  if (layoutMode === "grid") {
    const itemsHtml = d.items
      .map((item, idx) => {
        const num = String(idx + 1).padStart(2, "0");
        const leadCls = isRanked && idx === 0 ? " is-lead" : "";
        const detailHtml = item.detail
          ? `<span class="ds-ls-grid-detail">${escapeHtml(item.detail)}</span>`
          : "";
        return `            <div id="${scene.id}-item-${idx}" class="ds-ls-grid-item${leadCls}">
              <span id="${scene.id}-fill-${idx}" class="ds-ls-grid-stub" data-layout-ignore></span>
              <div class="ds-ls-grid-top">
                <span class="ds-ls-grid-num">${num}</span>
              </div>
              <div class="ds-ls-grid-label">${escapeHtml(item.label)}</div>
              ${detailHtml}
            </div>`;
      })
      .join("\n");

    itemsListHtml = `          <div class="ds-ls-grid">
${itemsHtml}
          </div>`;
  } else {
    const itemsHtml = d.items
      .map((item, idx) => {
        const num = String(idx + 1).padStart(2, "0");
        const detailHtml = item.detail
          ? `<span class="ds-ls-detail">${escapeHtml(item.detail)}</span>`
          : "";

        if (isRanked && idx === 0) {
          return `            <div id="${scene.id}-item-${idx}" class="ds-ls-row">
              <span class="ds-ls-num">${num}</span>
              <div id="${scene.id}-fill-${idx}" class="ds-ls-bar-cell is-lead">
                <div class="ds-ls-copy">
                  <span class="ds-ls-label">${escapeHtml(item.label)}</span>
                  ${detailHtml}
                </div>
              </div>
            </div>`;
        }

        return `            <div id="${scene.id}-item-${idx}" class="ds-ls-row">
              <span class="ds-ls-num">${num}</span>
              <div class="ds-ls-bar-cell">
                <span id="${scene.id}-fill-${idx}" class="ds-ls-bar-stub" data-layout-ignore></span>
                <div class="ds-ls-copy">
                  <span class="ds-ls-label">${escapeHtml(item.label)}</span>
                  ${detailHtml}
                </div>
              </div>
            </div>`;
      })
      .join("\n");

    itemsListHtml = `          <div class="ds-ls-rows">
${itemsHtml}
          </div>`;
  }

  let kickerTopHtml = "";
  let introHtml = "";
  let itemsBlockHtml = itemsListHtml;
  let kickerSize = isWide ? 30 : 28;
  let statValueSize = isWide ? 76 : 72;

  if (hasStat) {
    const statAvailW = isWide ? Math.round((innerWidth - 72) * (0.82 / 2.0)) : innerWidth;
    const statRendered = renderListStatBlockHtml(d.stat, "ds-ls", ` id="${scene.id}-intro"`, !isWide);
    statValueSize = fitHeroFontSize(statRendered.effChars, statAvailW, isWide ? 80 : 74, 44);
    introHtml = statRendered.html;

    const sectionKickerText = d.kicker || d.title || "";
    const listAvailW = isWide ? Math.round((innerWidth - 72) * (1.18 / 2.0)) : innerWidth;
    kickerSize = fitKickerFontSize(
      sectionKickerText || "ITEMS",
      listAvailW,
      isWide ? 30 : 28,
      isCardSet ? 26 : 22,
    );
    const sectionKickerHtml = sectionKickerText
      ? `            <div id="${scene.id}-section-kicker" class="ds-ls-section-kicker">${escapeHtml(sectionKickerText)}</div>\n`
      : "";
    itemsBlockHtml = `          <div class="ds-ls-section">
${sectionKickerHtml}${itemsListHtml}
          </div>`;
  } else {
    const showCountHero =
      isWide || (isPortrait && count <= 5) || (!isPortrait && !isWide && count <= 4);
    const countHeroStr = String(count).padStart(2, "0");
    const countHeroHtml = showCountHero
      ? `<div class="ds-ls-count-hero">${escapeHtml(countHeroStr)}</div>`
      : "";
    const kickerText = d.kicker || spec.kicker || "HIGHLIGHTS";
    kickerSize = fitKickerFontSize(
      kickerText,
      innerWidth,
      isWide ? 32 : 28,
      isCardSet ? 26 : 22,
    );
    kickerTopHtml = isWide
      ? `<div id="${scene.id}-kicker-top" class="ds-ls-kicker is-full">${escapeHtml(kickerText)}</div>`
      : "";
    const kickerInlineHtml = isWide
      ? ""
      : `<div class="ds-ls-kicker">${escapeHtml(kickerText)}</div>`;
    const subtitleHtml = d.subtitle
      ? `<p class="ds-ls-subtitle">${escapeHtml(d.subtitle)}</p>`
      : "";

    introHtml = `<div id="${scene.id}-intro" class="ds-ls-intro-col">
              ${kickerInlineHtml}
              ${countHeroHtml}
              <h2 class="ds-ls-title">${escapeHtml(d.title)}</h2>
              ${subtitleHtml}
            </div>`;
  }

  const timing = scene.timing ?? resolveSceneTiming(scene);

  return applyTemplate("compositions/list.html", {
    COMP_ID: scene.id,
    DURATION: scene.duration,
    HEADER_GAP: isCardSet ? 56 : 40,
    FOOTER_GAP: isCardSet ? 56 : 36,
    WORDMARK_SIZE: isWide ? 36 : 32,
    INDEX_SIZE: isWide ? 32 : 28,
    FOOTER_SIZE: isWide ? 32 : 28,
    MAIN_DISPLAY: isWide ? "grid" : "flex",
    MAIN_COLS: isWide ? (hasStat ? "0.82fr 1.18fr" : "0.72fr 1.28fr") : "1fr",
    MAIN_JUSTIFY: isWide || isCardSet || hasStat ? "center" : "space-between",
    MAIN_ALIGN: isWide ? (hasStat ? "center" : "start") : "stretch",
    MAIN_ROW_GAP: isWide ? 24 : hasStat || isCardSet ? 56 : dense ? 26 : isPortrait ? 38 : 30,
    MAIN_COL_GAP: isWide ? (hasStat ? 72 : 64) : 0,
    MAIN_PAD_Y: isWide || isCardSet || hasStat ? 0 : isPortrait ? 12 : 4,
    KICKER_SIZE: kickerSize,
    COUNT_HERO_SIZE: isWide ? 268 : isPortrait ? 220 : 210,
    TITLE_SIZE: isWide ? 58 : dense ? 48 : 54,
    SUBTITLE_SIZE: isWide ? 34 : 30,
    STAT_VALUE_SIZE: statValueSize,
    STAT_LABEL_SIZE: isWide ? 34 : 32,
    ROWS_FLEX: isWide || isCardSet || hasStat ? "0 0 auto" : "1 0 auto",
    ROWS_JUSTIFY: isWide || isCardSet || hasStat ? "center" : count <= 3 ? "space-evenly" : "space-between",
    ROW_GAP: isWide ? (count >= 6 ? 16 : dense ? 20 : 24) : count >= 6 ? 14 : dense ? 18 : 22,
    ROWS_PAD_Y: isWide || isCardSet || hasStat ? 0 : count <= 3 ? 12 : 4,
    RANK_SIZE: isWide ? 32 : 28,
    ROW_MIN_H: isWide ? (count >= 6 ? 68 : dense ? 76 : 84) : count >= 6 ? 60 : dense ? 70 : 76,
    ROW_PAD_Y: count >= 6 ? 8 : dense ? 10 : 12,
    ITEM_SIZE: itemSize,
    DETAIL_SIZE: detailSize,
    GRID_ROW_GAP: dense ? 22 : 28,
    GRID_COL_GAP: 36,
    GRID_ITEM_SIZE: itemSize,
    LOGO_HEIGHT: resolveHeaderLogoHeight(spec.brand, size),
    HEADER_HTML: renderHeaderHtml(spec, "ls", { slideIndex: scene.slideIndex, logoSrc }),
    KICKER_TOP_HTML: kickerTopHtml,
    INTRO_HTML: introHtml,
    ITEMS_BLOCK_HTML: itemsBlockHtml,
    FOOTER_HTML: renderFooterHtml(spec, "ls"),
    HAS_EXIT: scene.isLast ? "false" : "true",
    LAYOUT_MODE: layoutMode,
    IS_RANKED: isRanked ? "true" : "false",
    ITEM_COUNT: count,
    TIMING_JSON: safeJson(timing),
  });
}

function buildSummaryData(spec, size, layouts, idPrefix, isEmbed) {
  const isWide = size.key === "16:9";
  const isPortrait = size.key === "4:5";
  const p = isEmbed ? "ds-embed" : "ds-sm";

  const heroSlides = spec.slides.filter((s) => s.type === "big-number");
  const deltaSlides = spec.slides.filter((s) => s.type === "delta");
  const listSlides = spec.slides.filter((s) => s.type === "list");

  const deltaRows = [];
  for (const ds of deltaSlides) {
    for (const row of ds.rows) {
      deltaRows.push({ groupTitle: ds.title, ...row });
    }
  }

  const listItems = [];
  let listTitle = "Highlights";
  let listKicker = "";
  let listRanked = false;
  for (const ls of listSlides) {
    if (ls.title) listTitle = ls.title;
    if (ls.kicker) listKicker = ls.kicker;
    if (ls.ranked) listRanked = true;
    for (const item of ls.items) {
      listItems.push(item);
    }
  }

  // If the spec only has big-number slides, synthesize comparison rows so the data column is never empty.
  const syntheticDeltaRows = [];
  if (deltaRows.length === 0 && listItems.length === 0 && heroSlides.length > 0) {
    for (const hs of heroSlides) {
      if (hs.before !== null) {
        const c = resolveBigNumberCount(hs);
        syntheticDeltaRows.push({
          label: hs.label,
          before: c.beforeDisplay,
          after: c.afterDisplay,
          before_value: hs.before,
          after_value: hs.after,
          better: hs.better,
        });
      }
    }
  }

  const effectiveDeltaRows = deltaRows.length > 0 ? deltaRows : syntheticDeltaRows;
  const hasDelta = effectiveDeltaRows.length > 0;
  const hasList = listItems.length > 0;
  const summaryLayout = layouts?.summary ?? "ranked";
  const useDeltaCols = summaryLayout === "columns" && hasDelta && effectiveDeltaRows.length <= 4;
  const listInGrid =
    hasList &&
    ((layouts?.byType?.list === "grid" && !hasDelta) ||
      (hasDelta && listItems.length >= 4 && !isPortrait && !isWide));

  // Hero column
  const firstHero = heroSlides[0] ?? null;
  const kickerText =
    spec.kicker ||
    firstHero?.kicker ||
    firstHero?.title ||
    spec.slides[0]?.kicker ||
    spec.rawName.replace(/[-_]+/g, " ");

  const displayedCardTitle = !firstHero
    ? spec.title || spec.slides[0]?.title || spec.rawName
    : spec.title || "";

  let heroTextForSizing = "";
  let heroCharsForSizing = 0;
  let heroHtml = "";
  const substats = [];

  if (firstHero) {
    const countInfo = resolveBigNumberCount(firstHero);
    heroTextForSizing = countInfo.afterDisplay;
    heroCharsForSizing = effectiveHeroCharCount(
      firstHero.prefix,
      countInfo.endFormatted,
      firstHero.unit,
      countInfo.isWordUnit,
    );

    if (firstHero.before !== null && (deltaRows.length > 0 || listItems.length > 0)) {
      const pct = formatPercentDelta(firstHero.before, firstHero.after);
      substats.push({
        label: firstHero.before_label,
        val: pct ? `${countInfo.beforeDisplay} (${pct})` : countInfo.beforeDisplay,
      });
    }

    for (let i = 1; i < heroSlides.length; i += 1) {
      const hs = heroSlides[i];
      const c = resolveBigNumberCount(hs);
      if (hs.before !== null) {
        const pct = formatPercentDelta(hs.before, hs.after);
        substats.push({
          label: hs.label,
          val: `${hs.prefix}${c.startFormatted} \u2192 ${c.afterDisplay}${pct ? ` (${pct})` : ""}`,
        });
      } else {
        substats.push({
          label: hs.label,
          val: c.afterDisplay,
        });
      }
    }

    for (const ls of listSlides) {
      if (!ls.stat) continue;
      const c = resolveBigNumberCount(ls.stat);
      if (ls.stat.before !== null) {
        substats.push({
          label: ls.stat.label,
          val: `${ls.stat.prefix}${c.startFormatted} \u2192 ${c.afterDisplay}`,
        });
      } else {
        substats.push({
          label: ls.stat.label,
          val: c.afterDisplay,
        });
      }
    }

    const sentence = spec.subtitle || firstHero.subtitle || firstHero.label;
    const substatsHtml =
      substats.length > 0
        ? `\n            <div class="${p}-substats">\n${substats
            .map(
              (st) =>
                `              <span class="${p}-substat"><span>${escapeHtml(st.label)}</span><span class="${p}-substat-val">${escapeHtml(st.val)}</span></span>`,
            )
            .join("\n")}\n            </div>`
        : "";

    const unitText = countInfo.isWordUnit ? firstHero.unit.trim() : firstHero.unit;
    const unitHtml = unitText
      ? `<span class="${p}-unit${countInfo.isWordUnit ? " is-word-unit" : ""}">${escapeHtml(unitText)}</span>`
      : "";
    const heroNumInner = `${escapeHtml(firstHero.prefix)}${escapeHtml(countInfo.endFormatted)}${unitHtml}`;

    heroHtml = `            <div class="${p}-kicker">${escapeHtml(kickerText)}</div>
            <div class="${p}-hero-num">${heroNumInner}</div>
            <p class="${p}-sentence">${escapeHtml(sentence)}</p>${substatsHtml}`;
  } else {
    const titleText = displayedCardTitle;
    const sentence = spec.subtitle || spec.slides[0]?.subtitle || "";
    const sentenceHtml = sentence
      ? `\n            <p class="${p}-sentence">${escapeHtml(sentence)}</p>`
      : "";
    const countHero =
      hasList && !hasDelta && (isWide || isPortrait)
        ? `\n            <div class="${p}-hero-num">${escapeHtml(String(listItems.length).padStart(2, "0"))}</div>`
        : "";
    if (countHero) {
      heroTextForSizing = String(listItems.length).padStart(2, "0");
      heroCharsForSizing = heroTextForSizing.length;
    }

    heroHtml = `            <div class="${p}-kicker">${escapeHtml(kickerText)}</div>${countHero}
            <h1 class="${p}-hero-title">${escapeHtml(titleText)}</h1>${sentenceHtml}`;
  }

  // Data column
  const bars = [];
  let blockIdx = 0;
  const dataBlocks = [];

  if (hasDelta) {
    const rawDeltaTitle =
      deltaSlides.length === 1
        ? deltaSlides[0].title
        : deltaSlides.length > 1
          ? "Before & after"
          : "";
    const deltaTitle = dedupeSectionHeading(
      rawDeltaTitle,
      deltaSlides.length === 1 ? deltaSlides[0].kicker : "",
      displayedCardTitle,
      spec.title,
      kickerText,
    );
    const blockIdAttr = isEmbed ? "" : ` id="${idPrefix}-block-${blockIdx}"`;
    blockIdx += 1;

    if (useDeltaCols) {
      let maxValChars = 4;
      const metrics = effectiveDeltaRows.map((row) => {
        maxValChars = Math.max(
          maxValChars,
          Array.from(row.before).length,
          Array.from(row.after).length,
        );
        return { row, m: computeRowMetrics(row) };
      });
      const pad = layoutPadding(size);
      const innerW = size.width - pad.padX * 2;
      const colAreaW = isWide ? Math.round((innerW - 60) * 0.56) : innerW;
      const groupW = (colAreaW - 20 * Math.max(0, metrics.length - 1)) / Math.max(1, metrics.length);
      const subColW = (groupW - 18) / 2;
      const colValFont = isWide ? 32 : 28;
      const showAbove = !isEmbed && maxValChars * (colValFont * 0.62) <= subColW;

      const colsHtml = metrics
        .map(({ row, m }, idx) => {
          const bId = `${idPrefix}-sbar-b-${idx}`;
          const aId = `${idPrefix}-sbar-a-${idx}`;
          if (!isEmbed) {
            bars.push({ id: bId, ratio: m.colBeforeRatio, axis: "y", clipReveal: false });
            bars.push({ id: aId, ratio: m.colAfterRatio, axis: "y", clipReveal: false });
          }

          const bFillAttr = isEmbed
            ? `style="height: ${(m.colBeforeRatio * 100).toFixed(1)}%"`
            : `id="${bId}"`;
          const aFillAttr = isEmbed
            ? `style="height: ${(m.colAfterRatio * 100).toFixed(1)}%"`
            : `id="${aId}"`;
          const bCls = m.beforeIsBetter ? " is-better" : "";
          const aCls = m.afterIsBetter ? " is-better" : "";

          const bTop = showAbove
            ? `<span class="${p}-col-val${bCls}">${escapeHtml(row.before)}</span>`
            : "";
          const aTop = showAbove
            ? `<span class="${p}-col-val${aCls}">${escapeHtml(row.after)}</span>`
            : "";
          const belowVals = showAbove
            ? ""
            : `<div class="${p}-col-vals">
                    <span class="${m.beforeIsBetter ? `${p}-better` : `${p}-muted`}">${escapeHtml(row.before)}</span>
                    <span class="${p}-muted">\u2192</span>
                    <span class="${m.afterIsBetter ? `${p}-better` : `${p}-muted`}">${escapeHtml(row.after)}</span>
                  </div>`;

          return `              <div class="${p}-col-group">
                <div class="${p}-col-plot">
                  <div class="${p}-col-bar-wrap">
                    ${bTop}
                    <div class="${p}-col-area" data-layout-ignore>
                      <div ${bFillAttr} class="${p}-col-fill${bCls}"></div>
                    </div>
                  </div>
                  <div class="${p}-col-bar-wrap">
                    ${aTop}
                    <div class="${p}-col-area" data-layout-ignore>
                      <div ${aFillAttr} class="${p}-col-fill${aCls}"></div>
                    </div>
                  </div>
                </div>
                <span class="${p}-col-label">${escapeHtml(row.label)}</span>
                ${belowVals}
              </div>`;
        })
        .join("\n");

      const secLabel = deltaTitle ? `            <div class="${p}-sec-label">${escapeHtml(deltaTitle)}</div>\n` : "";
      dataBlocks.push(
        `          <div${blockIdAttr} class="${p}-deltas">\n${secLabel}            <div class="${p}-cols-grid">\n${colsHtml}\n            </div>\n          </div>`,
      );
    } else {
      const rowsHtml = effectiveDeltaRows
        .map((row, idx) => {
          const rank = String(idx + 1).padStart(2, "0");
          const m = computeRowMetrics(row);
          const fillId = `${idPrefix}-sbar-${idx}`;
          const tickId = m.showBeforeTick ? `${idPrefix}-stick-${idx}` : null;

          if (!isEmbed) {
            bars.push({ id: fillId, tickId, ratio: m.fillRatio, axis: "x", clipReveal: false });
          }

          const fillAttr = isEmbed
            ? `style="width: ${(m.fillRatio * 100).toFixed(2)}%"`
            : `id="${fillId}"`;
          const tickHtml = m.showBeforeTick
            ? `<span${isEmbed ? "" : ` id="${tickId}"`} class="${p}-single-tick" style="left: ${(m.beforeRatio * 100).toFixed(2)}%"></span>`
            : "";

          return `              <div class="${p}-delta-row">
                <span class="${p}-rank">${rank}</span>
                <div class="${p}-delta-body">
                  <div class="${p}-delta-head">
                    <span class="${p}-delta-label">${escapeHtml(row.label)}</span>
                    <span class="${p}-delta-vals">
                      <span class="${m.beforeIsBetter ? `${p}-better` : `${p}-muted`}">${escapeHtml(row.before)}</span>
                      <span class="${p}-muted">\u2192</span>
                      <span class="${m.afterIsBetter ? `${p}-better` : `${p}-muted`}">${escapeHtml(row.after)}</span>
                    </span>
                  </div>
                  <div class="${p}-single-track" data-layout-ignore>
                    <div ${fillAttr} class="${p}-single-fill"></div>
                    ${tickHtml}
                  </div>
                </div>
              </div>`;
        })
        .join("\n");

      const secLabel = deltaTitle ? `            <div class="${p}-sec-label">${escapeHtml(deltaTitle)}</div>\n` : "";
      dataBlocks.push(
        `          <div${blockIdAttr} class="${p}-deltas">\n${secLabel}${rowsHtml}\n          </div>`,
      );
    }
  }

  if (hasList) {
    const blockIdAttr = isEmbed ? "" : ` id="${idPrefix}-block-${blockIdx}"`;
    blockIdx += 1;

    const itemsHtml = listItems
      .map((item, idx) => {
        const num = String(idx + 1).padStart(2, "0");
        const detailHtml = item.detail
          ? `<span class="${p}-list-detail">${escapeHtml(item.detail)}</span>`
          : "";

        if (listRanked && idx === 0) {
          const fillId = `${idPrefix}-lbar-${idx}`;
          if (!isEmbed) {
            bars.push({ id: fillId, ratio: 1, axis: "x", clipReveal: true });
          }
          const cellIdAttr = isEmbed ? "" : ` id="${fillId}"`;
          return `              <div class="${p}-list-row">
                <span class="${p}-list-num">${num}</span>
                <div${cellIdAttr} class="${p}-list-cell is-lead">
                  <div class="${p}-list-copy">
                    <span class="${p}-list-text">${escapeHtml(item.label)}</span>
                    ${detailHtml}
                  </div>
                </div>
              </div>`;
        }

        const stubId = `${idPrefix}-lbar-${idx}`;
        if (!isEmbed) {
          bars.push({ id: stubId, ratio: 1, axis: "y", clipReveal: false });
        }
        const stubIdAttr = isEmbed ? "" : ` id="${stubId}"`;
        return `              <div class="${p}-list-row">
                <span class="${p}-list-num">${num}</span>
                <div class="${p}-list-cell">
                  <span${stubIdAttr} class="${p}-list-stub" data-layout-ignore></span>
                  <div class="${p}-list-copy">
                    <span class="${p}-list-text">${escapeHtml(item.label)}</span>
                    ${detailHtml}
                  </div>
                </div>
              </div>`;
      })
      .join("\n");

    const listSectionHeading = hasDelta
      ? dedupeSectionHeading(listTitle, listKicker, displayedCardTitle, spec.title, kickerText)
      : "";
    const secLabel = listSectionHeading
      ? `            <div class="${p}-sec-label">${escapeHtml(listSectionHeading)}</div>\n`
      : "";
    dataBlocks.push(
      `          <div${blockIdAttr} class="${p}-deltas">\n${secLabel}            <div class="${p}-list">\n${itemsHtml}\n            </div>\n          </div>`,
    );
  }

  // Fallback when a single big-number slide has no before/delta/list
  if (dataBlocks.length === 0 && firstHero) {
    const blockIdAttr = isEmbed ? "" : ` id="${idPrefix}-block-${blockIdx}"`;
    blockIdx += 1;
    const fillId = `${idPrefix}-lbar-0`;
    if (!isEmbed) {
      bars.push({ id: fillId, ratio: 1, axis: "x", clipReveal: true });
    }
    const cellIdAttr = isEmbed ? "" : ` id="${fillId}"`;
    const c = resolveBigNumberCount(firstHero);
    dataBlocks.push(
      `          <div${blockIdAttr} class="${p}-list">
              <div class="${p}-list-row">
                <span class="${p}-list-num">01</span>
                <div${cellIdAttr} class="${p}-list-cell is-lead">
                  <div class="${p}-list-copy">
                    <span class="${p}-list-text">${escapeHtml(firstHero.label)}</span>
                    <span class="${p}-list-detail">${escapeHtml(c.afterDisplay)}</span>
                  </div>
                </div>
              </div>
          </div>`,
    );
  }

  return {
    heroHtml,
    dataHtml: dataBlocks.join("\n"),
    bars,
    blockCount: blockIdx,
    kickerText,
    heroTextForSizing,
    heroCharsForSizing,
    deltaCount: effectiveDeltaRows.length,
    listCount: listItems.length,
    hasDelta,
    hasList,
    useDeltaCols,
    listInGrid,
  };
}

function renderSummary(scene, spec, size, layouts, logoSrc = null) {
  const isWide = size.key === "16:9";
  const isPortrait = size.key === "4:5";
  const data = buildSummaryData(spec, size, layouts, scene.id, false);
  const weight =
    (data.heroTextForSizing ? 2 : 1) +
    data.deltaCount * (data.useDeltaCols ? 0.9 : 1.5) +
    data.listCount * (data.listInGrid ? 0.7 : 1.15);
  const compact = size.key === "1:1" && weight >= 7;

  const padX = isWide ? 104 : compact ? 60 : 68;
  const padY = isPortrait ? 68 : compact ? 48 : 54;
  const innerW = size.width - padX * 2;
  const mainGap = isWide ? 64 : compact ? 20 : isPortrait ? 38 : 28;
  const heroAvailW = isWide ? Math.round((innerW - mainGap) * (0.86 / 2.0)) : innerW;
  const targetHero = isWide ? 252 : isPortrait ? 216 : compact ? 156 : 196;
  const heroNumSize = data.heroCharsForSizing
    ? fitHeroFontSize(data.heroCharsForSizing, heroAvailW, targetHero, 84)
    : targetHero;
  const kickerSize = fitKickerFontSize(data.kickerText, heroAvailW, isWide ? 30 : 28, 22);

  return applyTemplate("compositions/summary.html", {
    COMP_ID: scene.id,
    DURATION: scene.duration,
    PAD_Y: padY,
    PAD_X: padX,
    HEADER_GAP: 44,
    FOOTER_GAP: 36,
    WORDMARK_SIZE: isWide ? 36 : 32,
    FOOTER_SIZE: isWide ? 32 : 28,
    MAIN_DISPLAY: isWide ? "grid" : "flex",
    MAIN_COLS: isWide ? "0.86fr 1.14fr" : "1fr",
    MAIN_JUSTIFY: isWide ? "center" : "center",
    MAIN_ALIGN: isWide ? "center" : "stretch",
    MAIN_GAP: mainGap,
    HERO_GAP: compact ? 10 : 14,
    KICKER_SIZE: kickerSize,
    HERO_NUM_SIZE: heroNumSize,
    HERO_TITLE_SIZE: isWide ? 56 : compact ? 44 : 50,
    SENTENCE_SIZE: isWide ? 34 : compact ? 28 : 30,
    SUBSTAT_SIZE: isWide ? 30 : 26,
    DATA_GAP: compact ? 18 : 26,
    SEC_LABEL_SIZE: isWide ? 30 : 26,
    DELTA_ROW_GAP: compact ? 12 : 16,
    DELTA_LABEL_SIZE: isWide ? 34 : 30,
    DELTA_VAL_SIZE: isWide ? 32 : 28,
    DELTA_BAR_HEIGHT: compact ? 14 : 16,
    DELTA_COL_COUNT: Math.max(1, data.deltaCount),
    SM_PLOT_HEIGHT: compact ? 180 : isPortrait ? 260 : 220,
    LIST_GRID_COLS: data.listInGrid ? "repeat(2, minmax(0, 1fr))" : "1fr",
    LIST_GAP: compact ? 10 : data.listCount >= 5 ? 12 : 16,
    LIST_NUM_COL: data.listInGrid ? 44 : 52,
    LIST_ROW_H: compact ? 52 : data.listCount >= 5 ? 58 : 66,
    LIST_PAD_Y: compact ? 10 : 13,
    LIST_FONT_SIZE: isWide ? 34 : 30,
    LIST_DETAIL_SIZE: isWide ? 30 : data.listInGrid ? 25 : 28,
    LOGO_HEIGHT: resolveHeaderLogoHeight(spec.brand, size),
    HEADER_HTML: renderHeaderHtml(spec, "sm", { logoSrc, headerId: `${scene.id}-header` }),
    HERO_HTML: data.heroHtml,
    DATA_HTML: data.dataHtml,
    FOOTER_HTML: renderFooterHtml(spec, "sm"),
    BARS_JSON: safeJson(data.bars),
    BLOCK_COUNT: data.blockCount,
  });
}

function renderEmbedCardSection(
  slide,
  slideIdx,
  totalSlides,
  slideLayout,
  spec,
  size,
  logoDataUri = null,
) {
  const isWide = size.key === "16:9";
  const indexText =
    spec.brand && spec.counter !== false
      ? `${String(slideIdx + 1).padStart(2, "0")} / ${String(totalSlides).padStart(2, "0")}`
      : "";
  const headerHtml = renderHeaderHtml(spec, "embed", {
    slideIndex: indexText,
    isEmbed: true,
    logoSrc: logoDataUri,
  });
  const footerHtml = renderFooterHtml(spec, "embed", true);
  let ariaLabel = spec.title || spec.rawName;
  let mainClass = "ds-embed-main";
  let mainInner = "";

  if (slide.type === "big-number") {
    const mode = slideLayout === "plain" ? "plain" : slideLayout === "pair" ? "pair" : "bars";
    const c = resolveBigNumberCount(slide);
    const kickerText = slide.kicker || slide.title || spec.kicker || "KEY METRIC";
    const sentenceText = mode === "plain" ? slide.label || slide.subtitle : slide.subtitle || slide.label;
    ariaLabel = `${c.afterDisplay} — ${sentenceText}`;

    const effChars = effectiveHeroCharCount(slide.prefix, c.endFormatted, slide.unit, c.isWordUnit);
    const heroCqi =
      mode === "plain"
        ? isWide
          ? Math.min(18, Math.max(8, Number((110 / effChars).toFixed(2))))
          : Math.min(24, Math.max(11, Number((150 / effChars).toFixed(2))))
        : isWide
          ? Math.min(13, Math.max(6.5, Number((80 / effChars).toFixed(2))))
          : Math.min(20, Math.max(10, Number((138 / effChars).toFixed(2))));

    const unitText = c.isWordUnit ? slide.unit.trim() : slide.unit;
    const unitHtml = unitText
      ? `<span class="ds-embed-unit${c.isWordUnit ? " is-word-unit" : ""}">${escapeHtml(unitText)}</span>`
      : "";
    const heroNumInner = `${escapeHtml(slide.prefix)}${escapeHtml(c.endFormatted)}${unitHtml}`;

    if (mode === "plain") {
      const baselineHtml =
        slide.before !== null && c.beforeDisplay
          ? `\n              <p class="ds-embed-baseline">${escapeHtml(`${slide.before_label} ${c.beforeDisplay}`)}</p>`
          : "";
      mainInner = `            <div class="ds-embed-hero-col">
              <div class="ds-embed-kicker">${escapeHtml(kickerText)}</div>
              <div class="ds-embed-hero-num" style="--hero-cqi: ${heroCqi}cqi">${heroNumInner}</div>
              <p class="ds-embed-sentence">${escapeHtml(sentenceText)}</p>${baselineHtml}
            </div>`;
    } else if (mode === "pair") {
      if (isWide) mainClass += " is-wide-split";
      const deltaText = slide.before !== null ? formatPercentDelta(slide.before, slide.after) : null;
      const afterIsBetter = isAfterBetter(slide.before, slide.after, slide.better);
      const leftVal = c.beforeDisplay ?? `${slide.prefix}${formatNumeric(0, c.decimals)}${slide.unit}`;
      const deltaStrip = deltaText
        ? `\n              <div class="ds-embed-delta-strip"><span class="ds-embed-delta-pill">${escapeHtml(deltaText)}</span><span class="ds-embed-delta-note">${escapeHtml(slide.before_label)} \u2192 ${escapeHtml(slide.after_label)}</span></div>`
        : "";
      mainInner = `            <div class="ds-embed-hero-col">
              <div class="ds-embed-kicker">${escapeHtml(kickerText)}</div>
              <div class="ds-embed-hero-num" style="--hero-cqi: ${heroCqi}cqi">${heroNumInner}</div>
              <p class="ds-embed-sentence">${escapeHtml(sentenceText)}</p>
            </div>
            <div class="ds-embed-data-col">
              <div class="ds-embed-pair-grid">
                <div class="ds-embed-pair-col">
                  <span class="ds-embed-pair-tag">${escapeHtml(slide.before !== null ? slide.before_label : "baseline")}</span>
                  <span class="ds-embed-pair-val${slide.before !== null && !afterIsBetter ? "" : " is-muted"}">${escapeHtml(leftVal)}</span>
                </div>
                <div class="ds-embed-pair-col">
                  <span class="ds-embed-pair-tag">${escapeHtml(slide.after_label)}</span>
                  <span class="ds-embed-pair-val${afterIsBetter ? "" : " is-muted"}">${escapeHtml(c.afterDisplay)}</span>
                </div>
              </div>${deltaStrip}
            </div>`;
    } else {
      if (isWide) mainClass += " is-wide-split";
      const track =
        slide.before !== null
          ? computeSingleTrackBar(slide.before, slide.after)
          : { max: 1, fillRatio: 1, beforeRatio: 0, showBeforeTick: false };
      const afterIsBetter = isAfterBetter(slide.before, slide.after, slide.better);
      const deltaText = slide.before !== null ? formatPercentDelta(slide.before, slide.after) : null;
      const headLabel =
        slide.before !== null
          ? `${slide.before_label} \u2192 ${slide.after_label}`
          : slide.after_label !== "now"
            ? slide.after_label
            : slide.label;
      const beforeValCls = !afterIsBetter ? "ds-embed-better" : "ds-embed-muted";
      const afterValCls = afterIsBetter ? "ds-embed-better" : "ds-embed-muted";
      const valsHtml =
        slide.before !== null && c.beforeDisplay
          ? `<span class="${beforeValCls}">${escapeHtml(c.beforeDisplay)}</span><span class="ds-embed-muted">\u2192</span><span class="${afterValCls}">${escapeHtml(c.afterDisplay)}</span>`
          : `<span class="ds-embed-better">${escapeHtml(c.afterDisplay)}</span>`;
      const tickHtml = track.showBeforeTick
        ? `<span class="ds-embed-single-tick" style="left: ${(track.beforeRatio * 100).toFixed(2)}%"></span>`
        : "";
      const deltaStrip = deltaText
        ? `\n              <div class="ds-embed-delta-strip"><span class="ds-embed-delta-pill">${escapeHtml(deltaText)}</span><span class="ds-embed-delta-note">vs ${escapeHtml(slide.before_label)}</span></div>`
        : "";
      mainInner = `            <div class="ds-embed-hero-col">
              <div class="ds-embed-kicker">${escapeHtml(kickerText)}</div>
              <div class="ds-embed-hero-num" style="--hero-cqi: ${heroCqi}cqi">${heroNumInner}</div>
              <p class="ds-embed-sentence">${escapeHtml(sentenceText)}</p>
            </div>
            <div class="ds-embed-data-col">
              <div class="ds-embed-st-row">
                <div class="ds-embed-st-head">
                  <span class="ds-embed-st-label">${escapeHtml(headLabel)}</span>
                  <span class="ds-embed-st-vals">${valsHtml}</span>
                </div>
                <div class="ds-embed-single-track">
                  <div class="ds-embed-single-fill" style="width: ${(track.fillRatio * 100).toFixed(2)}%"></div>
                  ${tickHtml}
                </div>
              </div>${deltaStrip}
            </div>`;
    }
  } else if (slide.type === "delta") {
    const mode = slideLayout === "columns" ? "columns" : "ranked";
    if (isWide) mainClass += " is-wide-split";
    const kickerText = slide.kicker || spec.kicker || "BEFORE & AFTER";
    ariaLabel = slide.title || kickerText;
    const subtitleHtml = slide.subtitle
      ? `\n              <p class="ds-embed-sentence">${escapeHtml(slide.subtitle)}</p>`
      : "";
    const legendHtml =
      mode === "columns"
        ? `<div class="ds-embed-legend"><span class="ds-embed-legend-item"><span class="ds-embed-legend-swatch"></span><span>Baseline</span></span><span class="ds-embed-legend-item"><span class="ds-embed-legend-swatch is-accent"></span><span>Better side</span></span></div>`
        : `<div class="ds-embed-legend"><span class="ds-embed-legend-item"><span class="ds-embed-legend-swatch"></span><span>Before</span></span><span class="ds-embed-legend-item"><span class="ds-embed-legend-swatch is-accent"></span><span>After</span></span></div>`;

    let dataHtml = "";
    if (mode === "columns") {
      const colsHtml = slide.rows
        .map((row) => {
          const m = computeRowMetrics(row);
          const bCls = m.beforeIsBetter ? " is-better" : "";
          const aCls = m.afterIsBetter ? " is-better" : "";
          return `                <div class="ds-embed-col-group">
                  <div class="ds-embed-col-plot">
                    <div class="ds-embed-col-bar-wrap"><div class="ds-embed-col-area"><div class="ds-embed-col-fill${bCls}" style="height: ${(m.colBeforeRatio * 100).toFixed(1)}%"></div></div></div>
                    <div class="ds-embed-col-bar-wrap"><div class="ds-embed-col-area"><div class="ds-embed-col-fill${aCls}" style="height: ${(m.colAfterRatio * 100).toFixed(1)}%"></div></div></div>
                  </div>
                  <span class="ds-embed-col-label">${escapeHtml(row.label)}</span>
                  <div class="ds-embed-col-vals"><span class="${m.beforeIsBetter ? "ds-embed-better" : "ds-embed-muted"}">${escapeHtml(row.before)}</span><span class="ds-embed-muted">\u2192</span><span class="${m.afterIsBetter ? "ds-embed-better" : "ds-embed-muted"}">${escapeHtml(row.after)}</span></div>
                </div>`;
        })
        .join("\n");
      dataHtml = `            <div class="ds-embed-cols-grid" style="--delta-cols: ${Math.max(1, slide.rows.length)}">\n${colsHtml}\n            </div>`;
    } else {
      const rowsHtml = slide.rows
        .map((row, idx) => {
          const rank = String(idx + 1).padStart(2, "0");
          const m = computeRowMetrics(row);
          const tickHtml = m.showBeforeTick
            ? `<span class="ds-embed-single-tick" style="left: ${(m.beforeRatio * 100).toFixed(2)}%"></span>`
            : "";
          return `              <div class="ds-embed-delta-row">
                <span class="ds-embed-rank">${rank}</span>
                <div class="ds-embed-delta-body">
                  <div class="ds-embed-delta-head">
                    <span class="ds-embed-delta-label">${escapeHtml(row.label)}</span>
                    <span class="ds-embed-delta-vals">
                      <span class="${m.beforeIsBetter ? "ds-embed-better" : "ds-embed-muted"}">${escapeHtml(row.before)}</span>
                      <span class="ds-embed-muted">\u2192</span>
                      <span class="${m.afterIsBetter ? "ds-embed-better" : "ds-embed-muted"}">${escapeHtml(row.after)}</span>
                    </span>
                  </div>
                  <div class="ds-embed-single-track">
                    <div class="ds-embed-single-fill" style="width: ${(m.fillRatio * 100).toFixed(2)}%"></div>
                    ${tickHtml}
                  </div>
                </div>
              </div>`;
        })
        .join("\n");
      dataHtml = `            <div class="ds-embed-deltas">\n${rowsHtml}\n            </div>`;
    }

    mainInner = `            <div class="ds-embed-intro">
              <div class="ds-embed-kicker">${escapeHtml(kickerText)}</div>
              <h2 class="ds-embed-title">${escapeHtml(slide.title)}</h2>${subtitleHtml}
              ${legendHtml}
            </div>
${dataHtml}`;
  } else {
    // list slide
    const mode = slideLayout === "grid" ? "grid" : "rows";
    const isRanked = slide.ranked === true;
    const hasStat = Boolean(slide.stat);
    if (isWide) mainClass += " is-wide-split";
    ariaLabel = slide.stat?.label || slide.title || slide.kicker || "List";

    let introHtml = "";
    let sectionKickerHtml = "";
    if (hasStat) {
      introHtml = renderListStatBlockHtml(slide.stat, "ds-embed", "", !isWide).html;
      const sectionKickerText = slide.kicker || slide.title || "";
      sectionKickerHtml = sectionKickerText
        ? `              <div class="ds-embed-kicker">${escapeHtml(sectionKickerText)}</div>\n`
        : "";
    } else {
      const kickerText = slide.kicker || spec.kicker || "HIGHLIGHTS";
      const subtitleHtml = slide.subtitle
        ? `\n              <p class="ds-embed-sentence">${escapeHtml(slide.subtitle)}</p>`
        : "";
      introHtml = `            <div class="ds-embed-intro">
              <div class="ds-embed-kicker">${escapeHtml(kickerText)}</div>
              <h2 class="ds-embed-title">${escapeHtml(slide.title)}</h2>${subtitleHtml}
            </div>`;
    }

    let itemsHtml = "";
    if (mode === "grid") {
      const cells = slide.items
        .map((item, idx) => {
          const num = String(idx + 1).padStart(2, "0");
          const leadCls = isRanked && idx === 0 ? " is-lead" : "";
          const detailHtml = item.detail
            ? `<span class="ds-embed-list-detail">${escapeHtml(item.detail)}</span>`
            : "";
          return `                <div class="ds-embed-grid-item${leadCls}">
                  <span class="ds-embed-grid-stub"></span>
                  <span class="ds-embed-grid-num">${num}</span>
                  <span class="ds-embed-list-text">${escapeHtml(item.label)}</span>
                  ${detailHtml}
                </div>`;
        })
        .join("\n");
      itemsHtml = `              <div class="ds-embed-list is-grid">\n${cells}\n              </div>`;
    } else {
      const rows = slide.items
        .map((item, idx) => {
          const num = String(idx + 1).padStart(2, "0");
          const detailHtml = item.detail
            ? `<span class="ds-embed-list-detail">${escapeHtml(item.detail)}</span>`
            : "";
          if (isRanked && idx === 0) {
            return `                <div class="ds-embed-list-row">
                  <span class="ds-embed-list-num">${num}</span>
                  <div class="ds-embed-list-cell is-lead">
                    <div class="ds-embed-list-copy">
                      <span class="ds-embed-list-text">${escapeHtml(item.label)}</span>
                      ${detailHtml}
                    </div>
                  </div>
                </div>`;
          }
          return `                <div class="ds-embed-list-row">
                  <span class="ds-embed-list-num">${num}</span>
                  <div class="ds-embed-list-cell">
                    <span class="ds-embed-list-stub"></span>
                    <div class="ds-embed-list-copy">
                      <span class="ds-embed-list-text">${escapeHtml(item.label)}</span>
                      ${detailHtml}
                    </div>
                  </div>
                </div>`;
        })
        .join("\n");
      itemsHtml = `              <div class="ds-embed-list">\n${rows}\n              </div>`;
    }

    mainInner = `            ${introHtml}
            <div class="ds-embed-list-section">
${sectionKickerHtml}${itemsHtml}
            </div>`;
  }

  const headerBlock = headerHtml ? `\n          ${headerHtml}\n` : "";
  const footerBlock = footerHtml ? `\n          ${footerHtml}` : "";
  return `      <section class="ds-embed-shell ds-card-section" data-slide="${slideIdx + 1}" aria-label="${escapeHtml(ariaLabel)}">
        <div class="ds-embed-card">${headerBlock}
          <div class="${mainClass}">
${mainInner}
          </div>${footerBlock}
        </div>
      </section>`;
}

export function renderEmbedHtml(
  spec,
  size,
  style,
  palette,
  layouts = null,
  summary = spec.summary !== false,
) {
  const isWide = size.key === "16:9";
  const titleText = spec.title || spec.rawName;
  const logoDataUri = buildLogoDataUri(spec.brand);
  const embedLogoHeight = embedLogoHeightCss(spec.brand);

  if (!summary) {
    const cardsHtml = spec.slides
      .map((slide, idx) => {
        const defaultForType = slide.type === "big-number" ? "plain" : slide.type === "delta" ? "ranked" : "rows";
        const slideLayout = layouts?.perSlide?.[idx] ?? slide.layout ?? defaultForType;
        return renderEmbedCardSection(
          slide,
          idx,
          spec.slides.length,
          slideLayout,
          spec,
          size,
          logoDataUri,
        );
      })
      .join("\n\n");

    return applyTemplate("embed-cards.html", {
      PAGE_TITLE: escapeHtml(titleText),
      ARIA_LABEL: escapeHtml(titleText),
      BG: palette.bg,
      FG: palette.fg,
      FG_SOFT: palette.fgSoft,
      MUTED: palette.muted,
      DOT_COLOR: palette.dotColor,
      RULE: palette.rule,
      TRACK: palette.track,
      BAR_MUTED: palette.barMuted,
      BAR_STUB: palette.barStub,
      HERO_COLOR: palette.heroColor,
      ACCENT: palette.accent,
      ACCENT_TEXT: palette.accentText,
      ACCENT_INK: palette.accentInk,
      ACCENT_INK_MUTED: palette.accentInkMuted,
      EMBED_LOGO_HEIGHT: embedLogoHeight,
      MAX_WIDTH: isWide ? 960 : 640,
      ASPECT_RATIO: size.aspectRatio,
      CARDS_HTML: cardsHtml,
    });
  }

  const data = buildSummaryData(spec, size, layouts, "embed", true);
  const heroChars = Math.max(2, data.heroCharsForSizing || Array.from(data.heroTextForSizing || "1,000").length);
  const heroCqi = isWide
    ? Math.min(12.5, Math.max(6.5, Number((78 / heroChars).toFixed(2))))
    : Math.min(20, Math.max(10, Number((138 / heroChars).toFixed(2))));

  return applyTemplate("embed.html", {
    PAGE_TITLE: escapeHtml(titleText),
    ARIA_LABEL: escapeHtml(titleText),
    BG: palette.bg,
    FG: palette.fg,
    FG_SOFT: palette.fgSoft,
    MUTED: palette.muted,
    DOT_COLOR: palette.dotColor,
    RULE: palette.rule,
    TRACK: palette.track,
    BAR_MUTED: palette.barMuted,
    BAR_STUB: palette.barStub,
    HERO_COLOR: palette.heroColor,
    ACCENT: palette.accent,
    ACCENT_TEXT: palette.accentText,
    ACCENT_INK: palette.accentInk,
    ACCENT_INK_MUTED: palette.accentInkMuted,
    EMBED_LOGO_HEIGHT: embedLogoHeight,
    MAX_WIDTH: isWide ? 960 : 640,
    ASPECT_RATIO: size.aspectRatio,
    EMBED_MAIN_DISPLAY: isWide ? "grid" : "flex",
    EMBED_MAIN_COLS: isWide ? "0.86fr 1.14fr" : "1fr",
    EMBED_MAIN_ALIGN: isWide ? "center" : "stretch",
    EMBED_HERO_CQI: heroCqi,
    DELTA_COL_COUNT: Math.max(1, data.deltaCount),
    EMBED_LIST_COLS: data.listInGrid ? "repeat(2, minmax(0, 1fr))" : "1fr",
    HEADER_HTML: renderHeaderHtml(spec, "embed", { isEmbed: true, logoSrc: logoDataUri }),
    HERO_HTML: data.heroHtml,
    DATA_HTML: data.dataHtml,
    FOOTER_HTML: renderFooterHtml(spec, "embed", true),
  });
}

export function generateHyperFramesProject(
  projectDir,
  spec,
  size,
  style,
  palette,
  timeline,
  layouts = null,
) {
  const compDir = path.join(projectDir, "compositions");
  fs.mkdirSync(compDir, { recursive: true });

  let logoAssetRel = null;
  if (spec.brand?.logoPath) {
    const assetsDir = path.join(projectDir, "assets");
    fs.mkdirSync(assetsDir, { recursive: true });
    const ext = path.extname(spec.brand.logoPath).toLowerCase();
    const assetName = `brand-logo${ext}`;
    fs.copyFileSync(spec.brand.logoPath, path.join(assetsDir, assetName));
    logoAssetRel = `assets/${assetName}`;
  }

  const pad = layoutPadding(size);
  const hostLines = [];
  const isCardSet = !timeline.scenes.some((s) => s.type === "summary");

  timeline.scenes.forEach((scene, idx) => {
    const relSrc = `compositions/${scene.id}.html`;
    let sceneHtml;
    if (scene.type === "title-card") {
      sceneHtml = renderTitleCard(scene, spec, size, logoAssetRel);
    } else if (scene.type === "big-number") {
      sceneHtml = renderBigNumber(scene, spec, size, isCardSet, logoAssetRel);
    } else if (scene.type === "delta") {
      sceneHtml = renderDelta(scene, spec, size, isCardSet, logoAssetRel);
    } else if (scene.type === "list") {
      sceneHtml = renderList(scene, spec, size, isCardSet, logoAssetRel);
    } else if (scene.type === "summary") {
      sceneHtml = renderSummary(scene, spec, size, layouts, logoAssetRel);
    } else {
      throw new Error(`Unsupported scene type: ${scene.type}`);
    }

    fs.writeFileSync(path.join(projectDir, relSrc), sceneHtml, "utf8");

    hostLines.push(
      `      <div
        id="${scene.id}"
        class="clip"
        data-composition-id="${scene.id}"
        data-composition-src="${relSrc}"
        data-start="${scene.start}"
        data-duration="${scene.duration}"
        data-track-index="1"
        data-track-kind="graphics"
        data-width="${size.width}"
        data-height="${size.height}"
        style="z-index: ${10 + idx};"
      ></div>`,
    );
  });

  const indexHtml = applyTemplate("index.html", {
    WIDTH: size.width,
    HEIGHT: size.height,
    PAGE_TITLE: escapeHtml(spec.title || spec.rawName),
    BG: palette.bg,
    FG: palette.fg,
    FG_SOFT: palette.fgSoft,
    MUTED: palette.muted,
    DOT_COLOR: palette.dotColor,
    RULE: palette.rule,
    TRACK: palette.track,
    BAR_MUTED: palette.barMuted,
    BAR_STUB: palette.barStub,
    HERO_COLOR: palette.heroColor,
    ACCENT: palette.accent,
    ACCENT_TEXT: palette.accentText,
    ACCENT_INK: palette.accentInk,
    ACCENT_INK_MUTED: palette.accentInkMuted,
    PAD_X: pad.padX,
    PAD_Y: pad.padY,
    ASPECT_CLASS: size.aspectClass,
    STYLE: style,
    DURATION: timeline.duration,
    SCENE_HOSTS: hostLines.join("\n"),
  });

  fs.writeFileSync(path.join(projectDir, "index.html"), indexHtml, "utf8");

  const hfConfig = {
    $schema: "https://hyperframes.heygen.com/schema/hyperframes.json",
    paths: {
      blocks: "compositions",
      components: "compositions/components",
      assets: "assets",
    },
    media: {
      autoProxy: true,
    },
  };
  fs.writeFileSync(
    path.join(projectDir, "hyperframes.json"),
    `${JSON.stringify(hfConfig, null, 2)}\n`,
    "utf8",
  );

  const meta = {
    id: `${spec.name}-${size.slug}-${style}`,
    name: `${spec.name}-${size.slug}-${style}`,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
  fs.writeFileSync(path.join(projectDir, "meta.json"), `${JSON.stringify(meta, null, 2)}\n`, "utf8");
}
