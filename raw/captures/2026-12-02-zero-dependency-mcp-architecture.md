---
title: "Zero-Dependency Local MCP Architecture"
date: 2026-12-02
type: raw-capture
immutable: true
domains: [01-flagship-product, 02-gpu-systems]
tags: [mcp, bm25, architecture, local-first]
---

# Zero-Dependency Local MCP Architecture

> Immutable raw capture · `2026-12-02 14:20`

Key realization while comparing passive markdown vaults against active AI agent memory:

1. Passive folders force every coding agent to either grep blindly or dump 15 unrelated files into the prompt (context rot).
2. Heavy local vector DB stacks (Docker + Python + 1.5 GB embedding models) kill developer adoption for a lightweight personal vault.
3. A pure Node.js engine combining Okapi BM25 + 1-hop wikilink graph expansion + role weighting + freshness decay runs in <10ms on standard markdown vaults and requires zero API keys or background databases.
4. Wrapping that engine in a zero-dependency JSON-RPC 2.0 stdio MCP server (`brain-mcp`) makes every AI client (Antigravity, Claude Code, Cursor, Codex) brain-aware on demand — and firing a 180ms non-blocking POST to `/api/synapse` lets the 3D cortex illuminate the exact retrieved neurons live.
