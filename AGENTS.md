# Brain OS — Cognitive Operating System Constitution

This folder is a **100% local, multi-domain Second Brain & Agent Context Operating System**.
AI coding agents (Antigravity, Claude Code, Cursor, Windsurf, Codex) use this vault to preserve architectural decisions, playbooks, and immutable raw ideas without bloating their active context window.

## Core Principles

1. **Raw Memory Separate from Compiled Truth (MindCorpus Law):**
   - Immutable raw ideas, benchmarks, and decision context live verbatim under `raw/captures/YYYY-MM-DD-slug.md`.
   - Synthesized rules, active status, and decision lifecycles live under `core/` and `domains/<domain>/`.
   - Never ask the user to manually file notes. When the user introduces a brand-new unrelated topic in casual chat, briefly ask *"Should I save this to Brain OS?"* before creating a new domain.

2. **Strict Context Isolation & Token Budget:**
   - Read `index.md` or call `brain_context` via `brain-mcp` ONLY for the active domain.
   - Never dump unrelated domains into an active coding session.
   - Use `brain_search` (Hybrid BM25 + 1-hop graph expansion) instead of scanning every markdown file.

3. **Mandatory Citations (Anti-Hallucination):**
   - Whenever recalling a past decision, constraint, or benchmark, cite its exact path and date (`[source: domains/01-flagship-product/DECISIONS.md, 2026-12-01]`).
   - Never fabricate unverified memory; if uncertain, inspect the source or ask.

4. **Decision Lifecycle & Reweave (Anti-Rot):**
   - Tag decisions with `[ACTIVE]`, `[HYPOTHESIS]`, `[SUPERSEDED]`, or `[REJECTED]`.
   - When a decision changes, update `PLAYBOOK.md` and `STATE.md`, and mark the old choice `[SUPERSEDED]` with rationale in `DECISIONS.md` so future agents never repeat rejected dead ends.
   - Use typed edges for cross-domain dependencies without mixing contexts:
     - `[depends_on:: [[domains/02-gpu-systems/STATE]]]`
     - `[feeds_into:: [[domains/03-build-in-public/STATE]]]`
     - `[hardware_bridge:: [[domains/02-gpu-systems/PLAYBOOK]]]`

5. **Agent-Executable Playbooks:**
   - Every domain's `PLAYBOOK.md` is not passive documentation — it is an executable contract of constraints, quality gates, and taste rules for subagents and automations.

## Navigation

- Global Index: [[index]]
- Chronological Log: [[log]]
- Session Handoff: [[core/handoff]]
- User Profile: [[core/profile]]
- Engineering Principles: [[core/principles]]
