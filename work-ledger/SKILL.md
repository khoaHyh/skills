---
name: work-ledger
description: Read and update a ledger item for work that spans sessions (named items, multi-day PR work, incidents, handoffs). Not for one-off questions or single-session PRs.
---

# Work ledger

A ledger item is a note that outlives a session: what Khoa decided, what authority he gave, where the work stands, and what's next. Use it only for work that spans sessions. A single-session PR needs no item; the PR itself is the record.

Resolve the ledger before reading or writing, and stop on error:

```sh
LEDGER=$(node ~/.config/opencode/scripts/ledger.js path) || exit
```

Items live in `$LEDGER/items/<key>.md` (shape: `$LEDGER/_template.md`). Find one with `rg -il '<key>' "$LEDGER/items"`.

**Read:** treat Decisions and Authority as settled. Treat State as a dated claim; re-check what you depend on against live sources (`gh pr view`, `git log`) before acting.

**Write** only when something durable changes: a new decision or authority from Khoa (append a dated line with its source; never delete one, supersede it), or a handoff (rewrite State and Next to current truth in a few lines of pointers). No per-phase logs, evidence dumps, or progress narration. Keep secrets, customer data, and transcripts out.

```sh
node ~/.config/opencode/scripts/ledger.js commit <item.md> "<key>: <summary>"
node ~/.config/opencode/scripts/ledger.js push
```

Other sessions share the checkout; commit only your item. On a rejected push, fetch, reconcile, and retry once.

**Hand off** with a pointer: `Work item <key>.` plus any changed scope, authority, or proof target.
