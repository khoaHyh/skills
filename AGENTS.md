# Skill Source Repository

This repository is the canonical source for the custom skills it contains.

## Before Editing

1. Resolve the requested skill path with `realpath`.
2. Distinguish the authored source from installed, generated, or synchronized copies.
3. Check `skills-lock.json` when an installed copy records its upstream source.
4. Edit here only when this repository is the recorded source. Otherwise locate the owning repository or ask the user.

Edit the canonical source first; synchronize installed copies only through the authorized workflow below.

## Publishing And Syncing

- Edit first-party skills only in `~/dev/skills`, then publish to `khoaHyh/skills` and sync with `npx skills update`. Never edit the installed copies in macOS-dots.
- Keep each skill in `<skill-name>/SKILL.md`; the frontmatter `name` must match the directory.
- Edit in `~/dev/skills` on `main`, with no worktree or PR.
- Factory work under Khoa's standing grant (ledger `factory-simplification`) counts as publication approval; `t3-ship` and `t3-orchestrator` stay local and unpublished.
- Otherwise, until explicit publication approval, leave changes uncommitted and unpublished in this source checkout; do not overwrite installed copies for review.
- Only after explicit publication approval, commit/push and sync through the consumer's established `npx skills` workflow, preserving lockfile attribution.

## Skill Eval Results

- After a skill-creator eval run, commit a sanitized summary to `<skill>/evals/results/<YYYY-MM-DD>-<config>.md`: date, skill commit, model, configurations compared, n, pass rates and the decision it informed. This repository is public, so no eval prompts, transcripts, private names or customer data. Raw definitions and workspaces stay ignored.

## Verification

- Inspect `git status --short --branch --untracked-files=all`, `git diff --name-only`, and `git diff`.
- Read every untracked file explicitly because Git diffs omit its contents.
- Confirm every referenced skill exists at its published path or is being added in the same change.
- Confirm only canonical source files changed.
