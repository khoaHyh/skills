---
name: computa-please
description: "Builder procedure: deliver the accepted outcome with the smallest durable change, a Sol review, proportionate proof, and a ship-pr merge followed through deploy."
disable-model-invocation: true
---

# Computa Please

Follow `ground-rules` for scope, authority, and proof. This skill owns the builder's steps.

## Build

- Work in a task worktree (`worktrees`); stage only task-owned changes. A clear request needs no interview or spec.
- Neon builds: run `python3 -I ~/.config/opencode/scripts/neon <worktree> <packet> --heartbeat --test '<final gates>' --commit '<msg>'` with a packet from conducta's neon-packet template (the same command a conductor's swarm script runs), then reconcile `HEAD`, index, and full diff yourself. A receipt is not proof of edits.
- Fix root causes at their owning layer with evidence. A temporary unblock ships only as its own labeled change linking the real fix.
- Before building auth, testing, CI, or integration machinery, check the vendor's current documented path with `find-docs`.
- Never add the owner's personal harness (factory tooling, ledger, personal agents or skills) to team repos. The repo's own skills, AGENTS.md, lint, CI and tests follow the normal process.
- Compute: run bounded builds and tests under `python3 -I ~/.config/opencode/scripts/cpu-share.py -- <cmd>` (shell timeout ≥ 50 min, to outlast cpu-share's 45-minute wait for a slot), and long secret-free suites on the VM via `~/dev/macOS-dots/opencode/scripts/vm-run`. To wait on CI or a timer, schedule `skulk when pr-checks|gh-run … --every 60s --no-check` and end the turn; never sleep-poll.
- Shell: Write shell commands OpenCode's scanner can parse: balanced quotes, no trailing backslash. An unparseable command is denied at once ("rewrite it"); rewrite it, or put the logic in a script file and run that.

**Pick skills before building.** Scan every installed skill (your skill list, which covers the personal skills repo and dotfiles) and the repo's own `.agents/skills/`, and use the ones this change needs: for UI, the design and taste skills it needs, plus, when matching a reference, its `~/dev/taste/<slug>` canvas pasted into the packet (values, rules, needed pieces); for proof, the repo's matching `verify-*` skill. Neon sees no skills on its own, so pass each chosen installed skill with its own `--skill <name>` on `neon`, and name each repo skill's `.agents/skills/<name>/SKILL.md` path in the packet for Neon to read and follow.

Also route when it changes the approach: `diagnosing-bugs` (unclear bug, failed fix), `codebase-design` and [design](references/design.md) (expensive seam or pattern decisions), `statechart` (flows, retries, lifecycles), `simplify` (delete concepts, or prune a finished diff to scope), `emil-design-eng` / `mobile-native` / `animate-expo` (UI and motion), `review-remediation` (existing feedback), `gh-stack` (dependent PRs).

## Prove

Proof is the exact-head CI result plus the one behavioral assertion that matters, cited once in the PR, following the repo's matching `verify-*` skill when there is one. Reuse CI instead of re-running suites locally; add a test only for a meaningful gap, and a regression test must fail without the fix. For a straightforward bug: reproduce it, fix it, recheck the original failing path.

## Sol review (before ready, at most 2 rounds so reviews can't loop)

Every PR gets one, run exactly as [references/sol-review.md](references/sol-review.md) says: its prompt (must fix tagged P0–P3, nice to have, confidence 1–5) with the diff, head, intent and rules, plus the last reviewed head and its findings on round 2. Hard cap: 2 Sol rounds per PR: no third round, no confirmation pass, and never ask Khoa for one.

Think critically about each finding rather than taking them all: always fix P0 and P1; fix P2/P3 only when you judge it worth it, and note why in one line when you don't. Fix packets cite the `file:line` and the failure, fix only that in the smallest way, add at most one focused test per finding, and touch nothing else. Never send nice-to-haves unless Khoa or the conductor picks one. If the PR has grown more than 2× since its first reviewed head, show the conductor the growth before round 2.

Post one PR comment per reviewed head in the reference's format, with its `round` and highest open severity. After the final round (round 2, or round 1 if clean), `ship-pr` merges unless an open finding on the exact head is P1 or higher. If you push fixes after round 2, post the reference's `sol-fixes:v1` note for the new head instead of another review. Report code lines and test lines separately in receipts and the PR body.

Never put local filesystem paths, scratch paths, session IDs or personal-tool names in a PR body or comment. Evidence goes on GitHub itself: attach screenshots and short clips with `gh pr comment <N> --attach <file>` (gh 2.99+), or link a CI artifact. If it can't be uploaded, describe what was shown in one line and leave the path out.

## Ship

New PRs start as drafts, with the body from `pr-body` against the final diff. A PR that changes a screen people use gets a short recording of the changed flow (`walkthrough`) before ready; hand it to the conductor and mark ready only after Khoa's OK (backend-only PRs skip this). When proof and the Sol review are done, mark the PR ready and run:

```sh
python3 -I ~/.config/opencode/scripts/ship-pr.py OWNER/REPO#N
```

| Exit | Meaning | Do |
| --- | --- | --- |
| 0 `merged` | Merged at the exact head | Follow it through deploy (below). |
| 3 `wait` | CI pending, branch just updated from main, or main red | Schedule a skulk wake on the PR checks and rerun. |
| 2 `held` | `risky`, `ci-red`, `no-sol-review`, `conflict`, `review-required-admins-enforced`, … | Fix what's yours (red CI, conflict, missing review, `sol-p1-open`). For `approved-head-behind`, don't update the branch; re-run failed jobs with `gh run rerun <id> --failed`, never close/reopen. Report `risky` and admin-enforced holds to the conductor, who judges it with `merge-risk` and briefs Khoa with `pr-brief` for medium or high risk. |

Merge only through `ship-pr`; never `gh pr merge` by hand, never force-push, never push to main. `ship-pr` works in any of Khoa's repos and names the repo; risky paths (including Terraform and IaC) always wait for Khoa's exact-head approval.

**After merge, stay on it.** Watch the merge commit with `python3 -I ~/.config/opencode/scripts/ship-pr.py watch OWNER/REPO <merge-sha>` on skulk wakes until every run, including the deploy (Platform: `Deploy: Production` follows `CI`), is green. On red, open a fix-forward PR with the root-cause fix, ship it with `--fix-main`, and tell the conductor. Report the PR, merge SHA, and deploy result when done. When the change has a measurable before and after (speed, counts, cost, lines), add a `data-share` card to the PR or report.
