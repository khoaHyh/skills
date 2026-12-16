# Design

Design-arena procedure. Adapted from pstack's `architect` and `arena` skills ([cursor/plugins](https://github.com/cursor/plugins/tree/main/pstack), MIT).

## Tiers

First ask whether the call is hard or hard to reverse. If not, decide directly. If so, pick the tier below.

| Decision class | Arena | Writers | Judge |
| --- | --- | --- | --- |
| Neither hard nor hard to reverse | None — decide directly, or prototype when a run can answer the fork | — | — |
| Hard or hard to reverse (architecture, module seam, pattern; including high-stakes: money, auth, stored data, wire formats, cross-service seams) | Yes | Claude Fable High, Claude Opus High | Gemini 4 Neon High |

- **Judge independence:** the judge must come from a different model family than both writers.
- **Claude weekly meter:** stop starting new Fable work once the weekly Claude meter passes 70% used, because Fable draws from the same weekly pool faster and Opus needs the rest to keep every thread running until reset. Past 70%, use Claude Opus High in Fable's seat.
- **Pin and record separately:** pin the chosen tier before launching writers. Record the tier and the resolved model + effort per role in session, kept separate from the blind brief.

## Frame

Ground with `explore`: owners, callers, invariants, constraints the design must honor, and the repository's established example of each pattern the design touches. Distill this into a sanitized, self-contained grounding brief—never include raw transcripts or credentials.

Before any candidate exists, write 3–6 gradeable criteria for this decision. Always include one for the agent contributor: the next change will come from an agent that sees only the files it opened, copies the nearest example, and takes the shortest path that compiles. Prefer the design where a change that looks right from one file is right for the whole repository.

## Candidates

Launch the two pinned writers in parallel in fresh contexts with the same sanitized, self-contained grounding and writer brief. Neither sees the other's output. Do not assign opposing stances or constraints; diversity comes from independent contexts and model families, not forced disagreement. Never call implementation agents to draft.

Writer brief, included verbatim after the decision and sanitized grounding:

> You are one of two independent writers producing a candidate design for this decision. Do not edit files. Produce the best design you can; do not hedge toward a safe middle or try to differ from another writer. Sketch, don't implement: types, signatures, and module layout, with placeholder bodies and pseudocode only where logic is tricky. Return:
>
> - `Usage`: written first. Two or three realistic call sites in the caller's code; the shape must agree with them.
> - `Shape`: data structures first, then signatures and module layout. Name the seam, the invariants the types encode, where input is validated, and each piece of state's single owner.
> - `Depth`: what the interface hides, what remains exposed to callers, and why the interface is no larger than needed.
> - `Extension`: how an agent that sees only the files it opened and copies the nearest example would make the next likely change, and why that path is right for the whole repository.
> - `Tradeoffs`: one line each, "we accept X in exchange for Y."
> - `Rejected`: one structurally different whole design you considered and why it lost.
> - `Open facts`: facts a run could settle that would change the design.

## Judge

Shuffle candidates into labels A and B independently of authorship, and strip all attribution, model references, and primary preference from the blinded packet. Keep the resolved model + effort record outside the blind brief.

Score each candidate against every criterion and the red flags below, then record `Primary pick: <label>` with its decisive reason before seeing the judge's verdict. Send the judge only the sanitized grounding, criteria, red flags, and blinded candidates—never the primary's pick; primary scoring can proceed while the judge runs.

Verify the judge is from a different model family than every writer in the run.

## Decide

Keep the selected tier and report any missing, blocked, or unusable route. Do not fall back to a different model.

- **Same pick:** adopt that base. Graft at most two parts from the other candidate or the judge's sketch, rewritten so the result follows one design.
- **Split with primary:** write the one fact or assumption the primary and judge disagree on. Settle it with a prototype or probe when a run can; otherwise ask the user with a recommendation. Do not run debate rounds.
- **One usable writer:** Continue only with a valid independent judge. Record the run as single-writer.
- **No valid independent judge:** report as **unjudged**, not a passed arena. Do not treat the primary's pick alone as a passed arena.

Record in session (separately from the blind brief):
- `Arena: tier=<standard|high-stakes>; writers=<model+effort>, <model+effort|unavailable>; judge=<model+effort|unavailable>[; usage=<conductor judgment>]`
- `Decision: <label> (+ grafts); <agreed | split on <fact>, settled by <probe | user>>[; single-writer (<unavailable route>)]` or `Decision: unjudged (no valid independent judge)`

## Red flags

A red flag is a reason to revise or reject a shape.

- **Shallow module:** callers coordinate several calls for one operation, or options expose internal stages.
- **Information leakage:** one representation, policy, or wire type is known in more than one module.
- **Temporal decomposition:** modules split by execution order rather than by the knowledge they own.
- **Pass-through layer:** a method forwards the same shape without adding policy or adaptation.
- **Split ownership:** more than one module writes the same state or keeps its own copy.
- **Two ways to do one task:** agents copy whichever they find first, so both keep gaining callers.
- **Importable internals:** an outside caller can import internals, so the shortest compiling path bypasses the interface.
- **Hand-synced lists:** adding an item means editing several lists; derive them from one, or fail the build when they disagree.

## Scrap

During implementation, the same workaround in unrelated places, escape hatches needed to compile, or callers needing the module's internal rules mean the design is wrong. Stop, re-ground on what was built, and rerun this procedure; the new design should be smaller than the old before it grows.

## Routing

`architect` uses its configured model; the second writer is `architect` on `claude-agent/fable#high` (never above high). Both writers are Claude, so the judge must be Neon: put the criteria, the blind candidates and the body of `~/.config/opencode/agents/judge.md` in a scratch git repo and run `python3 -I ~/.config/opencode/scripts/neon <scratch> <packet> --heartbeat` with a packet asking for the verdict in `VERDICT.md` and no other edits. The `judge` agent (Claude) may judge only when no writer is Claude. Past 70% of the weekly Claude meter, the Fable writer seat moves to Opus High (above).
