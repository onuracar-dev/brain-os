---
title: "02 · GPU Systems — State"
short: "GPU Lab"
domain_label: "02 · GPU Systems"
updated: 2026-12-06
role: state
---

# 02 · GPU Systems — Current State

> Benchmarking local inference runtimes, KV-cache quantization, and low-latency streaming pipelines on consumer 12 GB VRAM hardware.

## Active Focus

- Maintain deterministic VRAM ceiling under `10.5 GiB` during 8K context streaming runs.
- Benchmark `FP16` vs `BF16` vs `Q4_K_M` latency across batch sizes `1..4`.
- Publish reproducible hardware benchmark JSON artifacts.

## Cross-Domain Bridges

- [depends_on:: [[domains/01-flagship-product/PLAYBOOK]]] — Uses the flagship verification gate format for all benchmark scripts.
- [feeds_into:: [[domains/03-build-in-public/STATE]]] — Verified latency/VRAM curves turn into crisp technical deep-dives.

## Provenance

- [[raw/captures/2026-12-04-local-inference-latency-benchmark]]
- [[domains/02-gpu-systems/PLAYBOOK]]
- [[domains/02-gpu-systems/DECISIONS]]
