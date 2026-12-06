---
title: "01 · Flagship Product — Playbook"
updated: 2026-12-06
role: playbook
---

# 01 · Flagship Product — Agent Playbook

> Executable engineering constraints for any AI agent contributing to the flagship repository.

## Non-Negotiable Constraints

- **Zero Cloud Lock-In:** Every core feature (search, context compilation, lint, MCP) MUST run 100% offline with zero API keys.
- **Minimal Dependency Footprint:** Only add an npm dependency if implementing it cleanly in pure Node.js would exceed ~400 lines or sacrifice correctness.
- **Strict Token Budgets:** Context compiler output must NEVER exceed the caller's `maxTokens` ceiling and MUST attach `[source: path#section, updated]` to every chunk.
- **Clean UX:** Pure obsidian-black 3D spatial view with quiet editorial chrome. No clutter, no pop-up modals blocking the canvas on startup.

## Verification Gate Before Merge

1. Run JSON-RPC stdio test against `brain-mcp.mjs` (`initialize`, `tools/list`, `brain_search`, `brain_context`, `brain_lint`).
2. Verify zero WebGL/GLSL console errors and zero failed network calls in Chromium.
3. Confirm `npm run lint` reports `>= 90/100`.

## References

- [[domains/01-flagship-product/DECISIONS]]
- [[core/principles]]
