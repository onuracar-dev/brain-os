---
name: brain-capture
description: Use when the user shares a concrete decision, benchmark, rejected path, preference, or architectural idea that must persist across future sessions in Brain OS.
---

# Brain Capture (MindCorpus Atomic Write)

1. Save raw verbatim context as an immutable timestamped file under `raw/captures/YYYY-MM-DD-slug.md` (or call MCP tool `brain_capture`).
2. Update the relevant domain's `STATE.md`, `PLAYBOOK.md`, or `DECISIONS.md` if the capture introduces or supersedes an active rule — tagging decisions with `[ACTIVE]`, `[HYPOTHESIS]`, `[SUPERSEDED]`, or `[REJECTED]`.
3. Append one concise dated line to `log.md` citing the raw capture via `[[raw/captures/...]]`.
4. Never pollute unrelated domains.
