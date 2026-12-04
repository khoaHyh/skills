# Neon packet template

Neon edits files only: it can't run commands, tests, Git, or `gh`. `neon --test` runs your proof command and `--commit` commits after it. Keep each packet to one slice.

```text
Outcome: <the one change, in plain words, and why>
Design and invariants: <what must stay true; the seam to change; what not to touch>
Files: <paths to change or read first, absolute under the checkout>
Repo skills to read and follow: <.agents/skills/<name>/SKILL.md paths, e.g. the matching verify-* or web-first-design; or none>
Constraints: smallest durable change; root cause, not a band-aid; no personal tooling in team repos; keep money, auth, migration, and CI changes out unless this slice is exactly that.
Proof: <the behavioral assertion; write or extend the test that fails without the change>
Finish: end your final message with "TESTS: <what you added or expect the test command to show>".
```

Pass every installed skill that fits with its own `--skill <name>` (up to 12): Neon sees no skills otherwise. For UI, that means the design and taste skills; for proof, the repo's `verify-*` skill path above. A PR that changes a screen people use needs a `walkthrough` recording shown to Khoa before ready; you make it after the build, not Neon.
