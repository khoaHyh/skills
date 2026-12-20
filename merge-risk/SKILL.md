---
name: "merge-risk"
description: "Rate how risky it is to merge a PR (low, medium or high, with the reasons), or build an HTML risk report for 1–10 PRs. Use before presenting a PR for approval, before merging, or when asked 'is this safe to merge', 'how risky is this PR', or to triage several open PRs."
metadata:
  credits:
    skill: pr
    author: Matt Pocock
    url: "https://github.com/mattpocock/skills/blob/main/skills/engineering/pr/SKILL.md"
---
Output format:

```
**Merge risk: <low-medium-high>**

**<category>:** <verdict>
<list gaps that increase risk. Use bullets, keep succinct. Include links to relevant files as needed>

<...list all categories>
```

These are the **categories** and **verdicts** that affect risk, with descriptions of what "low risk" means:

- **Alignment (poor ⚠️ / decent 👀 / good ✅):** Code aligns with the description and source issue, when present. Behavior assumptions and drive-bys must be documented.
- **Impact (large ⚠️ / medium 👀 / small ✅):** Scope is contained and away from sensitive code paths.
  - Consider blast radius: potential impact or scope of the changes introduced by this PR. Consider all possibilities. Examples are layout shift, breakages for consumers, mobile responsiveness, etc.
  - Sensitive areas carry outsized risk regardless of diff size: auth, permissions, payments, PII, secrets, data migrations, dependency bumps, and infra or config changes. Flag any that are touched, and call out anything that widens access, weakens validation, or logs sensitive data.
- **Verification (poor ⚠️ / decent 👀 / good ✅):** Behavior is verified, where applicable.
  - Changes to the user experience **need** end-to-end proof as screenshots or recordings. Changes that could meaningfully affect performance **need** profiling. Prefer before-and-after evidence to standalone proof. When this coverage is lacking, it's a failure.
  - Edge cases must be tested, or documented when they aren't; review the code closely and link the user to relevant code when only documentation is present.
- **Rollback cost (high ⚠️ / medium 👀 / low ✅):** The code is reversible once merged. Consider one-way vs. two-way doors. You can walk back through two-way doors, but not one-way doors. A PR that is cheap to roll back is lower risk. Changes that involve destructive actions or hard-to-reverse decisions are one-way doors.
- **Error detection (poor ⚠️ / decent 👀 / good ✅ / N/A ✅):** If applicable, critical flows should be monitored; If this breaks in production, someone should find out before users report it. Look for swallowed errors or fallbacks that hide breakage.

Generate a risk score for merging this PR on a scale of low - medium - high.

Verdicts:

- ⚠️ = 3
- 👀 = 2
- ✅ = 1

Weights:

- Impact = 2x
- Verification = 2x
- Rollback cost = 1.5x
- Error detection = 1x
- Alignment = 1x

Score = Σ(score × weight) / Σ(weights).

- low: < 1.5
- medium: 1.5 – < 2.25
- high: ≥ 2.25

Keep the numerical score and its calculations internal; do not include them in the output.

## HTML report (batch of 1–10 PRs)

Use this mode when a reviewer needs to triage a batch of 1–10 PRs before shipping and wants a single self-contained offline HTML report.

### Workflow

1. **Gather read-only PR facts:**
   ```bash
   node <skill-dir>/scripts/report.mjs gather <pr...> [--repo owner/name] --out <facts.json>
   ```
   Pass PR numbers (with `--repo` or inside a checked-out repo) or full GitHub PR URLs. The script fetches metadata, closing issues, CI checks, and heuristic file `signals` via read-only `gh` calls. Treat `signals` as hints to inspect, never as verdicts.
2. **Inspect the actual changes and context:**
   Read `<facts.json>`, each PR's diff (`gh pr diff <number> --repo <owner/name>`), PR body, linked issues, and any local work-item or notes the user points to.
3. **Assess each PR using the rubric above:**
   - Score every category with the exact rubric words (`alignment` / `verification` / `errorDetection`: `poor|decent|good`, plus `n/a` for `errorDetection`; `impact`: `large|medium|small`; `rollback`: `high|medium|low`).
   - **Trade-offs & options considered:** only report what the PR, linked issue, or user-provided notes actually state. Never invent alternatives or rationale—if none are documented, leave `options` empty and record the gap under `unknowns`.
   - **Impact & blast radius:** look past the diff to callers, contracts, persisted data, config, and runtime timing. When a high-risk PR needs a code-proven safety check rather than a written estimate, use the `blast-radius` skill for that deep dive instead of speculating.
4. **Write the assessment JSON:**
   Include optional batch fields (`title`, `repo`, `generatedAt`, `notes`) and `prs[]` entries with:
   - `number`, `summary` (1–3 sentences), optional `repo`, `url`, `title`, `why`, `architecture`, `impact`
   - `lookFirst`: `[{ what, ref, why }]` (file path or `file:line`)
   - `verdicts`: `{ alignment, impact, verification, rollback, errorDetection }`, each `{ verdict, gaps: [...] }`
   - `tradeoffs: [...]`, `options: [{ option, verdict }]`, `blastRadius: [...]`, `unknowns: [...]`, `sources: [{ label, url }]`
5. **Render the HTML report:**
   ```bash
   node <skill-dir>/scripts/report.mjs render <assessment.json> --facts <facts.json> --out <report.html>
   ```
   The output location is the user's choice—always pass `--out <path>` (or redirect stdout) rather than assuming a fixed directory. The renderer validates the schema, ranks PRs high→low risk internally (without printing numeric scores), escapes all untrusted text, and outputs one zero-network HTML file.
6. **Hand back the report:**
   Share the rendered HTML file path and a brief summary of the highest-risk PRs and unknowns (still keeping internal numeric scores out of the summary).
