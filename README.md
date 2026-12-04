# Skills

My collection of markdown files and scripts that I give to agents to hopefully do what I expect.

## Catalog

- **ground-rules**: Shared scope, authority, and proof rules; harness adapters load this small universal layer.
- **subtract**: Simplify a codebase or selected changes while preserving required behavior, or prune a finished PR back to the minimum durable change for its agreed problem.
- **review-remediation**: Resolve a frozen set of PR feedback with evidence-backed root-cause fixes and version-matched research where needed.
- **observability-logging**: Add the least production telemetry needed using structured logs, OpenTelemetry spans/events, bounded metrics, safe fields, and exact-once error recording.
- **computa-please**: Builder steps: smallest durable change, proportionate proof, a Sol review, then `ship-pr` merge followed through deploy.
- **merge-risk**: Grade a PR's merge risk on five verdicts (alignment, impact, verification, rollback cost, error detection), or render a self-contained HTML triage report for a batch of 1–10 PRs ranked by risk, with what changed, design, trade-offs, blast radius and what to look at first. Adapted from Warp's merge-risk skill (MIT), credited to Matt Pocock's `pr` skill.
- **pr-brief**: For a PR `merge-risk` judges medium or high risk, whenever it's shown to Khoa or needs his approval, write a picture-first brief per PR (a hand-drawn tldraw diagram, one sentence, the risk colour and the ask, six short tiles, a tap-to-answer quiz, details collapsed; a card grid for batches), saved to `~/dev/pr-briefs/` and opened in the OpenCode browser panel, get Khoa's exact-head approval, then merge and follow through. Credited to Matt Pocock's `pr` skill; the brief folds in ideas from pstack's blast-radius (MIT) and Addy Osmani's "Critical thinking when agents do the work".
- **impact-report**: Measure whether a shipped change moved a metric against a same-day baseline and a control, then render before/after chart PNGs and post them to Slack.
- **work-ledger**: Keep a short note per multi-session work item in `~/dev/ledger` (sourced decisions, authority, state, next) and hand off with a one-line pointer.
- **motion-film**: Direct a high-energy animated short from real material: a ten-question director's grill, a story mined from the sources, game-feel motion (trauma shake, hit-stop, slams), a beat-synced mix and shutter blur, rendered as code with HyperFrames. Motion rules adapted from [psychopomp](https://github.com/kitlangton/psychopomp) (MIT).
- **film-spells**: A book of spells for short-film craft: about 140 canonical staging, camera, editing, comedy, animation, sound and 2D-to-3D terms, each with its meaning, a direction-note incantation, when to cast it and a cut-out-puppet example, behind a "the thing where…" reverse index. Inspired by lauren (@poteto)'s "learn new words" and dax (@thdxr)'s spell-book post.
- **conducta**: Orchestrate from one thread: dispatch Neon builders, keep every PR Sol-reviewed and shipped through `ship-pr`, brief Khoa on risky PRs, and report status on request.
- **walkthrough**: Film one real user flow across screens with per-beat captions; used for the recording a UI PR shows Khoa before it's marked ready.
- **blast-radius**: Find what a change could break beyond its diff and prove the one fact it's safe because of by running real code. Adapted from [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT).
- **defend-it**: Examine the user on a change or document an agent produced before they merge or sign off, so they own it instead of rubber-stamping it. Practices adapted from Addy Osmani's "Critical thinking when agents do the work".
- **data-share**: Turn a few numbers or a before/after into a crisp share card, short video, GIF or HTML embed for Slack and social.
