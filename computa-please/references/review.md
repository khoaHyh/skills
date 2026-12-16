# PR review

The caller's side. The reviewer's own instructions (severities, evidence standard, output, round-2 rules) live once, in the `reviewer` agent.

- **Family rule:** the reviewer comes from a different model family than whoever wrote the PR's code. Neon (Gemini) builds and fixes every PR, so the `reviewer` agent is a Claude model. Claude agents don't write PR code, and a head that mixes Claude and Neon code has no eligible reviewer, so never create one: if Neon can't build, wait or report. A head written only by Claude is reviewed by Neon instead, and its fixes stay with Claude: put the diff, inputs and the body of `~/.config/opencode/agents/reviewer.md` in a scratch git repo, copy in the callers, contracts and tests it needs (Neon can't read outside the repo), run `python3 -I ~/.config/opencode/scripts/neon <scratch> <packet> --heartbeat` with a packet asking for the review in `REVIEW.md` and no other edits, and post that.
- **Run it:** in OpenCode, `agent(<inputs>, { agent: "reviewer" })`. Outside OpenCode, hand off to the owning conductor and hold ready; never post a marker for a review that didn't run.
- **Send:** the base-to-head diff, the head SHA, the PR's intent or linked issue, and the applicable `AGENTS.md` and rules. On round 2, also the last reviewed head and that review's findings.
- **When:** on the current head, before marking ready. Hard cap: 2 rounds per PR (round 2 reviews the fixes and anything new); no third round, no confirmation pass, and never ask Khoa for one. `ship-pr` reads only the markers: it can't tell whether a review really ran or count rounds, so the review and the cap are yours to keep.
- **Risky PRs** (money, auth, migrations, CI, infra, agent instructions): round 1 of a Neon-built PR also runs the same reviewer on the Fable high seat (never above high) (`agent(<inputs>, { agent: "reviewer", model: "claude-agent/fable#high" })`); outside OpenCode, route it through the conductor. Start no new Fable work once the weekly Claude meter passes 70% used; skip it then. Both reviews' findings go into one fix packet; the marker and ship-pr's gate stay the primary reviewer's.

## PR comment

The marker names `sol-review:v1` and `sol-fixes:v1` are historical; `ship-pr` parses them, so keep them exactly.

Post one comment per reviewed head. Omit empty optional sections. `verdict` is `clean` when no must-fix is open, else `findings`; `max` is the highest open severity (`none` when clean). After the final round, `ship-pr` merges unless the exact head's marker has `max` P0 or P1.

````markdown
## Review · Confidence: N/5

<One-line reason, including material verification limits.>

### Must fix
- **P1** [`path/file.ts:42`](https://github.com/OWNER/REPO/blob/FULL_HEAD_SHA/path/file.ts#L42): <concrete failure>. Fix: <smallest fix>.

**Prior blockers:** <unresolved / resolved / not verifiable, with links>.

<details>
<summary>Nice to have</summary>

- <Brief, nonblocking observation; never auto-applied.>

</details>

```mermaid
flowchart LR
  A[Changed component] --> B[Affected boundary]
```

<!-- sol-review:v1 {"head":"<40-char sha>","round":1,"verdict":"clean|findings","max":"P0|P1|P2|P3|none","confidence":N} -->
````

## Fixes after the final round

When the builder pushes fixes after round 2, it posts a note instead of a third review: the commits since the reviewed head, which findings each fixes, and what it left open and why. ship-pr merges it only if the new head descends from the reviewed head and `open` is P2, P3 or none.

```markdown
Fixes after review round 2: <commit> fixes <finding>; left open: <P2/P3 finding, one-line reason>.

<!-- sol-fixes:v1 {"reviewed":"<round-2 head>","head":"<new head>","open":"P0|P1|P2|P3|none"} -->
```
