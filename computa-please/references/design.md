# Design

Shared design-arena source of truth across OpenCode and T3. Adapted from pstack's `architect` and `arena` skills ([cursor/plugins](https://github.com/cursor/plugins/tree/main/pstack), MIT).

## Tiers

| Decision class | Arena | Writers | Judge |
| --- | --- | --- | --- |
| Reversible or cheap | None — choose directly, or prototype when a run can answer the fork | — | — |
| Standard consequential (architecture, module seam, or pattern) | Yes | Gemini 4 Carbon High, Claude Opus High | GPT 6.2 Sol Max |
| High-stakes (money, auth, stored data, wire formats, cross-service seams, or explicit user request) | Yes | Claude Fable High, Gemini 4 Carbon High | GPT 6.2 Astra XHigh |

- **Claude weekly usage cap:** substitute Claude Opus High for Claude Fable High when Claude weekly usage is over about 70%. If there is no reliable same-account 7-day usage reading, the conductor makes and records that judgment in session—do not guess a percentage or require an automated lookup.
- **Judge independence:** the judge must come from a different model family than both writers.
- **Pin and record separately:** pin the chosen tier before launching writers. Record the tier, any Fable-to-Opus conductor judgment, and the resolved model + effort per role in session, kept separate from the blind brief.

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

Keep the selected tier and report any missing, blocked, or unusable route. Do not fall back to a different model beyond the Claude usage guard.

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

Minimal factory mappings for the tiers above:

- **OpenCode:** invoke `architect` and `judge` with explicit subagent model overrides: `claude-agent/opus#high`, `claude-agent/fable#high`, `openai/gpt-6.2-sol#max`, `openai/gpt-6.2-astra#xhigh`. For Gemini 4 Carbon High, OpenCode installations configured with the local read-only adapter run `python3 -I ~/.config/opencode/scripts/arena-carbon.py` with the same sanitized writer brief on stdin. Verify the adapter is available before use. It runs `agy -p` with `gemini-4-carbon-high` and native `agy` login rather than inherited credential variables. Use the JSON `candidate` only when `status` is `success`; if the adapter is missing or blocked, treat Carbon as unavailable.
- **T3:** map the shared tiers natively through `orchestrator_capabilities` and async `delegate_task` with resolved model and effort.
