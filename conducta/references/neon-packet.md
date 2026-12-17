# Neon packets and runs

Read this before writing a Neon packet or launching a build; conducta and computa both follow it.

## Sandbox

Neon edits files and runs tests, builds, linters and package scripts inside agy's sandbox, in its worktree only: no network, git, Docker, database or other services, push, `gh`, commit, or reads outside the worktree (a linked worktree's git metadata sits outside it). Headless runs auto-deny anything else and can end with no edits, so the packet's proof avoids those and tells Neon not to run them; you run them. Install dependencies before launch. One slice per packet; keep money, auth, migration and CI changes out unless the slice is exactly that.

`neon --test '<final gates>'` runs the repo's final gates once after Neon; Neon doesn't run them. Platform gates: `pnpm run --silent knip && NODE_OPTIONS=--max-old-space-size=4096 pnpm build:pr-ready --until=routes && NODE_OPTIONS=--max-old-space-size=4096 pnpm verify:pr --prebuilt --checks=typecheck` (Knip first; built output skews it).

## Packet

State the outcome, the invariants, the files (absolute under the checkout), repo skill paths, and the behavioral assertion with its focused test. Tell Neon to stop and report after 3 failed attempts at that test. Every packet ends with this line, which `neon` parses into the receipt:

```text
Finish: end your final message with "TESTS: <exact command> -> pass|fail".
```

Neon sees only skills passed with `--skill <name>` (one flag each) and can't read outside its worktree: name repo `.agents/skills/<name>/SKILL.md` paths, and paste a matched `~/dev/taste/<slug>` canvas's `:root` values, header rules and the pieces' CSS into the packet. Nothing Neon writes into a repo, PR body or comment carries local paths, session IDs or personal-tool names.

**Review fix packets** carry only the cited findings, each with its `file:line` and concrete failure. Never send nice-to-haves unless Khoa or the conductor picked one.

## Launch and receipts

- Default: `python3 -I ~/.config/opencode/scripts/neon <worktree> <packet> --heartbeat [--skill <name>]... --test '<final gates>' --commit '<msg>'`. `--commit` runs `git add -A`: use it only when every staged and unstaged change belongs to the task. `--model gemini-4-neon-xhigh` is for investigations only; builds use the default high.
- `neon` forwards no time budget, neither timeout defaults on, and a heartbeat can keep a stalled run alive. When a budget is needed, run `python3 -I ~/.config/opencode/scripts/computa-agy.py` from the checkout root with the packet on stdin and `--deadline-seconds` and/or `--stall-seconds`.
- In a foreground child shell, keep `--heartbeat` and stderr visible (don't redirect): the quiet watchdog kills a command silent for 10 minutes. Final gates log quietly, so when they may run that long, use a native background shell (`background: true`); Code Mode's `tools.shell` has no background option, so in Code Mode run that `neon` call from the owning primary, not a child.
- After any stop, confirm `agy` exited, then reconcile `HEAD`, index and the full diff; a receipt is not proof of edits. Use the receipt's status and test result, not exit 1 alone, to tell a blocked build from failed gates or commit.
- Don't relaunch a `blocked` or `fallback` run without new evidence. After `fallback (quota)` (exit 75), start no more builds until the Antigravity allowance resets.
- The receipt's log path stays in private records, never on GitHub.
