/**
 * Spec parsing, validation, palette & WCAG contrast resolution, deterministic shuffle,
 * layout resolution, and timeline planning for data-share.
 */

import fs from "node:fs";
import path from "node:path";
import { parseYaml } from "./yaml.mjs";

export const SIZES = {
  "1:1": {
    key: "1:1",
    slug: "1x1",
    width: 1080,
    height: 1080,
    aspectRatio: "1 / 1",
    aspectClass: "aspect-square",
  },
  "16:9": {
    key: "16:9",
    slug: "16x9",
    width: 1920,
    height: 1080,
    aspectRatio: "16 / 9",
    aspectClass: "aspect-wide",
  },
  "4:5": {
    key: "4:5",
    slug: "4x5",
    width: 1080,
    height: 1350,
    aspectRatio: "4 / 5",
    aspectClass: "aspect-portrait",
  },
};

export const VALID_STYLES = ["dark", "light"];
export const VALID_FORMATS = ["mp4", "gif", "png", "embed"];
export const VALID_QUALITIES = ["draft", "looks", "delivery"];
export const AUTO_DURATION_CAP = 15;
export const MIN_SETTLED_HOLD = 1.2;
export const FPS = 30;
export const INTRO_NATURAL_DURATION = 0.8;
export const INTRO_MIN_DURATION = 0.6;
export const SUMMARY_MIN_DURATION = 1.85;
export const DEFAULT_LOGO_HEIGHT = 40;
export const LOGO_MIME_TYPES = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export const DEFAULT_ACCENT = "#E85CF0";
export const CURATED_ACCENTS = [
  "#E85CF0", // magenta (default)
  "#19D3C5", // teal
  "#7C8CFF", // periwinkle
  "#F5A623", // amber
  "#34D399", // mint
  "#FB7185", // coral
];

export const SLIDE_LAYOUTS = {
  "big-number": ["bars", "pair", "plain"],
  delta: ["ranked", "columns"],
  list: ["rows", "grid"],
};

export const TOP_LEVEL_LAYOUTS = [
  "default",
  "alt",
  "bars",
  "pair",
  "plain",
  "ranked",
  "columns",
  "rows",
  "grid",
];

const LAYOUT_PRESETS = {
  default: { "big-number": "bars", delta: "ranked", list: "rows", summary: "ranked" },
  alt: { "big-number": "pair", delta: "columns", list: "grid", summary: "columns" },
  bars: { "big-number": "bars", delta: "ranked", list: "rows", summary: "ranked" },
  pair: { "big-number": "pair", delta: "ranked", list: "rows", summary: "ranked" },
  plain: { "big-number": "plain", delta: "ranked", list: "rows", summary: "ranked" },
  ranked: { "big-number": "bars", delta: "ranked", list: "rows", summary: "ranked" },
  columns: { "big-number": "pair", delta: "columns", list: "grid", summary: "columns" },
  rows: { "big-number": "bars", delta: "ranked", list: "rows", summary: "ranked" },
  grid: { "big-number": "pair", delta: "columns", list: "grid", summary: "columns" },
};

export class SpecValidationError extends Error {
  constructor(errors) {
    const list = Array.isArray(errors) ? errors : [errors];
    super(`Invalid spec:\n${list.map((e) => `  - ${e}`).join("\n")}`);
    this.name = "SpecValidationError";
    this.errors = list;
  }
}

export function parseSpecText(text, filename = "spec.yaml") {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".json") {
    try {
      return JSON.parse(text);
    } catch (err) {
      throw new SpecValidationError(`JSON parse error in ${filename}: ${err.message}`);
    }
  }
  const trimmed = String(text).trim();
  if (trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed);
    } catch {
      // Fall through to YAML parser
    }
  }
  try {
    return parseYaml(text);
  } catch (err) {
    throw new SpecValidationError(err.message);
  }
}

function isPlainObject(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function sanitizeSlug(name) {
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isHexColor(value) {
  return typeof value === "string" && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

export function normalizeHex(hex) {
  const clean = hex.trim();
  if (clean.length === 4) {
    return (
      "#" +
      clean[1] + clean[1] +
      clean[2] + clean[2] +
      clean[3] + clean[3]
    ).toUpperCase();
  }
  return clean.toUpperCase();
}

function hexToRgb(hex) {
  const norm = normalizeHex(hex);
  return {
    r: parseInt(norm.slice(1, 3), 16),
    g: parseInt(norm.slice(3, 5), 16),
    b: parseInt(norm.slice(5, 7), 16),
  };
}

function rgbToHex({ r, g, b }) {
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function relativeLuminance({ r, g, b }) {
  const linear = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function contrastRatio(hexA, hexB) {
  const lumA = relativeLuminance(hexToRgb(hexA));
  const lumB = relativeLuminance(hexToRgb(hexB));
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function mixRgb(a, b, t) {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

/**
 * Adjusts a hex color toward dark or light until it meets `minRatio` against
 * every background in `bgHexes`.
 */
function ensureContrast(hex, bgHexes, targetEndHex, minRatio) {
  const checkAll = (candidate) =>
    bgHexes.every((bg) => contrastRatio(candidate, bg) >= minRatio);
  const norm = normalizeHex(hex);
  if (checkAll(norm)) return norm;

  const base = hexToRgb(norm);
  const target = hexToRgb(targetEndHex);
  let lo = 0;
  let hi = 1;
  let best = normalizeHex(targetEndHex);
  for (let i = 0; i < 18; i += 1) {
    const mid = (lo + hi) / 2;
    const cand = rgbToHex(mixRgb(base, target, mid));
    if (checkAll(cand)) {
      best = cand;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}

export function resolvePalette(style, accentHex) {
  const rawAccent = accentHex ? normalizeHex(accentHex) : DEFAULT_ACCENT;

  if (style === "light") {
    const bg = "#FAFAFA";
    const fg = "#111113";
    const fgSoft = "#3F3F46";
    const muted = "#52525B";
    const barMuted = "#DFDFE4";
    const barStub = "#C6C6CE";
    // Keep the graphic bar accent vivid while ensuring text-on-accent and accent-text pass WCAG.
    const accent = rawAccent;
    const accentText = ensureContrast(rawAccent, [bg, barMuted], "#09090B", 5.0);
    const accentInk =
      contrastRatio("#0B0B0C", accent) >= contrastRatio("#FFFFFF", accent)
        ? "#0B0B0C"
        : "#FFFFFF";
    const accentInkMuted = ensureContrast(
      accentInk === "#0B0B0C" ? "#141418" : "#F4F4F5",
      [accent],
      accentInk,
      4.5,
    );
    return {
      bg,
      fg,
      fgSoft,
      muted,
      dotColor: "rgba(17, 17, 19, 0.13)",
      rule: "rgba(17, 17, 19, 0.14)",
      track: "#ECECF0",
      barMuted,
      barStub,
      heroColor: fg,
      accent,
      accentText,
      accentInk,
      accentInkMuted,
    };
  }

  const bg = "#0B0B0C";
  const fg = "#FAFAFA";
  const fgSoft = "#D4D4D8";
  const muted = "#B4B4BD";
  const barMuted = "#33333A";
  const barStub = "#4A4A54";
  const accent = ensureContrast(rawAccent, [bg], "#FFFFFF", 5.0);
  const accentText = ensureContrast(rawAccent, [bg, barMuted], "#FFFFFF", 5.0);
  const accentInk =
    contrastRatio("#0B0B0C", accent) >= contrastRatio("#FFFFFF", accent)
      ? "#0B0B0C"
      : "#FFFFFF";
  const accentInkMuted = ensureContrast(
    accentInk === "#0B0B0C" ? "#141418" : "#F4F4F5",
    [accent],
    accentInk,
    4.5,
  );
  return {
    bg,
    fg,
    fgSoft,
    muted,
    dotColor: "rgba(255, 255, 255, 0.10)",
    rule: "rgba(255, 255, 255, 0.12)",
    track: "#1D1D22",
    barMuted,
    barStub,
    heroColor: accent,
    accent,
    accentText,
    accentInk,
    accentInkMuted,
  };
}

/**
 * Deterministic 32-bit FNV-1a hash for `--shuffle [seed]`.
 */
export function hashSeed(seedStr) {
  let h = 2166136261;
  const s = String(seedStr);
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function resolveShuffle(seed, spec, style) {
  const effectiveSeed =
    seed !== undefined && seed !== null && String(seed).trim() !== ""
      ? String(seed).trim()
      : `${spec.name}:${style}`;
  const h = hashSeed(effectiveSeed);
  const accent = CURATED_ACCENTS[h % CURATED_ACCENTS.length];
  const preset = {
    "big-number": SLIDE_LAYOUTS["big-number"][(h >>> 3) & 1],
    delta: SLIDE_LAYOUTS.delta[(h >>> 4) & 1],
    list: SLIDE_LAYOUTS.list[(h >>> 5) & 1],
    summary: ((h >>> 4) & 1) === 1 ? "columns" : "ranked",
  };
  return {
    seed: effectiveSeed,
    accent,
    preset,
  };
}

export function resolveLayouts(spec, options = {}) {
  const cliLayout = options.layout ? String(options.layout).trim().toLowerCase() : null;
  if (cliLayout && !TOP_LEVEL_LAYOUTS.includes(cliLayout)) {
    throw new SpecValidationError(
      `--layout: expected one of ${TOP_LEVEL_LAYOUTS.join(", ")}; got '${options.layout}'`,
    );
  }

  const isSummary =
    options.summary !== undefined ? Boolean(options.summary) : spec.summary !== false;
  const defaultPreset = isSummary
    ? LAYOUT_PRESETS.default
    : { ...LAYOUT_PRESETS.default, "big-number": "plain" };

  let basePreset = defaultPreset;
  let resolvedLayoutName = "default";

  if (cliLayout) {
    basePreset = cliLayout === "default" ? defaultPreset : LAYOUT_PRESETS[cliLayout];
    resolvedLayoutName = cliLayout;
  } else if (options.shufflePreset) {
    basePreset = options.shufflePreset;
    resolvedLayoutName = "shuffle";
  } else if (spec.layout) {
    basePreset = spec.layout === "default" ? defaultPreset : LAYOUT_PRESETS[spec.layout];
    resolvedLayoutName = spec.layout;
  }

  const perSlide = spec.slides.map((slide) => {
    if (cliLayout) {
      return basePreset[slide.type];
    }
    if (slide.layout) {
      return slide.layout;
    }
    return basePreset[slide.type];
  });

  // Choose summary layout from explicit layout, shuffle, or first delta/list slide
  let summaryLayout = basePreset.summary;
  if (!cliLayout && !options.shufflePreset && !spec.layout) {
    const firstDelta = spec.slides.find((s) => s.type === "delta");
    if (firstDelta?.layout === "columns") summaryLayout = "columns";
  }

  return {
    name: resolvedLayoutName,
    summary: summaryLayout,
    perSlide,
    byType: {
      "big-number": basePreset["big-number"],
      delta: basePreset.delta,
      list: basePreset.list,
    },
  };
}

/**
 * Determines whether the `after` value is better than (or equal to) `before`
 * using signed numeric comparison.
 */
export function isAfterBetter(before, after, better = "higher") {
  if (before === null || before === undefined || !Number.isFinite(before)) {
    return true;
  }
  return better === "lower" ? after <= before : after >= before;
}

/**
 * Computes single-track bar sizing ratios for a before/after pair.
 *
 * The full-width track represents max(|beforeValue|, |afterValue|).
 * The accent fill represents |afterValue| / max.
 * When |afterValue| > |beforeValue| (and |beforeValue| > 0), a notch/tick marks |beforeValue| / max.
 */
export function computeSingleTrackBar(beforeValue, afterValue) {
  const b = Number.isFinite(beforeValue) ? Math.abs(beforeValue) : 0;
  const a = Number.isFinite(afterValue) ? Math.abs(afterValue) : 0;
  const max = Math.max(b, a);
  if (max <= 0) {
    return {
      max: 0,
      fillRatio: 0,
      beforeRatio: 0,
      showBeforeTick: false,
    };
  }
  const fillRatio = Math.max(0, Math.min(1, a / max));
  const beforeRatio = Math.max(0, Math.min(1, b / max));
  const showBeforeTick = a > b && b > 0;
  return {
    max,
    fillRatio,
    beforeRatio,
    showBeforeTick,
  };
}

/**
 * Returns the global timestamp (in seconds) where a slide scene is fully settled
 * and before any exit transition starts.
 */
export function computeSlideSettledTime(scene) {
  const outDur = scene.isLast ? 0 : Math.min(0.16, scene.duration * 0.1);
  const margin = scene.isLast ? 0.15 : outDur + 0.15;
  const localOffset = Math.max(scene.duration * 0.5, scene.duration - margin);
  const clampedLocal = Math.min(Math.max(0, scene.duration - 0.05), localOffset);
  return Number((scene.start + clampedLocal).toFixed(3));
}

const MAX_DISPLAY_DECIMALS = 6;

function toExponentFreeDecimal(numStr) {
  const lower = numStr.toLowerCase();
  const expIdx = lower.indexOf("e");
  if (expIdx === -1) {
    return lower.includes(".") ? lower.replace(/\.?0+$/, "") : lower;
  }
  const mantissa = lower.slice(0, expIdx);
  const exp = Number.parseInt(lower.slice(expIdx + 1), 10);
  const dotIdx = mantissa.indexOf(".");
  const digits = dotIdx === -1 ? mantissa : mantissa.slice(0, dotIdx) + mantissa.slice(dotIdx + 1);
  const intDigits = dotIdx === -1 ? mantissa.length : dotIdx;
  const newDotPos = intDigits + exp;
  let fixed;
  if (newDotPos <= 0) {
    fixed = `0.${"0".repeat(-newDotPos)}${digits}`;
  } else if (newDotPos >= digits.length) {
    fixed = `${digits}${"0".repeat(newDotPos - digits.length)}`;
  } else {
    fixed = `${digits.slice(0, newDotPos)}.${digits.slice(newDotPos)}`;
  }
  return fixed.includes(".") ? fixed.replace(/\.?0+$/, "") : fixed;
}

export function countDecimals(num) {
  if (typeof num !== "number" || !Number.isFinite(num) || Number.isInteger(num)) {
    return 0;
  }
  const s = Math.abs(num).toString().toLowerCase();
  const expIdx = s.indexOf("e");
  if (expIdx !== -1) {
    const mantissa = s.slice(0, expIdx);
    const exp = Number.parseInt(s.slice(expIdx + 1), 10);
    const dotIdx = mantissa.indexOf(".");
    const fracLen = dotIdx === -1 ? 0 : mantissa.length - dotIdx - 1;
    return Math.max(0, fracLen - exp);
  }
  const dotIdx = s.indexOf(".");
  return dotIdx === -1 ? 0 : s.length - dotIdx - 1;
}

export function formatNumeric(num, decimals = countDecimals(num)) {
  if (typeof num !== "number" || !Number.isFinite(num)) {
    return String(num);
  }
  if (num === 0) {
    return "0";
  }
  const abs = Math.abs(num);
  const sign = num < 0 ? "-" : "";
  const capped = Math.min(MAX_DISPLAY_DECIMALS, Math.max(0, Math.floor(decimals)));

  if (abs < 1e-6) {
    return `${sign}${toExponentFreeDecimal(abs.toPrecision(2))}`;
  }

  const formatted = num.toLocaleString("en-US", {
    maximumFractionDigits: capped,
  });

  if (formatted === "0" || formatted === "-0") {
    const needed = countDecimals(num);
    if (needed <= MAX_DISPLAY_DECIMALS) {
      return num.toLocaleString("en-US", { maximumFractionDigits: needed });
    }
    return `${sign}${toExponentFreeDecimal(abs.toPrecision(2))}`;
  }

  return formatted;
}

export function formatPercentDelta(before, after) {
  if (typeof before !== "number" || typeof after !== "number") return null;
  if (!Number.isFinite(before) || !Number.isFinite(after) || before <= 0) return null;
  if (before === after) return "0%";
  const pct = Math.round(((after - before) / before) * 100);
  if (pct === 0) return null;
  const absFormatted = formatNumeric(Math.abs(pct), 0);
  return pct > 0 ? `+${absFormatted}%` : `\u2212${absFormatted}%`;
}

function countFormattedDecimals(formatted) {
  const idx = formatted.indexOf(".");
  return idx === -1 ? 0 : formatted.length - idx - 1;
}

/**
 * Resolves count animation start/end values, direction, and formatted display strings
 * for a `big-number` slide.
 *
 * When `before` is provided, the hero counts from `before` to `after` (counting down
 * when `before > after`, e.g. `better: lower` reductions, and up when `after >= before`).
 * When `before` is omitted, the hero counts up from `0` to `after`.
 */
export function resolveBigNumberCount(slide) {
  const hasBefore = typeof slide.before === "number" && Number.isFinite(slide.before);
  const startValue = hasBefore ? slide.before : 0;
  const endValue = slide.after;
  const direction = startValue > endValue ? "down" : "up";
  const startFormatted = formatNumeric(startValue);
  const endFormatted = formatNumeric(endValue);
  const decimals = Math.max(
    countFormattedDecimals(startFormatted),
    countFormattedDecimals(endFormatted),
  );
  const prefix = typeof slide.prefix === "string" ? slide.prefix : "";
  const unit = typeof slide.unit === "string" ? slide.unit : "";
  const beforeDisplay = hasBefore ? `${prefix}${startFormatted}${unit}` : null;
  const afterDisplay = `${prefix}${endFormatted}${unit}`;
  const isWordUnit = unit.length > 0 && (unit.startsWith(" ") || unit.trim().length > 2);
  return {
    decimals,
    startValue,
    endValue,
    direction,
    startFormatted,
    endFormatted,
    beforeDisplay,
    afterDisplay,
    isWordUnit,
  };
}

export function validateSpec(raw, options = {}) {
  const errors = [];

  if (!isPlainObject(raw)) {
    throw new SpecValidationError("root: expected a YAML/JSON object");
  }

  const baseDir = options.baseDir
    ? path.resolve(options.baseDir)
    : options.specPath
      ? path.dirname(path.resolve(options.specPath))
      : process.cwd();

  // name
  if (typeof raw.name !== "string" || !raw.name.trim()) {
    errors.push("name: expected a non-empty string (used as output file stem)");
  }
  const slug = typeof raw.name === "string" ? sanitizeSlug(raw.name) : "";
  if (typeof raw.name === "string" && raw.name.trim() && !slug) {
    errors.push("name: must contain at least one letter or digit");
  }

  // optional brand (string name or { name?, logo?, logo_height? } map)
  let brand = null;
  if (raw.brand !== undefined && raw.brand !== null) {
    if (typeof raw.brand === "string") {
      const trimmedBrand = raw.brand.trim();
      if (trimmedBrand.length > 0) {
        brand = {
          name: trimmedBrand,
          logo: null,
          logoPath: null,
          logoMime: null,
          logo_height: null,
        };
      }
    } else if (isPlainObject(raw.brand)) {
      const b = raw.brand;
      let brandName = null;
      let brandLogo = null;
      let brandLogoPath = null;
      let brandLogoMime = null;
      let brandLogoHeight = null;
      let brandFieldError = false;

      if (b.name !== undefined && b.name !== null) {
        if (typeof b.name !== "string") {
          errors.push(`brand.name: expected a string, got ${typeof b.name}`);
          brandFieldError = true;
        } else if (b.name.trim()) {
          brandName = b.name.trim();
        }
      }

      if (b.logo !== undefined && b.logo !== null) {
        if (typeof b.logo !== "string") {
          errors.push(`brand.logo: expected a file path string, got ${typeof b.logo}`);
          brandFieldError = true;
        } else if (!b.logo.trim()) {
          errors.push("brand.logo: expected a non-empty file path string");
          brandFieldError = true;
        } else {
          const logoRaw = b.logo.trim();
          const ext = path.extname(logoRaw).toLowerCase();
          const mime = Object.prototype.hasOwnProperty.call(LOGO_MIME_TYPES, ext)
            ? LOGO_MIME_TYPES[ext]
            : null;
          if (!mime) {
            errors.push(
              `brand.logo: unsupported image extension '${ext || "(none)"}'; expected one of ${Object.keys(LOGO_MIME_TYPES).join(", ")}`,
            );
            brandFieldError = true;
          } else {
            const resolvedLogo = path.resolve(baseDir, logoRaw);
            if (!fs.existsSync(resolvedLogo)) {
              errors.push(`brand.logo: file not found at '${logoRaw}' (resolved: ${resolvedLogo})`);
              brandFieldError = true;
            } else if (!fs.statSync(resolvedLogo).isFile()) {
              errors.push(`brand.logo: expected an image file at '${logoRaw}', got a directory`);
              brandFieldError = true;
            } else {
              brandLogo = logoRaw;
              brandLogoPath = resolvedLogo;
              brandLogoMime = mime;
            }
          }
        }
      }

      if (b.logo_height !== undefined && b.logo_height !== null) {
        if (
          typeof b.logo_height !== "number" ||
          !Number.isFinite(b.logo_height) ||
          b.logo_height <= 0 ||
          b.logo_height > 400
        ) {
          errors.push(
            `brand.logo_height: expected a positive number (px, up to 400), got ${JSON.stringify(b.logo_height)}`,
          );
          brandFieldError = true;
        } else {
          brandLogoHeight = Number(b.logo_height);
        }
      }

      if (!brandName && !brandLogo && !brandFieldError) {
        errors.push("brand: expected at least one of 'name' or 'logo'");
      } else if (brandName || brandLogo) {
        brand = {
          name: brandName,
          logo: brandLogo,
          logoPath: brandLogoPath,
          logoMime: brandLogoMime,
          logo_height: brandLogoHeight,
        };
      }
    } else {
      const kind = Array.isArray(raw.brand) ? "array" : typeof raw.brand;
      errors.push(`brand: expected a string or object with 'name' and/or 'logo', got ${kind}`);
    }
  }

  // optional strings
  for (const field of ["kicker", "title", "subtitle", "source", "url", "footer", "date"]) {
    if (raw[field] !== undefined && raw[field] !== null && typeof raw[field] !== "string") {
      errors.push(`${field}: expected a string, got ${typeof raw[field]}`);
    }
  }

  // counter (default true when a header is present; false hides "01 / 03" even then)
  let counter = true;
  if (raw.counter !== undefined && raw.counter !== null) {
    if (typeof raw.counter !== "boolean") {
      errors.push(`counter: expected a boolean (true or false), got ${JSON.stringify(raw.counter)}`);
    } else {
      counter = raw.counter;
    }
  }

  // size
  let size = "1:1";
  if (raw.size !== undefined && raw.size !== null) {
    const s = String(raw.size).trim();
    if (s !== "all" && !Object.prototype.hasOwnProperty.call(SIZES, s)) {
      errors.push(`size: expected one of 1:1, 16:9, 4:5, all; got '${s}'`);
    } else {
      size = s;
    }
  }

  // style
  let style = "dark";
  if (raw.style !== undefined && raw.style !== null) {
    if (typeof raw.style !== "string" || !VALID_STYLES.includes(raw.style.trim())) {
      errors.push(`style: expected 'dark' or 'light', got '${raw.style}'`);
    } else {
      style = raw.style.trim();
    }
  }

  // accent
  let accent = null;
  if (raw.accent !== undefined && raw.accent !== null && raw.accent !== "") {
    if (!isHexColor(raw.accent)) {
      errors.push(`accent: expected a hex color like "#E85CF0", got '${raw.accent}'`);
    } else {
      accent = normalizeHex(raw.accent);
    }
  }

  // layout
  let layout = null;
  if (raw.layout !== undefined && raw.layout !== null && raw.layout !== "") {
    if (typeof raw.layout !== "string" || !TOP_LEVEL_LAYOUTS.includes(raw.layout.trim().toLowerCase())) {
      errors.push(
        `layout: expected one of ${TOP_LEVEL_LAYOUTS.join(", ")}; got '${raw.layout}'`,
      );
    } else {
      layout = raw.layout.trim().toLowerCase();
    }
  }

  // duration
  let duration = null;
  if (raw.duration !== undefined && raw.duration !== null) {
    if (
      typeof raw.duration !== "number" ||
      !Number.isFinite(raw.duration) ||
      raw.duration < 3 ||
      raw.duration > 120
    ) {
      errors.push(`duration: expected a number between 3 and 120 seconds, got '${raw.duration}'`);
    } else {
      duration = Number(raw.duration);
    }
  }

  // summary (default true for back-compat; false renders a card set)
  let summary = true;
  if (raw.summary !== undefined && raw.summary !== null) {
    if (typeof raw.summary !== "boolean") {
      errors.push(`summary: expected a boolean (true or false), got ${JSON.stringify(raw.summary)}`);
    } else {
      summary = raw.summary;
    }
  }

  // slides
  if (!Array.isArray(raw.slides) || raw.slides.length === 0) {
    errors.push("slides: expected a non-empty array of slides");
  }

  const normalizedSlides = [];
  if (Array.isArray(raw.slides)) {
    raw.slides.forEach((slide, idx) => {
      const prefix = `slides[${idx}]`;
      if (!isPlainObject(slide)) {
        errors.push(`${prefix}: expected an object`);
        return;
      }

      const type = slide.type;
      let slideLayout = null;
      if (slide.layout !== undefined && slide.layout !== null && slide.layout !== "") {
        const validForType = SLIDE_LAYOUTS[type];
        if (validForType) {
          if (typeof slide.layout !== "string" || !validForType.includes(slide.layout.trim().toLowerCase())) {
            errors.push(
              `${prefix}.layout: expected one of ${validForType.join(", ")}; got '${slide.layout}'`,
            );
          } else {
            slideLayout = slide.layout.trim().toLowerCase();
          }
        }
      }

      if (type === "big-number") {
        if (typeof slide.label !== "string" || !slide.label.trim()) {
          errors.push(`${prefix}.label: expected a non-empty string`);
        }
        if (typeof slide.after !== "number" || !Number.isFinite(slide.after)) {
          errors.push(
            `${prefix}.after: expected a finite number, got ${JSON.stringify(slide.after)}`,
          );
        }
        if (slide.before !== undefined && slide.before !== null) {
          if (typeof slide.before !== "number" || !Number.isFinite(slide.before)) {
            errors.push(
              `${prefix}.before: expected a finite number, got ${JSON.stringify(slide.before)}`,
            );
          }
        }
        for (const optStr of ["unit", "prefix", "before_label", "after_label", "title", "kicker", "subtitle"]) {
          if (slide[optStr] !== undefined && slide[optStr] !== null && typeof slide[optStr] !== "string") {
            errors.push(`${prefix}.${optStr}: expected a string`);
          }
        }
        const better = slide.better ?? "higher";
        if (better !== "higher" && better !== "lower") {
          errors.push(`${prefix}.better: expected 'higher' or 'lower', got '${better}'`);
        }

        normalizedSlides.push({
          type: "big-number",
          layout: slideLayout,
          kicker: typeof slide.kicker === "string" ? slide.kicker.trim() : "",
          title: typeof slide.title === "string" ? slide.title.trim() : "",
          subtitle: typeof slide.subtitle === "string" ? slide.subtitle.trim() : "",
          label: typeof slide.label === "string" ? slide.label.trim() : "",
          before: typeof slide.before === "number" ? slide.before : null,
          after: typeof slide.after === "number" ? slide.after : 0,
          unit: typeof slide.unit === "string" ? slide.unit : "",
          prefix: typeof slide.prefix === "string" ? slide.prefix : "",
          before_label:
            typeof slide.before_label === "string" && slide.before_label.trim()
              ? slide.before_label.trim()
              : "before",
          after_label:
            typeof slide.after_label === "string" && slide.after_label.trim()
              ? slide.after_label.trim()
              : "now",
          better,
        });
      } else if (type === "delta") {
        for (const optStr of ["title", "kicker", "subtitle"]) {
          if (slide[optStr] !== undefined && slide[optStr] !== null && typeof slide[optStr] !== "string") {
            errors.push(`${prefix}.${optStr}: expected a string`);
          }
        }
        if (!Array.isArray(slide.rows) || slide.rows.length === 0) {
          errors.push(`${prefix}.rows: expected a non-empty array of comparison rows`);
          return;
        }
        const rows = [];
        slide.rows.forEach((row, rIdx) => {
          const rPrefix = `${prefix}.rows[${rIdx}]`;
          if (!isPlainObject(row)) {
            errors.push(`${rPrefix}: expected an object`);
            return;
          }
          if (typeof row.label !== "string" || !row.label.trim()) {
            errors.push(`${rPrefix}.label: expected a non-empty string`);
          }
          const unit = typeof row.unit === "string" ? row.unit : "";
          const beforeOk =
            (typeof row.before === "string" && row.before.trim().length > 0) ||
            (typeof row.before === "number" && Number.isFinite(row.before));
          const afterOk =
            (typeof row.after === "string" && row.after.trim().length > 0) ||
            (typeof row.after === "number" && Number.isFinite(row.after));
          if (!beforeOk) {
            errors.push(`${rPrefix}.before: expected a non-empty string or finite number`);
          }
          if (!afterOk) {
            errors.push(`${rPrefix}.after: expected a non-empty string or finite number`);
          }

          let beforeValue = row.before_value;
          if (beforeValue === undefined || beforeValue === null) {
            if (typeof row.before === "number") beforeValue = row.before;
          }
          if (typeof beforeValue !== "number" || !Number.isFinite(beforeValue) || beforeValue < 0) {
            errors.push(
              `${rPrefix}.before_value: expected a non-negative number (required when 'before' is a display string)`,
            );
          }

          let afterValue = row.after_value;
          if (afterValue === undefined || afterValue === null) {
            if (typeof row.after === "number") afterValue = row.after;
          }
          if (typeof afterValue !== "number" || !Number.isFinite(afterValue) || afterValue < 0) {
            errors.push(
              `${rPrefix}.after_value: expected a non-negative number (required when 'after' is a display string)`,
            );
          }

          const better = row.better ?? "higher";
          if (better !== "lower" && better !== "higher") {
            errors.push(`${rPrefix}.better: expected 'lower' or 'higher', got '${better}'`);
          }

          const beforeDisplay =
            typeof row.before === "number"
              ? `${formatNumeric(row.before)}${unit}`
              : String(row.before ?? "").trim();
          const afterDisplay =
            typeof row.after === "number"
              ? `${formatNumeric(row.after)}${unit}`
              : String(row.after ?? "").trim();

          rows.push({
            label: typeof row.label === "string" ? row.label.trim() : "",
            before: beforeDisplay,
            after: afterDisplay,
            before_value: typeof beforeValue === "number" ? beforeValue : 0,
            after_value: typeof afterValue === "number" ? afterValue : 0,
            better,
          });
        });

        normalizedSlides.push({
          type: "delta",
          layout: slideLayout,
          kicker: typeof slide.kicker === "string" ? slide.kicker.trim() : "",
          title:
            typeof slide.title === "string" && slide.title.trim()
              ? slide.title.trim()
              : "Before & after",
          subtitle: typeof slide.subtitle === "string" ? slide.subtitle.trim() : "",
          rows,
        });
      } else if (type === "list") {
        for (const optStr of ["title", "kicker", "subtitle"]) {
          if (slide[optStr] !== undefined && slide[optStr] !== null && typeof slide[optStr] !== "string") {
            errors.push(`${prefix}.${optStr}: expected a string`);
          }
        }

        let ranked = false;
        if (slide.ranked !== undefined && slide.ranked !== null) {
          if (typeof slide.ranked !== "boolean") {
            errors.push(
              `${prefix}.ranked: expected a boolean (true or false), got ${JSON.stringify(slide.ranked)}`,
            );
          } else {
            ranked = slide.ranked;
          }
        }

        let normalizedStat = null;
        if (slide.stat !== undefined && slide.stat !== null) {
          const sPrefix = `${prefix}.stat`;
          if (!isPlainObject(slide.stat)) {
            errors.push(`${sPrefix}: expected an object with 'after' and 'label'`);
          } else {
            const st = slide.stat;
            if (typeof st.after !== "number" || !Number.isFinite(st.after)) {
              errors.push(
                `${sPrefix}.after: expected a finite number, got ${JSON.stringify(st.after)}`,
              );
            }
            if (st.before !== undefined && st.before !== null) {
              if (typeof st.before !== "number" || !Number.isFinite(st.before)) {
                errors.push(
                  `${sPrefix}.before: expected a finite number, got ${JSON.stringify(st.before)}`,
                );
              }
            }
            if (typeof st.label !== "string" || !st.label.trim()) {
              errors.push(`${sPrefix}.label: expected a non-empty string`);
            }
            for (const stOptStr of ["unit", "prefix"]) {
              if (
                st[stOptStr] !== undefined &&
                st[stOptStr] !== null &&
                typeof st[stOptStr] !== "string"
              ) {
                errors.push(`${sPrefix}.${stOptStr}: expected a string`);
              }
            }
            const stBetter = st.better ?? "higher";
            if (stBetter !== "higher" && stBetter !== "lower") {
              errors.push(`${sPrefix}.better: expected 'higher' or 'lower', got '${stBetter}'`);
            }

            normalizedStat = {
              before: typeof st.before === "number" ? st.before : null,
              after: typeof st.after === "number" ? st.after : 0,
              unit: typeof st.unit === "string" ? st.unit : "",
              prefix: typeof st.prefix === "string" ? st.prefix : "",
              label: typeof st.label === "string" ? st.label.trim() : "",
              better: stBetter,
            };
          }
        }

        if (!Array.isArray(slide.items) || slide.items.length === 0) {
          errors.push(`${prefix}.items: expected a non-empty array of strings`);
          return;
        }
        const items = [];
        slide.items.forEach((item, iIdx) => {
          const iPrefix = `${prefix}.items[${iIdx}]`;
          if (typeof item === "string" && item.trim()) {
            items.push({ label: item.trim(), detail: "" });
          } else if (isPlainObject(item) && typeof item.label === "string" && item.label.trim()) {
            items.push({
              label: item.label.trim(),
              detail: typeof item.detail === "string" ? item.detail.trim() : "",
            });
          } else {
            errors.push(`${iPrefix}: expected a non-empty string`);
          }
        });

        const hasExplicitTitle = typeof slide.title === "string" && slide.title.trim().length > 0;
        normalizedSlides.push({
          type: "list",
          layout: slideLayout,
          ranked,
          stat: normalizedStat,
          kicker: typeof slide.kicker === "string" ? slide.kicker.trim() : "",
          title: hasExplicitTitle ? slide.title.trim() : normalizedStat ? "" : "Highlights",
          subtitle: typeof slide.subtitle === "string" ? slide.subtitle.trim() : "",
          items,
        });
      } else {
        errors.push(
          `${prefix}.type: expected one of 'big-number', 'delta', 'list'; got ${JSON.stringify(type)}`,
        );
      }
    });
  }

  const hasBrand = brand !== null;
  if (duration !== null && normalizedSlides.length > 0) {
    const minDuration = computeMinDuration(normalizedSlides, summary, hasBrand);
    if (duration + 1e-9 < minDuration) {
      errors.push(
        `duration: ${duration}s is below the minimum ${minDuration}s required for ${normalizedSlides.length} slide(s)${summary ? " + summary" : ""} (${hasBrand ? "intro + " : ""}per-slide build + ${MIN_SETTLED_HOLD}s hold)`,
      );
    }
  }

  if (errors.length > 0) {
    throw new SpecValidationError(errors);
  }

  return {
    name: slug,
    rawName: raw.name.trim(),
    brand,
    counter,
    kicker: typeof raw.kicker === "string" ? raw.kicker.trim() : "",
    title: typeof raw.title === "string" ? raw.title.trim() : "",
    subtitle: typeof raw.subtitle === "string" ? raw.subtitle.trim() : "",
    source: typeof raw.source === "string" ? raw.source.trim() : "",
    url: typeof raw.url === "string" ? raw.url.trim() : "",
    footer: typeof raw.footer === "string" ? raw.footer.trim() : "",
    date: typeof raw.date === "string" ? raw.date.trim() : "",
    size,
    style,
    accent,
    layout,
    duration,
    summary,
    slides: normalizedSlides,
  };
}

export function hasFooter(spec) {
  return Boolean(spec?.url || spec?.footer || spec?.source || spec?.date);
}

export function resolveSizes(sizeFlag, specSize) {
  const value = (sizeFlag ?? specSize ?? "1:1").trim();
  if (value === "all") {
    return [SIZES["1:1"], SIZES["16:9"], SIZES["4:5"]];
  }
  if (!Object.prototype.hasOwnProperty.call(SIZES, value)) {
    throw new SpecValidationError(`--size: expected 1:1, 16:9, 4:5, or all; got '${value}'`);
  }
  return [SIZES[value]];
}

export function resolveStyle(styleFlag, specStyle) {
  const value = (styleFlag ?? specStyle ?? "dark").trim();
  if (!VALID_STYLES.includes(value)) {
    throw new SpecValidationError(`--style: expected 'dark' or 'light'; got '${value}'`);
  }
  return value;
}

export function resolveFormats(formatFlag) {
  const raw = formatFlag ?? "mp4,png,embed";
  const parts = String(raw)
    .split(",")
    .map((f) => f.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) {
    throw new SpecValidationError("--format: expected at least one of mp4, gif, png, embed");
  }
  const unique = [];
  for (const part of parts) {
    if (!VALID_FORMATS.includes(part)) {
      throw new SpecValidationError(
        `--format: unknown format '${part}'; expected comma-separated subset of ${VALID_FORMATS.join(",")}`,
      );
    }
    if (!unique.includes(part)) unique.push(part);
  }
  return unique;
}

function slideMinDuration(slideType) {
  if (slideType === "big-number") return 2.05;
  return 1.95; // delta, list
}

export function computeMinDuration(slides, includeSummary = true, includeIntro = true) {
  const slideSum = slides.reduce((sum, slide) => sum + slideMinDuration(slide.type), 0);
  const total =
    (includeIntro ? INTRO_MIN_DURATION : 0) +
    slideSum +
    (includeSummary ? SUMMARY_MIN_DURATION : 0);
  return Number(total.toFixed(3));
}

function allocateFrames(rawDurs, totalFrames, minFramesPerScene = null) {
  const sumRaw = rawDurs.reduce((s, d) => s + d, 0);
  const exact = rawDurs.map((d) =>
    sumRaw > 0 ? (d / sumRaw) * totalFrames : totalFrames / rawDurs.length,
  );
  const floorMin = totalFrames >= rawDurs.length ? 1 : 0;
  const floors = exact.map((e, i) => {
    const floorVal = Math.floor(e);
    const minF = minFramesPerScene ? minFramesPerScene[i] : floorMin;
    return Math.max(minF, floorVal);
  });

  let assigned = floors.reduce((s, f) => s + f, 0);
  if (assigned < totalFrames) {
    const remainders = exact
      .map((e, i) => ({ i, rem: e - floors[i] }))
      .sort((a, b) => b.rem - a.rem || a.i - b.i);
    let idx = 0;
    while (assigned < totalFrames) {
      floors[remainders[idx % remainders.length].i] += 1;
      assigned += 1;
      idx += 1;
    }
  } else if (assigned > totalFrames) {
    const order = exact
      .map((e, i) => ({ i, rem: e - floors[i] }))
      .sort((a, b) => a.rem - b.rem || b.i - a.i);
    let safety = assigned - totalFrames + rawDurs.length * 2;
    while (assigned > totalFrames && safety > 0) {
      safety -= 1;
      let trimmed = false;
      for (const item of order) {
        if (assigned <= totalFrames) break;
        if (floors[item.i] > floorMin) {
          floors[item.i] -= 1;
          assigned -= 1;
          trimmed = true;
        }
      }
      if (!trimmed) break;
    }
  }

  return floors;
}

export function buildTimelinePlan(spec, layouts = null, summary = spec.summary !== false) {
  const includeSummary = Boolean(summary);
  const hasIntro = Boolean(spec.brand);
  const showCounter = Boolean(spec.brand) && spec.counter !== false;
  const entries = [];

  if (hasIntro) {
    entries.push({
      id: "intro",
      type: "title-card",
      layout: "intro",
      naturalDur: INTRO_NATURAL_DURATION,
      minDur: INTRO_MIN_DURATION,
      fixed: true,
      slideNumber: null,
      data: {
        brand: spec.brand,
        title: spec.title,
        subtitle: spec.subtitle,
      },
    });
  }

  spec.slides.forEach((slide, idx) => {
    const defaultForType =
      !includeSummary && slide.type === "big-number" ? "plain" : SLIDE_LAYOUTS[slide.type][0];
    const slideLayout = layouts?.perSlide?.[idx] ?? slide.layout ?? defaultForType;
    let naturalDur;
    const minDur = slideMinDuration(slide.type);
    if (slide.type === "big-number") {
      // ~1.4-1.8s settle (count + optional bar) + >=1.4s hold + 0.16s exit; minDur preserves >=1.2s settled hold
      naturalDur = slideLayout === "plain" ? 3.2 : 3.4;
    } else if (slide.type === "delta") {
      // ~1.45s settle + >=1.5s hold + 0.16s exit; minDur preserves >=1.2s settled hold
      naturalDur = Number((3.15 + Math.min(0.45, Math.max(0, slide.rows.length - 3) * 0.15)).toFixed(2));
    } else {
      // list: ~1.35s settle + >=1.45s hold + 0.16s exit; minDur preserves >=1.2s settled hold
      naturalDur = Number((3.0 + Math.min(0.4, Math.max(0, slide.items.length - 4) * 0.12)).toFixed(2));
    }
    entries.push({
      id: `slide-${idx + 1}-${slide.type}`,
      type: slide.type,
      layout: slideLayout,
      naturalDur,
      minDur,
      fixed: false,
      slideNumber: idx + 1,
      data: slide,
    });
  });

  if (includeSummary) {
    entries.push({
      id: "summary",
      type: "summary",
      layout: layouts?.summary ?? "ranked",
      naturalDur: 2.8,
      minDur: SUMMARY_MIN_DURATION,
      fixed: false,
      slideNumber: null,
      data: {
        title: spec.title || spec.rawName,
        subtitle: spec.subtitle,
        slides: spec.slides,
      },
    });
  }

  const naturalTotal = Number(entries.reduce((sum, e) => sum + e.naturalDur, 0).toFixed(3));
  const minTotal = Number(entries.reduce((sum, e) => sum + e.minDur, 0).toFixed(3));

  if (spec.duration !== null && spec.duration + 1e-9 < minTotal) {
    throw new SpecValidationError(
      `duration: ${spec.duration}s is below the minimum ${minTotal}s required for ${spec.slides.length} slide(s)${includeSummary ? " + summary" : ""} (${hasIntro ? "intro + " : ""}per-slide build + ${MIN_SETTLED_HOLD}s hold)`,
    );
  }

  let cumTimes;

  if (spec.duration === null) {
    // Auto mode: never exceed AUTO_DURATION_CAP; round final total down to the 30 fps frame grid.
    const cappedTarget = Math.min(AUTO_DURATION_CAP, naturalTotal);
    const totalFrames = Math.min(
      AUTO_DURATION_CAP * FPS,
      Math.floor(cappedTarget * FPS + 1e-9),
    );
    const finalTotalSec = Number((totalFrames / FPS).toFixed(3));

    let rawDurs;
    let minFramesPerScene = null;

    if (finalTotalSec >= naturalTotal - 1e-9) {
      rawDurs = entries.map((e) => e.naturalDur);
    } else if (finalTotalSec >= minTotal - 1e-9 && naturalTotal > minTotal) {
      const slackRatio = (finalTotalSec - minTotal) / (naturalTotal - minTotal);
      rawDurs = entries.map((e) => e.minDur + (e.naturalDur - e.minDur) * slackRatio);
      const candidateMins = entries.map((e) => Math.ceil(e.minDur * FPS - 1e-9));
      if (candidateMins.reduce((s, f) => s + f, 0) <= totalFrames) {
        minFramesPerScene = candidateMins;
      }
    } else {
      // Compress intro and slide holds proportionally when even minTotal exceeds AUTO_DURATION_CAP.
      rawDurs = entries.map((e) => (e.minDur / minTotal) * finalTotalSec);
    }

    const frameCounts = allocateFrames(rawDurs, totalFrames, minFramesPerScene);
    cumTimes = [0];
    let accFrames = 0;
    for (let i = 0; i < frameCounts.length; i += 1) {
      accFrames += frameCounts[i];
      cumTimes.push(
        i === frameCounts.length - 1 ? finalTotalSec : Number((accFrames / FPS).toFixed(3)),
      );
    }
  } else {
    // Explicit duration: meet spec.duration exactly while respecting every scene's minimum.
    const targetTotal = Number(spec.duration.toFixed(3));
    let rawDurs;

    if (targetTotal >= naturalTotal - 1e-9) {
      if (hasIntro && entries.length > 1) {
        const introDur = entries[0].naturalDur;
        const restEntries = entries.slice(1);
        const restNatural = restEntries.reduce((s, e) => s + e.naturalDur, 0);
        const restTarget = targetTotal - introDur;
        rawDurs = [
          introDur,
          ...restEntries.map((e) => (e.naturalDur / restNatural) * restTarget),
        ];
      } else {
        rawDurs = entries.map((e) => (e.naturalDur / naturalTotal) * targetTotal);
      }
    } else {
      const slackRatio =
        naturalTotal > minTotal ? (targetTotal - minTotal) / (naturalTotal - minTotal) : 0;
      rawDurs = entries.map((e) => e.minDur + (e.naturalDur - e.minDur) * slackRatio);
    }

    cumTimes = [0];
    let acc = 0;
    for (let i = 0; i < rawDurs.length; i += 1) {
      acc += rawDurs[i];
      cumTimes.push(i === rawDurs.length - 1 ? targetTotal : Number(acc.toFixed(3)));
    }
  }

  const scenes = entries.map((entry, idx) => {
    const start = cumTimes[idx];
    const end = cumTimes[idx + 1];
    const dur = Number((end - start).toFixed(3));
    const isLast = idx === entries.length - 1;
    const isSlideScene = entry.type !== "title-card" && entry.type !== "summary";
    return {
      id: entry.id,
      type: entry.type,
      layout: entry.layout,
      start,
      duration: dur,
      isFirst: idx === 0,
      isLast,
      slideIndex:
        isSlideScene && showCounter
          ? `${String(entry.slideNumber).padStart(2, "0")} / ${String(spec.slides.length).padStart(2, "0")}`
          : "",
      data: entry.data,
    };
  });

  return {
    duration: cumTimes[cumTimes.length - 1],
    fps: FPS,
    scenes,
  };
}

export function buildRenderPlan(spec, options = {}) {
  const sizes = resolveSizes(options.size, spec.size);
  const style = resolveStyle(options.style, spec.style);
  const formats = resolveFormats(options.format);
  const outDir = path.resolve(options.out ?? "./data-share-out");
  const summary =
    options.summary !== undefined ? Boolean(options.summary) : spec.summary !== false;

  let shuffleInfo = null;
  let accentHex = spec.accent;
  if (options.shuffle) {
    shuffleInfo = resolveShuffle(options.shuffleSeed, spec, style);
    accentHex = shuffleInfo.accent;
  }

  const layouts = resolveLayouts(spec, {
    layout: options.layout,
    shufflePreset: shuffleInfo?.preset ?? null,
    summary,
  });

  const palette = resolvePalette(style, accentHex);
  const timeline = buildTimelinePlan(spec, layouts, summary);

  const outputs = [];
  for (const size of sizes) {
    for (const fmt of formats) {
      if (fmt === "png" && !summary) {
        spec.slides.forEach((_slide, idx) => {
          const nn = String(idx + 1).padStart(2, "0");
          const filename = `${spec.name}-${size.slug}-${style}-${nn}.png`;
          outputs.push({
            format: "png",
            size: size.key,
            slug: size.slug,
            style,
            slide: idx + 1,
            dims: { width: size.width, height: size.height },
            path: path.join(outDir, filename),
          });
        });
      } else {
        const ext = fmt === "embed" ? "html" : fmt;
        const filename = `${spec.name}-${size.slug}-${style}.${ext}`;
        outputs.push({
          format: fmt,
          size: size.key,
          slug: size.slug,
          style,
          dims: { width: size.width, height: size.height },
          path: path.join(outDir, filename),
        });
      }
    }
  }

  const publicBrand = spec.brand
    ? {
        ...(spec.brand.name ? { name: spec.brand.name } : {}),
        ...(spec.brand.logo ? { logo: spec.brand.logo } : {}),
        ...(spec.brand.logo_height !== null ? { logo_height: spec.brand.logo_height } : {}),
      }
    : null;
  const header = Boolean(spec.brand);
  const counter = header && spec.counter !== false;
  const footer = hasFooter(spec);

  return {
    name: spec.name,
    brand: publicBrand,
    header,
    counter,
    footer,
    title: spec.title || spec.rawName,
    style,
    summary,
    layout: layouts.name,
    layouts: {
      ...(summary ? { summary: layouts.summary } : {}),
      slides: layouts.perSlide,
    },
    ...(shuffleInfo ? { shuffle: { seed: shuffleInfo.seed, accent: shuffleInfo.accent } } : {}),
    palette,
    duration: timeline.duration,
    fps: timeline.fps,
    sizes: sizes.map((s) => ({ key: s.key, slug: s.slug, width: s.width, height: s.height })),
    formats,
    outDir,
    scenes: timeline.scenes.map((sc) => ({
      id: sc.id,
      type: sc.type,
      layout: sc.layout,
      start: sc.start,
      duration: sc.duration,
    })),
    outputs,
    _layouts: layouts,
    _timeline: timeline,
    _sizeObjs: sizes,
  };
}
