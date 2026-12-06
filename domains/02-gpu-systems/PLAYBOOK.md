---
title: "02 · GPU Systems — Playbook"
updated: 2026-12-06
role: playbook
---

# 02 · GPU Systems — Agent Playbook

> Hardware-aware directives for agents writing GPU kernels, PyTorch benchmarks, or inference scripts.

## Mandatory Rules

- Always record peak allocated VRAM (`max_memory_allocated`), median token latency (`p50`), and tail latency (`p95`) together.
- Never silently fall back to CPU; fail loudly with a clear diagnostic if GPU dispatch fails.
- Warm up at least 3 iterations before recording timing windows.
- Prefer pure BF16 or well-calibrated quantized paths over unverified mixed-precision casts that trigger silent NaNs.

## Links

- [[domains/02-gpu-systems/DECISIONS]]
- [[core/principles]]
