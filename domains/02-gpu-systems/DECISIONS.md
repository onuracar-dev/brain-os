---
title: "02 · GPU Systems — Decisions"
updated: 2026-12-06
role: decisions
---

# 02 · GPU Systems — Decision Log

## Active Decisions

- [ACTIVE] **2026-12-04 · 10.5 GiB Hard VRAM Ceiling:** Reserves ~1.5 GiB headroom for OS compositor and browser WebGL scenes running concurrently. Source: [[raw/captures/2026-12-04-local-inference-latency-benchmark]].
- [ACTIVE] **2026-12-04 · JSON Telemetry Snapshots:** Every benchmark writes a timestamped JSON artifact so regressions can be diffed automatically across driver upgrades.

## Open Hypotheses

- [HYPOTHESIS] **2026-12-05 · Flash-Attention Tile Tuning:** Testing custom tile block sizes to shave another ~12% off long-context prefill latency.

## Superseded & Rejected

- [REJECTED] **2026-11-28 · Dynamic CPU Offloading Mid-Stream:** Rejected because PCIe transfer stalls caused >350ms jitter spikes during interactive sessions.
