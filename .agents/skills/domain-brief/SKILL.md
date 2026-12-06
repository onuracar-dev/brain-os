---
name: domain-brief
description: Use when preparing a strictly isolated, token-budgeted context brief for a subagent or external workflow.
---

# Domain Brief Compiler

1. Call `brain_context` with `{ domain, query, maxTokens: 1400 }` via `brain-mcp` (or fetch `GET /api/context`).
2. Verify every rule includes its `[source: path#section, updated]` citation.
3. Pass ONLY that compiled brief to the subagent so unrelated domains never leak into its context window.
