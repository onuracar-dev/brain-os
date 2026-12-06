# Brain OS

> **A local-first Cognitive Operating System & 3D Anatomical Cortex for AI coding agents.**  
> Zero cloud. Zero API keys. Zero Docker or Python venvs. Pure Node.js + Markdown + Three.js WebGL.

[![License: MIT](https://img.shields.io/badge/License-MIT-d2c1a3.svg)](./LICENSE)
[![Runtime: Node 18+](https://img.shields.io/badge/Node.js-18%2B-f3f0e9.svg)](https://nodejs.org)
[![Dependencies: 2](https://img.shields.io/badge/Viewer%20Deps-2%20(three%2C%20marked)-969087.svg)](./viewer/package.json)
[![MCP: Stdio JSON-RPC 2.0](https://img.shields.io/badge/MCP-Zero--Dep%20Stdio-d2c1a3.svg)](./viewer/mcp/brain-mcp.mjs)

<p align="center">
  <img src="docs/cortex.png" alt="Brain OS — 3D Anatomical Silverpoint Cortex with MRI Axial Scan" width="100%" />
</p>

---

## Why Brain OS — Not Another Passive Markdown Folder

Most "AI second brains" are passive folders of `.md` files. After two weeks they suffer from **context rot**: agents dump unrelated notes into your prompt window, forget why an old approach was rejected, and lose provenance between raw ideas and working rules.

**Brain OS** treats memory as an active, compiled operating system:

| Capability | Passive `.md` / Obsidian Vault | **Brain OS v2** |
| :--- | :--- | :--- |
| **Memory Separation** | Raw thoughts & rules mixed together | **MindCorpus Law:** immutable `raw/captures/` separate from compiled `domains/` |
| **Agent Retrieval** | Manual file grep or full-folder context dumps | **Cached Inverted BM25 + 1-Hop Graph Expansion** + incremental `mtime` file cache (`0.28ms` warm search across **1,500+ notes**, zero embeddings) |
| **Context Protection** | Cross-project bleed & prompt bloat | **Token-Budgeted Context Compiler** strictly capped to `maxTokens` with mandatory `[source: path#section, date]` citations |
| **Decision History** | Outdated rules linger silently | **Decision Lifecycle (`[ACTIVE]` / `[HYPOTHESIS]` / `[SUPERSEDED]` / `[REJECTED]`)** + Reweave anti-rot discipline |
| **Health & Rot Detection** | Broken links & stale states go unnoticed | **Anti-Rot Diagnostics (`0–100` score):** broken `[[wikilinks]]`, stale active `STATE.md`, orphaned captures, contradictions |
| **Cross-Client Integration** | Copy-paste markdown snippets | **Built-in Zero-Dependency Local MCP Server (`brain-mcp`)** for Antigravity, Claude Code, Cursor, Windsurf & Codex |
| **Visual Telemetry** | Static 2D force graph | **3D Anatomical Cortex · Orbital Astrolabe · Architectural Memory Strata** that **ignites live** when any AI agent queries your brain |

---

## Visual Architecture

### Architectural Memory Strata (`M` key)
Morphs 11,200 cortical particles into three suspended tomographic planes — **Core Constitution (top)**, **Compiled Domain Constellations (middle)**, and **Immutable Raw Captures (bottom)** connected by glowing provenance shafts:

<p align="center">
  <img src="docs/strata.png" alt="Brain OS — 3D Architectural Memory Strata" width="100%" />
</p>

### Live Token-Budgeted Context Compiler & Health Radar (`H` key)
Inspect your Brain Health Score (`0–100`), decision lifecycle breakdown, preview exact source-cited `brain_context` payloads strictly under budget (`<= maxTokens`), or spawn brand-new domains (`+ Domain`) directly into the 3D cortex:

<p align="center">
  <img src="docs/compiler.png" alt="Brain OS — Live Context Compiler and 3D Cortex" width="100%" />
</p>

---

## 60-Second Quickstart

**Requirements:** Node.js `18+` (that's it — zero Python, zero Docker, zero API keys).

```bash
git clone https://github.com/onuracar-dev/brain-os.git
cd brain-os
cd viewer && npm install && cd ..
npm start
```

Open **http://127.0.0.1:4173** in your browser.

### One-Click Desktop Launchers
- **Windows:** Double-click `start-brain.bat` (starts silently in background & opens browser) and `stop-brain.bat` to shut it down cleanly.
- **macOS / Linux:** Run `./start-brain.sh` and `./stop-brain.sh`.

### Start Your Own Clean Personal Brain
The repo ships with 3 realistic demo domains (`01-flagship-product`, `02-gpu-systems`, `03-build-in-public`) so you can explore the 3D Cortex, Strata morph, Context Compiler, and Health Radar right away. When ready to start fresh:

```bash
node scripts/reset-demo.mjs --yes
```

---

## Connect Your AI Agents (MCP + Zero-Bloat Skill)

Run the built-in setup script to install the zero-bloat `save-to-brain` skill and generate your exact MCP config:

```bash
npm run setup
```

### Native Local MCP Server (`brain-mcp`)
Brain OS ships with a **zero-dependency JSON-RPC 2.0 stdio MCP server** (`viewer/mcp/brain-mcp.mjs`) exposing 4 surgical tools:

| MCP Tool | Purpose |
| :--- | :--- |
| `brain_search` | Hybrid Okapi BM25 + 1-hop graph-neighbor search with role & freshness weighting (`<10ms`) |
| `brain_context` | Compiles a strictly isolated, `maxTokens`-capped brief with `[source: path#section, updated]` citations |
| `brain_capture` | Atomically appends an immutable timestamped note to `raw/captures/` and `log.md` |
| `brain_lint` | Audits broken `[[wikilinks]]`, stale active `STATE.md` nodes, orphaned captures & decision lifecycle |

Add to **Antigravity** (`~/.gemini/config/mcp_config.json`), **Claude Code** (`~/.claude.json` / `.mcp.json`), or **Cursor** (`~/.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "brain-os": {
      "command": "node",
      "args": ["/absolute/path/to/brain-os/viewer/mcp/brain-mcp.mjs", "--root", "/absolute/path/to/brain-os"]
    }
  }
}
```

> **Live Synapse Firing:** Whenever ANY connected AI agent calls `brain_search`, `brain_context`, `brain_capture`, or `brain_lint` in any workspace, `brain-mcp` sends a non-blocking 180ms telemetry pulse to `/api/synapse` — illuminating the exact retrieved neurons and white-matter axons in real time inside your 3D Cortex viewer.

### Zero-Bloat Cross-Workspace Workflow (`save-to-brain`)
Don't want your Second Brain loaded during normal coding turns? Install `skills/save-to-brain/SKILL.md` via `npm run setup`. Your coding agent keeps **100% of its context** focused on your current repo, and only writes verified decisions, commands, and milestones into Brain OS when you explicitly say **"save to brain"** or **"beyne kaydet"** at the end of a session.

---

## Keyboard Shortcuts (3D Cortex)

| Key | Action |
| :--- | :--- |
| `M` | Cycle spatial topology (`Cortex` → `Orbit` → `Strata`) |
| `T` | Toggle Volumetric MRI Axial Scan sweep |
| `Space` | Fire multi-wave Synaptic Storm cascade |
| `H` | Toggle Inspector Drawer (`Health` · `Compiler` · `+ Domain`) |
| `/` | Focus command bar (Hybrid BM25+Graph search, or prefix `+` for instant raw capture) |
| `0` / `1–9` | Reset camera (`0`) or focus individual domains (`1–9`) |
| `TR / EN` | Instant bilingual UI switch (top-left) |
| `Esc` | Close active drawer or clear search |

---

## Vault Structure & Typed Relations

```text
brain-os/
├── AGENTS.md                  # Universal AI constitution (Antigravity, Codex, Cursor)
├── CLAUDE.md                  # Claude Code pointer
├── brain.config.json          # Optional vault name, default language (en/tr), stale threshold
├── index.md                   # Global knowledge spine
├── log.md                     # Append-only chronological timeline
├── core/                      # profile.md, principles.md, handoff.md
├── domains/
│   └── 01-your-domain/
│       ├── STATE.md           # Current status & next steps (subject to freshness decay)
│       ├── PLAYBOOK.md        # Executable constraints & style rules for AI agents
│       └── DECISIONS.md       # [ACTIVE], [HYPOTHESIS], [SUPERSEDED], [REJECTED] log
├── raw/captures/              # Immutable timestamped raw ideas, benchmarks & logs
└── viewer/
    ├── server.mjs             # Local HTTP + SSE live-sync server (port 4173)
    ├── engine/                # brain-store.mjs, search.mjs (BM25+Graph), compiler.mjs, lint.mjs
    ├── mcp/brain-mcp.mjs      # Zero-dependency stdio MCP server
    └── public/                # Three.js WebGL 3D Cortex + Editorial UI
```

Use inline typed edges to model cross-domain synergy without mixing contexts:

```markdown
- [depends_on:: [[domains/02-gpu-systems/PLAYBOOK]]]
- [feeds_into:: [[domains/03-build-in-public/STATE]]]
- [hardware_bridge:: [[domains/02-gpu-systems/STATE]]]
- [supersedes:: [[domains/01-flagship-product/DECISIONS]]]
```

---

## Türkçe Hızlı Başlangıç

**Brain OS**, pasif bir `.md` klasörü ya da Obsidian kasası değildir; AI kodlama ajanları (Antigravity, Claude Code, Cursor, Codex) için tasarlanmış **yerel, sıfır bulutlu bir Bilişsel İşletim Sistemi ve 3D Korteks**tir.

- **Kurulum (30 saniye):**
  ```bash
  git clone https://github.com/onuracar-dev/brain-os.git
  cd brain-os/viewer && npm install && cd ..
  npm start
  ```
- **Windows tek tık:** `start-brain.bat` ile sessizce başlatıp tarayıcıda açabilir, `stop-brain.bat` ile kapatabilirsin.
- **Ajanlara bağlama (`MCP` + `save-to-brain`):** `npm run setup` komutunu çalıştır; sıfır şişkinlikli `save-to-brain` skill'ini kurar ve Antigravity / Claude Code / Cursor MCP yapılandırmasını hazır verir.
- **Kendi temiz beynine geçmek için:** `node scripts/reset-demo.mjs --yes`
- **Dil değişimi:** Sol üstteki `EN / TR` düğmesiyle arayüzü anında Türkçe yapabilir veya `brain.config.json` içinde `"lang": "tr"` ayarlayabilirsin.

---

## License

MIT © 2026 [Onur Acar](https://github.com/onuracar-dev)
