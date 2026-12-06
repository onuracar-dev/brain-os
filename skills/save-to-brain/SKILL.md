---
name: save-to-brain
description: Use ONLY when the user explicitly asks at the end of a session in ANY project folder to persist their work, decisions, setup recipes, or milestones into their local Brain OS vault (e.g. "save to brain", "beyne kaydet", "save this to brain-os"). Never load or touch the Second Brain during normal coding turns.
---

# Save to Brain (Zero-Bloat Cross-Workspace Skill)

> Target Brain OS Path: `{{BRAIN_OS_PATH}}`

## Core Rule — Zero Context Bloat
- **NEVER** trigger or read the Brain OS folder during normal coding turns. Keep 100% of your active context dedicated to the current repository.
- Activate **ONLY** when the user explicitly asks to save session outcomes into their Second Brain.

## Procedure
1. Read ONLY `{{BRAIN_OS_PATH}}/index.md` to see existing domains.
2. Identify the matching domain under `{{BRAIN_OS_PATH}}/domains/` (or create a clean new `NN-slug` domain with `STATE.md`, `PLAYBOOK.md`, `DECISIONS.md` if this is a genuinely new project).
3. Write an immutable timestamped capture under `{{BRAIN_OS_PATH}}/raw/captures/YYYY-MM-DD-slug.md` (with `immutable: true` and `domains: [...]`) summarizing exact verified commands, file paths, architectural choices, and rejected dead ends.
4. Update the matching domain's `STATE.md` and `DECISIONS.md` (`[ACTIVE]`, `[SUPERSEDED]`, `[REJECTED]`) and append 1 dated line to `{{BRAIN_OS_PATH}}/log.md`.
5. Reply concisely listing the exact files updated inside Brain OS.
