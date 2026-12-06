# Brain OS — Claude Code Instructions

Follow the Brain OS Constitution in [[AGENTS]] (`AGENTS.md`).

- Prefer the local `brain-os` MCP tools (`brain_context`, `brain_search`, `brain_capture`, `brain_lint`) over scanning files manually.
- Load **only** the relevant domain's `STATE.md`, `PLAYBOOK.md`, and `DECISIONS.md` to protect your context budget.
- Keep immutable raw captures in `raw/captures/` separate from compiled domain truth.
- Always cite `[source: path, date]` when referencing stored decisions.
