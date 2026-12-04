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

A risky PR merges only on Khoa's exact-head approval. Your job is to make that decision fast and well-founded, at a volume of many PRs a day: a picture he gets in five seconds, one sentence, the decision, and a quiz he can tap through. A fluent page that sounds right is worthless; every claim on it is either proven, pointed at, or marked unchecked.

## Do the homework

Read the PR body, the full diff, the linked issue or ledger item, and the code it touches (callers, the transaction or job it runs in, the data it writes). If you built the change, have a fresh `explore` read the diff and the request and write the restatement and the invariant without seeing your summary, then reconcile. Use `blast-radius` for what it could break beyond the diff and the one fact it's safe because of, proved as far as is cheap: *stated*, *pointed at* (`file:line`), *walked*, *ran*, or *reproduced*. Any change that weakens CI, tests, or security controls is blocked, not ready.

## Write the brief: picture first, little prose

Fill [templates/brief.html](templates/brief.html); its top comment explains the picture format. Write in plain words (`breh`, `better-writing`): no jargon, no narrated diff, no risk score. Top to bottom:

1. **Picture.** One hand-drawn tldraw diagram of what the change does: before/after, or the flow from caller to data with the change highlighted. Boxes and arrows with an emoji and 2–6 words each, plus one or two sticky notes for the main risk. This is the brief's core; spend your effort here.
2. **One sentence** saying what it does, then the **risk colour** (high red, medium amber, low green) and **the ask**: "Merge `repo#N` at `<short sha>`?", or "Not yet" plus the one thing left.
3. **Six tiles, at most two lines each:** 💥 what it touches (chips; struck-through chips for what it doesn't), 🎯 try to break it (the one failure to disprove), 🛡 safe because (the one fact plus its proof level), ✅ proof (✅ ⏳ ⛔ checklist: the behavioral test that fails without the fix, exact-head CI, Sol review, recording for UI PRs), ↩️ if it breaks (rollback, two-way or one-way door), 👀 we watch (the signal after deploy).
4. **Quiz, 2–3 questions** (`defend-it`) on the lines that matter: what happens mid-deploy, what undo looks like, what still slips through. Three options each, one marked `data-right`, and a one-line why. Tapping an answer shows right or wrong and the why; wrong options must be plausible, not silly.
5. **Show details (collapsed).** Evidence links with what each proves and would miss, the one hunk to read, calls the agent made that the request didn't dictate, unchecked PR claims, release order, and the full head SHA.

**Batches.** Several held PRs go in one file: a grid of cards (picture thumbnail, risk colour, status, one sentence), blocked and riskiest first. Each card opens its full brief; still one decision per PR.

Check it renders before sending: the picture draws, the quiz answers, and it reads at phone width (390 px). Low-risk PRs auto-ship through `ship-pr` and get no brief.

Save it to `~/dev/pr-briefs/<yyyy-mm-dd>-<repo>-<n>.html` (or `-batch.html`). That folder sits inside the OpenCode workspace, so the browser panel can open it, and it isn't a git repo, so never commit it. When you ask Khoa, open the brief in the OpenCode browser panel with `browser.tabs.open` and that path, and tell him the path in one line.

## Approve, merge, follow through

After the quiz, ask with the question tool, one question per PR: header `Merge #N`, the exact head in the question, options `Merge (Recommended)` / `Hold` when ready. Wait in chat for the answer; don't relay it anywhere else. If the head moves before you merge, the answer is void: re-brief the change since the approved head and ask again.

On approval:

```sh
python3 -I ~/.config/opencode/scripts/ship-pr.py OWNER/REPO#N --khoa-approved <sha> --source "question:<session id> <date>"
```

`ship-pr` records the approval as a PR comment, keeps every other gate (Sol review, main health, freshness, green exact-head checks), and merges with `--match-head-commit`. Exit 3 means wait (schedule a skulk wake and rerun); exit 2 means held, so report why. After `merged`, watch the merge commit's CI and deploy until green (`ship-pr.py watch OWNER/REPO <merge-sha>` on a skulk wake) and fix forward on red with a `--fix-main` PR.
