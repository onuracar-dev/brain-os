---
name: brain-lint
description: Use when auditing Brain OS for broken wikilinks, stale active states, orphaned raw captures, or decision contradictions.
---

# Brain Lint & Reweave

1. Call `brain_lint` via MCP or run `npm run lint`.
2. Fix any broken `[[wikilinks]]` and inspect stale `STATE.md` files older than `staleDays`.
3. Synthesize orphaned `raw/captures/*.md` into their matching compiled domains or link them explicitly.
4. Resolve any `contradicts::` relations by updating `PLAYBOOK.md` and marking outdated rules `[SUPERSEDED]` in `DECISIONS.md`.
