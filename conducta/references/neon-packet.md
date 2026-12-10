# Neon packet template

Neon edits files and runs commands inside agy's terminal sandbox: tests, builds, linters, and package scripts in its worktree, with no network and no reads outside the worktree. It can't push, use `gh`, merge, or commit; `neon --test <final gates>` runs the repo's final gates once after it, and `--commit` commits after that. In platform the gates are `pnpm run --silent knip && NODE_OPTIONS=--max-old-space-size=4096 pnpm build:pr-ready --until=routes && NODE_OPTIONS=--max-old-space-size=4096 pnpm verify:pr --prebuilt --checks=typecheck` (Knip before the build; built output skews it). It also has no Docker, no database or other services, and no git (a linked worktree's git metadata sits outside the sandbox). Headless runs auto-deny any command outside the sandbox and can end the run with no edits. So the packet's proof must run without those (unit tests, typecheck, lint), and must tell Neon not to run Docker, database-backed suites or git; you run those outside Neon. Install dependencies in the worktree before launch. Keep each packet to one slice.

```text
Outcome: <the one change, in plain words, and why>
Design and invariants: <what must stay true; the seam to change; what not to touch>
Files: <paths to change or read first, absolute under the checkout>
Repo skills to read and follow: <.agents/skills/<name>/SKILL.md paths, e.g. the matching verify-* or web-first-design; or none>
Constraints: smallest durable change; root cause, not a band-aid; no personal tooling in team repos; keep money, auth, migration, and CI changes out unless this slice is exactly that.
Proof: <the behavioral assertion that counts; the focused test that fails without the change>. Run that test while you work and fix failures for at most 3 attempts, so a stuck build reports back instead of looping; if it still fails, stop and report. Don't run the final gates; `neon --test` runs them once after you.
Finish: end your final message with "TESTS: <exact command> -> pass|fail".
```

**Review fix packets** carry Sol's P0/P1 must-fix items and any P2/P3 you judge worth fixing: for each, the `file:line`, the concrete failure, and "fix only this, in the smallest way; add at most one focused test; touch nothing else". Never send nice-to-haves unless Khoa or you picked one. Reject a fix diff much larger than its finding.

Never put local filesystem paths, scratch paths, session IDs or personal-tool names in anything Neon writes into the repo, a PR body or a comment.

Pass each installed skill the change needs with its own `--skill <name>`: Neon sees no skills otherwise. For UI, that means the design and taste skills it needs, and, when matching a reference, its `~/dev/taste/<slug>` canvas pasted into the packet (its `:root` values, header rules and the pieces' CSS), since Neon can't read it there; for proof, the repo's `verify-*` skill path above. A PR that changes a screen people use needs a `walkthrough` recording shown to Khoa before ready; you make it after the build, not Neon. The same goes for the PR brief: before you show Khoa a PR, judge it with `merge-risk`, and for medium or high risk show it with `pr-brief`.
