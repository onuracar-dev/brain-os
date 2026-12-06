---
title: "Local Inference Latency & Quantization Benchmark"
date: 2026-12-04
type: raw-capture
immutable: true
domains: [02-gpu-systems, 01-flagship-product]
tags: [gpu, vram, latency, benchmark]
---

# Local Inference Latency & Quantization Benchmark

> Immutable raw capture · `2026-12-04 21:15`

Controlled benchmark inside a 12 GB consumer GPU envelope (3 warmup steps + 20 timed passes):

- **Pure BF16 (8K ctx):** `4.8 GiB` peak VRAM, `31.4 ms` p50 token step, zero NaN drift.
- **FP16 mixed:** `4.7 GiB` peak VRAM, occasional overflow spikes on deep attention layers without loss scaling.
- **CPU Offload hybrid:** `3.2 GiB` VRAM, `380 ms+` p95 spikes due to PCIe sync stalls — disqualified for interactive loops.

Conclusion: keep strict `10.5 GiB` VRAM ceiling and ship pure GPU execution with JSON telemetry snapshots.
