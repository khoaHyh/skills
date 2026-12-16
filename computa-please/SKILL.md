---
name: computa-please
description: "Builder rules: deliver the accepted outcome with the smallest durable change, a cross-family review, proof, and a ship-pr merge followed through deploy."
disable-model-invocation: true
---

# Computa Please

For PR work, also read `~/.config/opencode/AGENTS.md` → "Reviews and merges"; it holds the review cap, the risky paths and the merge rules.

## Build

- Work in a task worktree (`worktrees`). Stage only task-owned changes; `neon --commit` runs `git add -A`, so use it only when every staged and unstaged change belongs to the task. A clear request needs no interview or spec.
- Neon builds: before writing a packet, read and apply [neon-packet](../conducta/references/neon-packet.md) (`~/.agents/skills/conducta/references/neon-packet.md`): sandbox limits, skill handoff, Platform gates, the final `TESTS:` line, launch budgets, liveness and receipts. Run `python3 -I ~/.config/opencode/scripts/neon <worktree> <packet> --heartbeat [--skill <name>]... --test '<final gates>' --commit '<msg>'`, then reconcile `HEAD`, index and the full diff yourself.
- A temporary unblock ships only as its own labeled change linking the real fix.
- Before building auth, testing, CI or integration machinery, check the vendor's current documented path (`find-docs`).
- Never add the owner's personal harness (factory tooling, ledger, personal agents or skills) to team repos; their own skills, AGENTS.md, lint, CI and tests follow the normal process.
- Compute: bounded builds and tests run under `python3 -I ~/.config/opencode/scripts/cpu-share.py -- <cmd>` with a shell timeout of at least 50 minutes (its slot wait is 45); long secret-free suites run on the VM via `~/dev/macOS-dots/opencode/scripts/vm-run`. Wait on CI or timers with `skulk when pr-checks|gh-run … --every 60s --no-check` and end the turn; never sleep-poll.
- Shell commands must parse for OpenCode's scanner (balanced quotes, no trailing backslash); an unparseable one is denied at once, so rewrite it or use a script file.
- For proof, follow the repo's `verify-*` skill. For expensive seam or pattern decisions, see [design](references/design.md).

## Prove

Proof is the exact-head CI result plus the one behavioral assertion that matters, cited once in the PR. Reuse CI rather than re-running suites locally.

## Review

Run it as [references/review.md](references/review.md) says. Always fix P0/P1; note in one line why you skip any P2/P3; never send nice-to-haves unless Khoa or the conductor picks one. Fix only the cited findings. If the PR has grown more than 2× since its first reviewed head, show the conductor before round 2; past 2× at any point, including after round 2, stop and report the growth. Record each reviewed head with `ship-pr record-review` as the reference says, never as a PR comment; for fixes pushed after round 2, record a fixes note (`record-fixes`) instead of another review.

## Ship

Only a persistent session ships (primary or `subagent` tool). A Code Mode `agent()` child closes when it returns, so it stops at the build receipt, checkout, head and proof and leaves the rest to its conductor.

PRs start as drafts with a `pr-body` body. A PR that changes a screen people use gets a `walkthrough` recording of the changed flow; hand it to the conductor and mark ready only after Khoa's OK (backend-only skips this). Before marking ready, require behavioral proof and valid review evidence for the current head (its recorded review, or the recorded fixes note after round 2). Then mark ready and run `python3 -I ~/.config/opencode/scripts/ship-pr.py OWNER/REPO#N`; it prints `result`, `reason` and `detail`:

- Exit 0 `merged`: follow it through deploy.
- Exit 3 `wait`: schedule a skulk wake on the checks and rerun; for `wait/main-red`, wait on default-branch recovery, not the PR checks. Outside OpenCode, use native CI waits or hand off to the conductor.
- Exit 2 `held`: fix what's yours (red CI, conflict, missing review, `sol-p1-open`). For `approved-head-behind`, don't update the branch; `gh run rerun <id> --failed`, never close/reopen. Report `risky` and `review-required-admins-enforced` holds to the conductor; never alter protections to clear a hold.

After merge, run `python3 -I ~/.config/opencode/scripts/ship-pr.py watch OWNER/REPO <merge-sha>` on skulk wakes until every run, including the deploy (Platform: `Deploy: Production` follows `CI`), is green. On red, open a root-cause fix-forward PR, ship it with `python3 -I ~/.config/opencode/scripts/ship-pr.py OWNER/REPO#N --fix-main`, and tell the conductor. Report the PR, merge SHA and deploy result; log pointers stay in private receipts.
