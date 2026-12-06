---
title: "01 · Flagship Product — Decisions"
updated: 2026-12-06
role: decisions
---

# 01 · Flagship Product — Decision Log

## Active Decisions

- [ACTIVE] **2026-12-02 · Pure-JS Hybrid BM25 + 1-Hop Graph Expansion:** Outperforms naïve substring search while staying sub-10ms with zero Python/ONNX/Docker install friction. Source: [[raw/captures/2026-12-02-zero-dependency-mcp-architecture]].
- [ACTIVE] **2026-12-03 · Native Stdio MCP Server (`brain-mcp`):** Lets Antigravity, Claude Code, Cursor, and Codex query the brain on demand without stuffing massive system prompts into every session.
- [ACTIVE] **2026-12-05 · Real-Time SSE Synapse Event Bus:** Every MCP tool call posts a fire-and-forget 180ms telemetry pulse to the local 3D viewer so developers can literally see which memories an agent reads.

## Open Hypotheses

- [HYPOTHESIS] **2026-12-06 · Biological Freshness Half-Life (14d for STATE):** Testing whether dimming untouched `STATE.md` nodes in 3D naturally nudges users to prune stale tasks without annoying notifications.

## Superseded & Rejected

- [REJECTED] **2026-12-01 · Local Vector DB (Chroma/Qdrant + Python venv):** Rejected because 1.5 GB model downloads and background Docker daemons destroy 30-second onboarding for a markdown knowledge vault.
- [SUPERSEDED] **2026-12-02 · Passive Single-Folder Markdown Dump:** Replaced by MindCorpus separation (`raw/captures/` immutable vs `domains/` compiled) + automated anti-rot linting.
