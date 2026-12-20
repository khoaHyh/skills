---
name: data-share
description: Turn a few numbers, before/after pairs, a list of wins or a comparison into a crisp monochrome-plus-accent share card, short MP4 video, GIF or standalone HTML embed for Slack and social. Use when shipped work has a measurable before and after worth sharing, or when asked for a share card, stats graphic or short results clip.
---

# Data share

Turn a small YAML or JSON spec into animated MP4, two-pass palette GIF, full-resolution PNG card(s), and offline HTML embed. Zero npm dependencies; builds a temporary HyperFrames project, gates on `npx hyperframes check --json`, renders, and cleans up. Complete examples live in `examples/card-set.yaml`, `examples/release-stats.yaml`, `examples/ship-log.yaml`, and `examples/team-velocity.yaml`.

## 1. Run it

```sh
node data-share/scripts/data-share.mjs check spec.yaml
node data-share/scripts/data-share.mjs render spec.yaml \
  --size 1:1 --style dark --format mp4,gif,png,embed --out out/
```

Outputs are named `<name>-<1x1|16x9|4x5>-<dark|light>.<ext>` (with `summary: false` or `--no-summary`, PNGs are written one per slide as `<name>-<1x1|16x9|4x5>-<dark|light>-<NN>.png` where `NN` = `01`, `02`, …), followed by a JSON summary listing every written file (paths, byte sizes, dimensions, duration, embed snippets) on stdout. For multi-size or `--size all` renders, wrap the command in your machine's CPU-share wrapper (or `nice`) so Chromium and ffmpeg stay polite to interactive work.

## 2. Write the spec

YAML block style (or JSON). Quote hex colors (`"#E85CF0"`) and values containing `: `.

**Brand marks and footers are opt-in.** There is no built-in brand mark, no default wordmark, and no footer unless you set them. Omit `brand` to start cards directly on the kicker (no header row) and open videos straight on slide 1 (no intro scene). Set `brand` to a string (rendered as tracked uppercase text) or a `{ name, logo, logo_height }` map to add a header row and a ~0.8 s centered intro scene; `logo` is a path relative to the spec file (`.svg`, `.png`, `.jpg`/`.jpeg`, `.webp`), copied into `assets/` for video/PNG and inlined as a data URI in the HTML embed. The `01 / 03` slide counter appears only when a header is present (`counter: false` hides it even then). Footers (`url`/`footer`, `date`, `source`) render only when set; when omitted, there is no footer rule or row and fit-to-box uses that space.

```yaml
name: release-2-4            # required; output file stem (slugified)
# brand: Kestrel             # optional header + ~0.8 s intro (omit for no header/intro)
# brand:                     # or a map with optional text and/or logo image (svg/png/jpg/webp)
#   name: Acme               # optional tracked uppercase name
#   logo: logo.svg           # optional image path, relative to the spec file
#   logo_height: 40          # optional px at 1080 wide (default: 40)
# counter: false             # optional; hide "01 / 03" slide counter even when a header is shown
kicker: "RELEASE 2.4 · STATS" # optional small uppercase label above hero
title: "Kestrel 2.4 stats"   # optional card title (used when no big-number hero)
subtitle: "Median build time across 40 open-source repos"
# url: "kestrel.dev/releases" # optional bottom-left bold footer text (alias: footer; off by default)
# date: "Nov 18, 2026"        # optional bottom-right "Updated <date>" (off by default)
# source: "CI benchmark suite" # optional fallback footer / right-side attribution (off by default)
style: dark                  # dark (default) | light
accent: "#E85CF0"            # optional hex accent (default #E85CF0; contrast-checked)
summary: false               # true (default, single summary card) | false (card set; recommended for multi-slide specs)
layout: default              # optional preset: default | alt | bars | pair | plain | ranked | columns | rows | grid
duration: 10                 # optional total seconds (3–120; auto-timed <=60 s; explicit must meet content-adjusted minimum)
slides:                      # required non-empty list
  - type: big-number         # hero count (from before to after, or 0 to after)
    layout: plain            # plain (default when summary: false) | bars (default when summary: true) | pair
    # hold: 2.5              # optional settled hold override in seconds (0.5–30; overrides reading-time estimate)
    label: "Median incremental build time"
    before: 840              # optional numeric baseline (counts down when before > after)
    after: 210               # required finite number
    prefix: ""               # optional prefix (e.g. "$")
    unit: "ms"               # optional suffix (e.g. "ms", "%", "T", " lines")
    before_label: "down from" # optional (default: before); in plain layout renders "<before_label> <before>"
    after_label: "now"       # optional (default: now)
    better: lower            # higher (default) | lower (counts down from before to after)
  - type: delta              # before -> after rows; single-track bars sized to after / max
    title: "Pipeline timings"
    layout: ranked           # ranked (default, single-track horizontal bars) | columns
    rows:
      - label: "Cold build"
        before: "14.2 s"     # display string (or number)
        after: "4.8 s"
        before_value: 14.2   # numeric value for bar sizing (required for string before/after)
        after_value: 4.8
        better: lower        # higher (default) | lower
  - type: list               # numbered 01 02 ... items (string or { label, detail })
    kicker: "WHAT CHANGED"
    title: "Under the hood"
    layout: rows             # rows (default) | grid
    ranked: false            # false (default, uniform unranked items) | true (accent leader bar on 01)
    stat:                    # optional separated medium stat header above the list
      before: 174            # optional baseline number (rendered muted)
      after: 85              # required finite number (rendered in accent)
      unit: " lines"         # optional suffix
      label: "Median diff per PR" # required one-sentence label under the stat
      better: lower          # higher (default) | lower
    items:
      - label: "Content-addressed module graph"
        detail: "−68% work"
```

## 3. Pick templates and layouts

- **Card sets (`summary: false` or `--no-summary`)** — recommended for multi-slide specs so every card has room to breathe:
  - **Video:** when `brand` is set, a brief ~0.8 s centered brand intro; otherwise opens straight on slide 1. Each slide settles and holds cleanly according to its visible copy, ending on the last slide's settled frame (no summary scene). Auto duration is content-aware and capped at 60 s.
  - **PNG:** one settled PNG per slide, named `<name>-<size>-<style>-<NN>.png` (`01`, `02`, …).
  - **Embed:** `<name>-<size>-<style>.html` renders every card as its own static `<section>` in order.
  - `big-number` slides default to the `plain` layout (centered hero, plain sentence, muted baseline line, generous air).
- **Single summary card (`summary: true`, default for back-compat):** plays optional brand intro (only when `brand` is set) → each slide → a final `summary` scene combining the hero and data onto one frame; PNG and `embed.html` render that summary view.

**Timing, `hold:`, and `duration:`** Auto-timed plans size each slide's settled reading hold from its slide-visible prose (title, slide-specific kicker/subtitle, labels, custom `big-number` before/after labels, `delta` row labels and display values, `list` items/details, and `list` `stat.label`; repeated brand/counter/footer chrome is not counted) at ~3.3 words/sec, clamped to `1.2–8 s` (keeping ~1.6 s natural settled holds on very short slides so sparse heroes retain familiar ~3–3.4 s pacing). Reading hold is reserved **after** the slide's GSAP build finishes and before its exit transition; `data-share.mjs check` reports each slide scene's `buildDuration`, `settledHold`, `exitDuration`, `words`, and `targetHold` directly from the shared timing resolver used by the slide templates. Set optional per-slide `hold:` (`0.5–30` s) to override a slide's derived settled hold (values below the derived hold shorten the auto plan and minimum; values above lengthen them). Auto totals cap at `60 s` and round down to the `30 fps` frame grid: when natural durations exceed `60 s`, build slack compresses first while preserving content-adjusted holds; if the summed content-adjusted minima themselves exceed `60 s`, auto mode compresses intro and slide holds proportionally to fit inside `60 s` (set an explicit `duration:` up to `120 s` or lower per-slide `hold:` overrides when full reading holds are required). An explicit `duration:` (`3–120` s) is met exactly; if it falls below the summed content-adjusted minima (`0.6 s` intro when `brand` is set + per-slide compressed build/exit overhead of `0.85 s` for `big-number` or `0.75 s` for `delta`/`list` plus each slide's content-adjusted or `hold:` settled hold + `1.85 s` when `summary: true`), validation fails and reports the required minimum.

Horizontal comparison bars (`delta` `ranked`, `big-number` `bars`, and `summary`) use **single-track bars**: one full-width muted grey track representing `max(before_value, after_value)` with an accent fill sized to `after_value / max`. When `after < before`, the short accent fill sits inside the full-width `before` track; when `after > before`, the accent fills the track and a crisp notch marks the `before` value.

On `big-number` slides, when `before` is provided the hero numeral counts directly from `before` to `after` — counting **down** when `better: lower` (with `before > after`) and **up** when `after >= before` (or from `0` when `before` is omitted). Word units (such as `" lines"`) scale cleanly next to the numeral, and numbers format with locale thousands separators (`1,719`).

On `list` slides, items are **unranked by default** (`ranked: false`): every item renders uniformly with a muted `01 02 …` prefix, a thin muted left rule, and the bold `label` stacked strictly above its smaller muted `detail` in both `rows` and `grid` layouts. Set `ranked: true` to opt into the solid accent leader bar on item `01`. Add an optional `stat:` map (`before`, `after`, `unit`, `label`, `better`) to render a separated medium stat header (e.g. `174 → 85 lines`) above the section kicker and items.

| Slide type | Pick when | Layouts (`layout:`) |
| --- | --- | --- |
| `big-number` | One headline metric moved sharply | `plain` (default when `summary: false`: centered hero + sentence + muted baseline, no bars/chip) · `bars` (hero + single-track bar) · `pair` (hero + side-by-side pair) |
| `delta` | Comparing 2–5 before/after metrics | `ranked` (`01 02 …` single-track horizontal bars) · `columns` (paired vertical column chart) |
| `list` | Shipping wins, highlights, guardrails | `rows` (unranked thin-rule rows; `ranked: true` adds `01` accent bar) · `grid` (two-column numbered grid) |

Layouts adapt automatically per aspect ratio: stacked vertically at `1:1` (1080×1080) and `4:5` (1080×1350), and side-by-side split at `16:9` (1920×1080) (except `plain` `big-number`, which stays centered with full width).

## 4. Flags

- `--size 1:1|16:9|4:5|all` — canvas size(s); default `spec.size` or `1:1`.
- `--style dark|light` — `#0B0B0C` dark or `#FAFAFA` light dot-grid theme.
- `--layout <name>` — override layout across slides (`default`, `alt`, `bars`, `pair`, `plain`, `ranked`, `columns`, `rows`, `grid`).
- `--no-summary` — render as a card set (overrides `summary: true`; no summary scene, one PNG per slide, multi-card embed).
- `--shuffle [seed]` — deterministically pick a curated accent + layout pair from a seed (or `<name>:<style>` when omitted).
- `--format mp4,gif,png,embed` — comma-separated outputs (default `mp4,png,embed`).
- `--out <dir>` — output directory (default `./data-share-out`).
- `--quality draft|looks|delivery` — HyperFrames render quality (default `delivery`).
- `--gif-width <px>` / `--gif-fps <n>` — GIF scale cap and frame rate (defaults: `720` px, `15` fps).
- `--keep` — keep the generated temporary HyperFrames project directory and print its path.

## 5. GIF sizing

GIFs use a two-pass `ffmpeg` palette (`palettegen=stats_mode=diff` + `paletteuse=dither=bayer`). If a GIF exceeds 8 MB, the CLI warns and suggests lowering `--gif-width` (e.g. `540`) or `--gif-fps` (e.g. `12`), or shortening `duration`. Prefer MP4 with the PNG poster or `embed.html` when file weight matters.

## 6. Inspect before sharing

Never post without looking at the actual PNG and a contact sheet from the rendered MP4:

```sh
ffmpeg -y -i out/<name>-1x1-dark.mp4 -vf "fps=1,scale=360:-1,tile=4x4" out/sheet.png
```

Open both `out/<name>-1x1-dark.png` and `out/sheet.png`. Check that the hero number fits without clipping, no bar labels or column values collide, contrast holds on both the accent bar and muted text, and the final frame is completely settled. Fix copy or layout in the spec and re-render before sharing.
