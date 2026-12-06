---
name: brain-handoff
description: Use at the end of a work session or before switching domains so the next conversation resumes with zero lost state.
---

# Brain Handoff

1. Update the active domain's `STATE.md` with verified progress, blockers, and immediate next actions.
2. Refresh `core/handoff.md` with a concise cross-domain summary (`<= 25 lines`) linking directly to modified domain files.
3. Log any newly accepted or rejected technical choices in `DECISIONS.md` with `[ACTIVE]` / `[REJECTED]` / `[SUPERSEDED]`.
4. Confirm `npm run lint` (or `brain_lint`) passes with zero broken wikilinks.
