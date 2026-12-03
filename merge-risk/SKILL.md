---
name: "merge-risk"
description: "Use when a PR is held as risky (money, auth, migrations, CI, infra, agent instructions) or when Khoa asks how risky a PR or batch of PRs is: write a one-page visual brief per PR he can approve from, then merge on his exact-head answer."
metadata:
  credits:
    skill: pr
    author: Matt Pocock
    url: "https://github.com/mattpocock/skills/blob/main/skills/engineering/pr/SKILL.md"
---

# Merge risk

A risky PR merges only on Khoa's exact-head approval. Your job is to make that decision fast and well-founded: one page per PR that he can read in two minutes and that tells him what to try to disprove. A fluent page that sounds right is worthless; every claim on it is either proven, pointed at, or marked unchecked.

## Build the brief

Read the PR body, the full diff, the linked issue or ledger item, and the code it touches (callers, the transaction or job it runs in, the data it writes). If you built the change, have a fresh `explore` read the diff and the request and write the restatement and the invariant without seeing your summary, then reconcile.

Fill [templates/brief.html](templates/brief.html), one `<article>` per PR. For a batch, one file: blocked and highest-impact PRs first, still one decision per PR. Sections:

1. **Decision.** In your own words: the problem, the root intent behind the request, what changes, and what must not change. Why this fix in one or two lines; name an alternative only when it settles a real choice.
2. **Scope and blast radius.** Affected users, services, and data, including what grep won't show (wire formats, DB columns, jobs, flags, other repos). Add one small flow diagram (inline SVG or an ordered list of boxes) only for cross-system changes.
3. **Invariant and main risk.** The business rule or invariant the change must keep, and the one failure a reviewer should try to disprove. Find the one fact the change is safe because of and say how far you proved it: *stated*, *pointed at* (`file:line`), *walked* (the bad case can't be reached), *ran* (a script or test calls the real code), or *reproduced* in the running app. Mark anything weaker as unproven.
4. **Evidence.** The exact head SHA, the behavioral test that matters (it must fail without the fix), the exact-head CI run, any real-path check, and the Sol review. For each check, one line on what it proves and one defect it would still miss. Name the gaps. Evidence is proportional to the change's effect, not its size. A PR that changes a screen people use includes its `walkthrough` recording of the changed flow here; never a recording by default for backend changes.
5. **Review focus.** The single critical path or diff hunk to read, as a link. List decisions the agent made that the request didn't dictate (defaults, scope cuts, error paths) and any PR-body claim still unchecked.
6. **Release and recovery.** Deploy or migration caveats and ordering, the rollback (and whether it's a one-way door), the signal that would show it broke, and who watches it (you, after merge).
7. **Status.** Ready or blocked, and the exact question: "Merge `OWNER/REPO#N` at `<sha>`?"

Leave out risk scores, narrated diffs, and essays on alternatives. Any change that weakens CI, tests, or security controls is blocked, not ready.

**Teach, then quiz (medium or high risk).** Lead the brief by teaching the change: use `blast-radius` for what it could break beyond the diff and the one fact it's safe because of, proved as far as is cheap. After Khoa reads it, run a very short `defend-it` quiz, 2–3 questions on the consequential lines, so he understands the change before he OKs it. Low-risk PRs auto-ship through `ship-pr` and get neither.

Save it to `~/.local/share/pr-briefs/<yyyy-mm-dd>-<repo>-<n>.html` (or `-batch.html`), run `open <path>`, and tell Khoa the path in one line.

## Approve, merge, follow through

After the quiz, ask with the question tool, one question per PR: header `Merge #N`, the exact head in the question, options `Merge (Recommended)` / `Hold` when ready. Wait in chat for the answer; don't relay it anywhere else. If the head moves before you merge, the answer is void: re-brief the change since the approved head and ask again.

On approval:

```sh
python3 -I ~/.config/opencode/scripts/ship-pr.py OWNER/REPO#N --khoa-approved <sha> --source "question:<session id> <date>"
```

`ship-pr` records the approval as a PR comment, keeps every other gate (Sol review, main health, freshness, green exact-head checks), and merges with `--match-head-commit`. Exit 3 means wait (schedule a skulk wake and rerun); exit 2 means held, so report why. After `merged`, watch the merge commit's CI and deploy until green (`ship-pr.py watch OWNER/REPO <merge-sha>` on a skulk wake) and fix forward on red with a `--fix-main` PR.
