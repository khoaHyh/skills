#!/usr/bin/env node
/**
 * data-share CLI: turn a small YAML or JSON data spec into shareable MP4, GIF, PNG, and HTML embed assets.
 * Zero npm dependencies (Node 22+ builtins only); shells out to `npx hyperframes`, `ffmpeg`, and `ffprobe`.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  VALID_QUALITIES,
  SpecValidationError,
  buildRenderPlan,
  computeSlideSettledTime,
  parseSpecText,
  validateSpec,
} from "./spec.mjs";
import { generateHyperFramesProject, renderEmbedHtml } from "./render.mjs";

const GIF_WARN_BYTES = 8 * 1024 * 1024;

export function printHelp() {
  const text = `data-share — turn a YAML or JSON data spec into MP4, GIF, PNG, and HTML embed share assets

Usage:
  node data-share/scripts/data-share.mjs check <spec.yaml|spec.json> [flags]
  node data-share/scripts/data-share.mjs render <spec.yaml|spec.json> [flags]

Commands:
  check <spec>     Validate the spec and print the resolved render plan as JSON (no render)
  render <spec>    Generate HyperFrames project, run check gate, and render outputs

Flags:
  --size <size>       1:1 | 16:9 | 4:5 | all (default: spec.size or 1:1)
  --style <style>     dark | light (default: spec.style or dark)
  --layout <name>     default | alt | bars | pair | plain | ranked | columns | rows | grid
  --no-summary        Render as a card set (no summary scene; one PNG per slide; multi-card embed)
  --shuffle [seed]    Deterministically pick curated accent + layout (optional seed)
  --format <list>     Comma-separated: mp4,gif,png,embed (default: mp4,png,embed)
  --out <dir>         Output directory (default: ./data-share-out)
  --keep              Keep generated temporary HyperFrames project(s) and print path(s)
  --gif-width <px>    Max GIF width in pixels (default: 720)
  --gif-fps <fps>     GIF frame rate (default: 15)
  --quality <level>   HyperFrames quality: draft | looks | delivery (default: delivery)
  --help, -h          Show this help text
`;
  process.stdout.write(text);
}

export function parseCliArgs(argv) {
  const args = {
    command: null,
    specPath: null,
    size: undefined,
    style: undefined,
    layout: undefined,
    noSummary: false,
    shuffle: false,
    shuffleSeed: null,
    format: undefined,
    out: undefined,
    keep: false,
    gifWidth: 720,
    gifFps: 15,
    quality: "delivery",
    help: false,
  };

  const positionals = [];
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--help" || token === "-h") {
      args.help = true;
    } else if (token === "--keep") {
      args.keep = true;
    } else if (token === "--no-summary") {
      args.noSummary = true;
    } else if (token === "--size") {
      args.size = requireFlagValue(argv, ++i, "--size");
    } else if (token.startsWith("--size=")) {
      args.size = token.slice("--size=".length);
    } else if (token === "--style") {
      args.style = requireFlagValue(argv, ++i, "--style");
    } else if (token.startsWith("--style=")) {
      args.style = token.slice("--style=".length);
    } else if (token === "--layout") {
      args.layout = requireFlagValue(argv, ++i, "--layout");
    } else if (token.startsWith("--layout=")) {
      args.layout = token.slice("--layout=".length);
    } else if (token === "--shuffle") {
      args.shuffle = true;
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("-")) {
        const looksLikeSpec = /\.(?:ya?ml|json)$/i.test(next);
        const looksLikeCmd = next === "render" || next === "check";
        if (positionals.length >= 2 || (!looksLikeCmd && !looksLikeSpec)) {
          args.shuffleSeed = argv[++i];
        }
      }
    } else if (token.startsWith("--shuffle=")) {
      args.shuffle = true;
      const val = token.slice("--shuffle=".length);
      args.shuffleSeed = val.length > 0 ? val : null;
    } else if (token === "--format") {
      args.format = requireFlagValue(argv, ++i, "--format");
    } else if (token.startsWith("--format=")) {
      args.format = token.slice("--format=".length);
    } else if (token === "--out" || token === "-o") {
      args.out = requireFlagValue(argv, ++i, token);
    } else if (token.startsWith("--out=")) {
      args.out = token.slice("--out=".length);
    } else if (token === "--gif-width") {
      args.gifWidth = parsePositiveInt(requireFlagValue(argv, ++i, "--gif-width"), "--gif-width");
    } else if (token.startsWith("--gif-width=")) {
      args.gifWidth = parsePositiveInt(token.slice("--gif-width=".length), "--gif-width");
    } else if (token === "--gif-fps") {
      args.gifFps = parsePositiveInt(requireFlagValue(argv, ++i, "--gif-fps"), "--gif-fps");
    } else if (token.startsWith("--gif-fps=")) {
      args.gifFps = parsePositiveInt(token.slice("--gif-fps=".length), "--gif-fps");
    } else if (token === "--quality") {
      args.quality = requireFlagValue(argv, ++i, "--quality");
    } else if (token.startsWith("--quality=")) {
      args.quality = token.slice("--quality=".length);
    } else if (token.startsWith("-")) {
      throw new SpecValidationError(`Unknown flag '${token}'. Run with --help for usage.`);
    } else {
      positionals.push(token);
    }
  }

  if (!VALID_QUALITIES.includes(args.quality)) {
    throw new SpecValidationError(
      `--quality: expected one of ${VALID_QUALITIES.join(", ")}; got '${args.quality}'`,
    );
  }

  args.command = positionals[0] ?? null;
  args.specPath = positionals[1] ?? null;
  if (positionals.length > 2) {
    throw new SpecValidationError(`Unexpected extra argument '${positionals[2]}'`);
  }
  return args;
}

function requireFlagValue(argv, index, flag) {
  const val = argv[index];
  if (val === undefined || val.startsWith("-")) {
    throw new SpecValidationError(`Flag '${flag}' requires a value`);
  }
  return val;
}

function parsePositiveInt(raw, flag) {
  if (!/^\d+$/.test(String(raw).trim())) {
    throw new SpecValidationError(`${flag}: expected a positive integer, got '${raw}'`);
  }
  const n = Number.parseInt(raw, 10);
  if (n <= 0) {
    throw new SpecValidationError(`${flag}: expected a positive integer, got '${raw}'`);
  }
  return n;
}

function runCmd(bin, cmdArgs, options = {}) {
  const res = spawnSync(bin, cmdArgs, {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    ...options,
  });
  if (res.error) {
    throw new Error(`Failed to execute '${bin}': ${res.error.message}`);
  }
  return res;
}

function extractJsonObject(text) {
  const trimmed = String(text ?? "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return null;
  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return null;
  }
}

function collectCheckIssues(report) {
  const errors = [];
  const warnings = [];
  const sections = ["lint", "runtime", "layout", "motion", "contrast", "craft"];

  for (const section of sections) {
    const block = report?.[section];
    if (!block) continue;
    const list = Array.isArray(block)
      ? block
      : Array.isArray(block.findings)
        ? block.findings
        : Array.isArray(block.errors)
          ? block.errors
          : [];
    for (const item of list) {
      const defaultSev = section === "craft" ? "warning" : "error";
      const sev = String(item.severity ?? item.level ?? defaultSev).toLowerCase();
      const msg = `[${section}] ${item.code ?? item.rule ?? "issue"}: ${item.message ?? JSON.stringify(item)}`;
      if (sev === "error") errors.push(msg);
      else if (sev === "warning" || sev === "warn") warnings.push(msg);
    }
    if (Array.isArray(block.warnings)) {
      for (const item of block.warnings) {
        const msg = `[${section}] ${item.code ?? item.rule ?? "warning"}: ${item.message ?? JSON.stringify(item)}`;
        warnings.push(msg);
      }
    }
  }
  return { errors, warnings };
}

function runHyperFramesCheck(projectDir) {
  const res = runCmd("npx", ["hyperframes", "check", projectDir, "--json"]);
  const report = extractJsonObject(res.stdout) ?? extractJsonObject(res.stderr);

  if (report) {
    const { errors, warnings } = collectCheckIssues(report);
    if (warnings.length > 0) {
      process.stderr.write(`HyperFrames check warnings (${warnings.length}):\n`);
      for (const w of warnings) process.stderr.write(`  - ${w}\n`);
    }
    if (res.status !== 0 || report.ok === false || errors.length > 0) {
      const detail =
        errors.length > 0
          ? errors.map((e) => `  - ${e}`).join("\n")
          : (res.stderr || res.stdout || "HyperFrames check failed with non-zero exit code").trim();
      throw new Error(`HyperFrames check failed:\n${detail}`);
    }
    return report;
  }

  if (res.status !== 0) {
    throw new Error(
      `HyperFrames check failed (exit ${res.status}):\n${(res.stderr || res.stdout || "").trim()}`,
    );
  }
  return null;
}

function probeMedia(filePath) {
  const res = runCmd("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height:format=duration",
    "-of",
    "json",
    filePath,
  ]);
  if (res.status !== 0) {
    return { dims: null, duration: null };
  }
  const parsed = extractJsonObject(res.stdout);
  const stream = parsed?.streams?.[0];
  const width = typeof stream?.width === "number" ? stream.width : null;
  const height = typeof stream?.height === "number" ? stream.height : null;
  const rawDur = parsed?.format?.duration;
  const duration =
    rawDur !== undefined && Number.isFinite(Number(rawDur))
      ? Number(Number(rawDur).toFixed(3))
      : null;
  return {
    dims: width && height ? { width, height } : null,
    duration,
  };
}

function renderMp4(projectDir, mp4Path, quality) {
  const res = runCmd("npx", [
    "hyperframes",
    "render",
    projectDir,
    "--quality",
    quality,
    "--output",
    mp4Path,
  ]);
  if (res.status !== 0) {
    throw new Error(
      `HyperFrames render failed (exit ${res.status}):\n${(res.stderr || res.stdout || "").trim()}`,
    );
  }
  if (!fs.existsSync(mp4Path)) {
    throw new Error(`HyperFrames render completed but did not write ${mp4Path}`);
  }
}

function extractPngFromMp4(mp4Path, pngPath, seekSec, actualDuration = null) {
  const clamped =
    actualDuration !== null && Number.isFinite(actualDuration)
      ? Math.max(0, Math.min(Math.max(0, actualDuration - 0.05), seekSec))
      : Math.max(0, seekSec);
  const res = runCmd("ffmpeg", [
    "-y",
    "-i",
    mp4Path,
    "-ss",
    clamped.toFixed(3),
    "-frames:v",
    "1",
    "-update",
    "1",
    pngPath,
  ]);
  if (res.status !== 0 || !fs.existsSync(pngPath)) {
    throw new Error(
      `ffmpeg PNG extraction failed (exit ${res.status}):\n${(res.stderr || res.stdout || "").trim()}`,
    );
  }
}

function capturePngSnapshot(projectDir, pngPath, seekSec, tag = "summary") {
  const snapDir = path.join(projectDir, `.snap-out-${tag}`);
  fs.mkdirSync(snapDir, { recursive: true });
  const clamped = Math.max(0, seekSec).toFixed(3);
  const res = runCmd("npx", [
    "hyperframes",
    "snapshot",
    projectDir,
    "--at",
    clamped,
    "--no-end",
    "--output",
    snapDir,
  ]);
  if (res.status !== 0) {
    throw new Error(
      `HyperFrames snapshot failed (exit ${res.status}):\n${(res.stderr || res.stdout || "").trim()}`,
    );
  }
  const pngFile = fs
    .readdirSync(snapDir)
    .find((name) => name.toLowerCase().endsWith(".png"));
  if (!pngFile) {
    throw new Error(`HyperFrames snapshot did not produce a PNG in ${snapDir}`);
  }
  fs.copyFileSync(path.join(snapDir, pngFile), pngPath);
}

function encodeGifFromMp4(mp4Path, gifPath, tmpDir, gifWidth, gifFps) {
  const palettePath = path.join(tmpDir, "palette.png");
  const scaleExpr = `scale='min(${gifWidth},iw)':-1:flags=lanczos`;

  const pass1 = runCmd("ffmpeg", [
    "-y",
    "-i",
    mp4Path,
    "-vf",
    `fps=${gifFps},${scaleExpr},palettegen=stats_mode=diff`,
    palettePath,
  ]);
  if (pass1.status !== 0 || !fs.existsSync(palettePath)) {
    throw new Error(
      `ffmpeg GIF palette pass failed (exit ${pass1.status}):\n${(pass1.stderr || "").trim()}`,
    );
  }

  const pass2 = runCmd("ffmpeg", [
    "-y",
    "-i",
    mp4Path,
    "-i",
    palettePath,
    "-lavfi",
    `fps=${gifFps},${scaleExpr}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle`,
    "-loop",
    "0",
    gifPath,
  ]);
  if (pass2.status !== 0 || !fs.existsSync(gifPath)) {
    throw new Error(
      `ffmpeg GIF encode pass failed (exit ${pass2.status}):\n${(pass2.stderr || "").trim()}`,
    );
  }
}

function loadAndValidateSpec(specPath) {
  const resolved = path.resolve(specPath);
  if (!fs.existsSync(resolved)) {
    throw new SpecValidationError(`Spec file not found: ${specPath}`);
  }
  const rawText = fs.readFileSync(resolved, "utf8");
  const parsed = parseSpecText(rawText, resolved);
  return { resolved, spec: validateSpec(parsed, { baseDir: path.dirname(resolved) }) };
}

function buildEmbedHints(writtenOutputs, spec) {
  const hints = {};
  const mp4 = writtenOutputs.find((o) => o.format === "mp4");
  const png = writtenOutputs.find((o) => o.format === "png");
  const embed = writtenOutputs.find((o) => o.format === "embed");

  if (mp4) {
    const posterAttr = png ? ` poster="${path.basename(png.path)}"` : "";
    const ratio = mp4.size.replace(":", "/");
    hints.video = `<video src="${path.basename(mp4.path)}"${posterAttr} controls playsinline muted loop style="max-width:100%;aspect-ratio:${ratio}"></video>`;
  }
  if (embed) {
    const ratio = embed.size.replace(":", "/");
    const maxW = embed.size === "16:9" ? 800 : 540;
    const title = (spec.title || spec.rawName).replace(/"/g, "&quot;");
    hints.iframe = `<iframe src="${path.basename(embed.path)}" title="${title}" style="width:100%;max-width:${maxW}px;aspect-ratio:${ratio};border:0;border-radius:16px" loading="lazy"></iframe>`;
  }
  return hints;
}

export function runCli(argv) {
  const args = parseCliArgs(argv);
  if (args.help || !args.command) {
    printHelp();
    return 0;
  }

  if (args.command !== "check" && args.command !== "render") {
    throw new SpecValidationError(
      `Unknown command '${args.command}'. Expected 'check' or 'render'. Run with --help for usage.`,
    );
  }
  if (!args.specPath) {
    throw new SpecValidationError(
      `Command '${args.command}' requires a spec file path (YAML or JSON).`,
    );
  }

  const { resolved: specAbsPath, spec } = loadAndValidateSpec(args.specPath);
  const plan = buildRenderPlan(spec, {
    size: args.size,
    style: args.style,
    layout: args.layout,
    summary: args.noSummary ? false : undefined,
    shuffle: args.shuffle,
    shuffleSeed: args.shuffleSeed,
    format: args.format,
    out: args.out,
  });

  if (args.command === "check") {
    const publicPlan = {
      ok: true,
      spec: specAbsPath,
      name: plan.name,
      brand: plan.brand,
      header: plan.header,
      counter: plan.counter,
      footer: plan.footer,
      title: plan.title,
      style: plan.style,
      summary: plan.summary,
      layout: plan.layout,
      layouts: plan.layouts,
      ...(plan.shuffle ? { shuffle: plan.shuffle } : {}),
      palette: {
        bg: plan.palette.bg,
        fg: plan.palette.fg,
        muted: plan.palette.muted,
        accent: plan.palette.accent,
        accentText: plan.palette.accentText,
        heroColor: plan.palette.heroColor,
      },
      duration: plan.duration,
      fps: plan.fps,
      sizes: plan.sizes,
      formats: plan.formats,
      outDir: plan.outDir,
      scenes: plan.scenes,
      outputs: plan.outputs,
    };
    process.stdout.write(`${JSON.stringify(publicPlan, null, 2)}\n`);
    return 0;
  }

  // render command
  fs.mkdirSync(plan.outDir, { recursive: true });
  const writtenOutputs = [];
  const warnings = [];
  const keptTempDirs = [];

  const needsMp4Render = plan.formats.includes("mp4") || plan.formats.includes("gif");
  const needsHyperFrames = needsMp4Render || plan.formats.includes("png");

  for (const size of plan._sizeObjs) {
    const stem = `${spec.name}-${size.slug}-${plan.style}`;
    let tmpDir = null;

    try {
      if (needsHyperFrames) {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `data-share-${stem}-`));
        process.stderr.write(`[data-share] Building ${size.key} (${plan.style}) project...\n`);
        generateHyperFramesProject(
          tmpDir,
          spec,
          size,
          plan.style,
          plan.palette,
          plan._timeline,
          plan._layouts,
        );

        process.stderr.write(`[data-share] Checking ${size.key} (${plan.style}) with HyperFrames...\n`);
        runHyperFramesCheck(tmpDir);

        let mp4SourcePath = null;
        let probedMp4Duration = null;
        if (needsMp4Render) {
          mp4SourcePath = plan.formats.includes("mp4")
            ? path.join(plan.outDir, `${stem}.mp4`)
            : path.join(tmpDir, `${stem}.mp4`);
          process.stderr.write(`[data-share] Rendering MP4 (${args.quality})...\n`);
          renderMp4(tmpDir, mp4SourcePath, args.quality);
          const probedMp4 = probeMedia(mp4SourcePath);
          probedMp4Duration = probedMp4.duration ?? plan.duration;

          if (plan.formats.includes("mp4")) {
            const stat = fs.statSync(mp4SourcePath);
            writtenOutputs.push({
              format: "mp4",
              size: size.key,
              style: plan.style,
              path: mp4SourcePath,
              bytes: stat.size,
              duration: probedMp4Duration,
              dims: probedMp4.dims ?? { width: size.width, height: size.height },
            });
          }
        }

        if (plan.formats.includes("png")) {
          if (plan.summary) {
            const pngPath = path.join(plan.outDir, `${stem}.png`);
            const seekSec = Math.max(0, (probedMp4Duration ?? plan.duration) - 0.15);
            process.stderr.write(`[data-share] Extracting settled summary PNG...\n`);
            if (mp4SourcePath) {
              extractPngFromMp4(mp4SourcePath, pngPath, seekSec, probedMp4Duration);
            } else {
              capturePngSnapshot(tmpDir, pngPath, seekSec, "summary");
            }
            const stat = fs.statSync(pngPath);
            const probed = probeMedia(pngPath);
            writtenOutputs.push({
              format: "png",
              size: size.key,
              style: plan.style,
              path: pngPath,
              bytes: stat.size,
              duration: null,
              dims: probed.dims ?? { width: size.width, height: size.height },
            });
          } else {
            const slideScenes = plan._timeline.scenes.filter(
              (sc) => sc.type !== "title-card" && sc.type !== "summary",
            );
            process.stderr.write(
              `[data-share] Extracting ${slideScenes.length} settled slide PNGs...\n`,
            );
            slideScenes.forEach((slideScene, idx) => {
              const nn = String(idx + 1).padStart(2, "0");
              const pngPath = path.join(plan.outDir, `${stem}-${nn}.png`);
              const seekSec = computeSlideSettledTime(slideScene);
              if (mp4SourcePath) {
                extractPngFromMp4(mp4SourcePath, pngPath, seekSec, probedMp4Duration);
              } else {
                capturePngSnapshot(tmpDir, pngPath, seekSec, `slide-${nn}`);
              }
              const stat = fs.statSync(pngPath);
              const probed = probeMedia(pngPath);
              writtenOutputs.push({
                format: "png",
                size: size.key,
                style: plan.style,
                slide: idx + 1,
                path: pngPath,
                bytes: stat.size,
                duration: null,
                dims: probed.dims ?? { width: size.width, height: size.height },
              });
            });
          }
        }

        if (plan.formats.includes("gif")) {
          const gifPath = path.join(plan.outDir, `${stem}.gif`);
          process.stderr.write(
            `[data-share] Encoding two-pass palette GIF (max ${args.gifWidth}px, ${args.gifFps} fps)...\n`,
          );
          encodeGifFromMp4(mp4SourcePath, gifPath, tmpDir, args.gifWidth, args.gifFps);
          const stat = fs.statSync(gifPath);
          const probed = probeMedia(gifPath);
          const mb = (stat.size / (1024 * 1024)).toFixed(2);
          process.stderr.write(`[data-share] GIF written: ${gifPath} (${mb} MB)\n`);
          if (stat.size > GIF_WARN_BYTES) {
            const msg = `GIF ${path.basename(gifPath)} is ${mb} MB (> 8 MB). Shrink with --gif-width 540 --gif-fps 12 (or shorter duration).`;
            warnings.push(msg);
            process.stderr.write(`[data-share] Warning: ${msg}\n`);
          }
          writtenOutputs.push({
            format: "gif",
            size: size.key,
            style: plan.style,
            path: gifPath,
            bytes: stat.size,
            duration: probed.duration ?? plan.duration,
            dims: probed.dims,
          });
        }
      }

      if (plan.formats.includes("embed")) {
        const embedPath = path.join(plan.outDir, `${stem}.html`);
        const html = renderEmbedHtml(
          spec,
          size,
          plan.style,
          plan.palette,
          plan._layouts,
          plan.summary,
        );
        fs.writeFileSync(embedPath, html, "utf8");
        const stat = fs.statSync(embedPath);
        writtenOutputs.push({
          format: "embed",
          size: size.key,
          style: plan.style,
          path: embedPath,
          bytes: stat.size,
          duration: null,
          dims: { width: size.width, height: size.height },
        });
      }
    } finally {
      if (tmpDir) {
        if (args.keep) {
          keptTempDirs.push(tmpDir);
          process.stderr.write(`[data-share] Kept temporary project: ${tmpDir}\n`);
        } else {
          fs.rmSync(tmpDir, { recursive: true, force: true });
        }
      }
    }
  }

  const embedHints = buildEmbedHints(writtenOutputs, spec);
  if (embedHints.iframe) {
    process.stderr.write(`[data-share] Embed hint: ${embedHints.iframe}\n`);
  }
  if (embedHints.video) {
    process.stderr.write(`[data-share] Video hint: ${embedHints.video}\n`);
  }

  const summary = {
    ok: true,
    spec: specAbsPath,
    name: spec.name,
    style: plan.style,
    summary: plan.summary,
    layout: plan.layout,
    accent: plan.palette.accent,
    ...(plan.shuffle ? { shuffle: plan.shuffle } : {}),
    outputs: writtenOutputs,
    embedHints,
    warnings,
    ...(keptTempDirs.length > 0 ? { keptTempDirs } : {}),
  };
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  return 0;
}

const isMain =
  process.argv[1] && path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);

if (isMain) {
  try {
    const code = runCli(process.argv.slice(2));
    process.exit(code);
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    process.exit(1);
  }
}
