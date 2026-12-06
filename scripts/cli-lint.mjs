#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBrainSnapshot } from '../viewer/engine/brain-store.mjs';
import { lintBrain } from '../viewer/engine/lint.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BRAIN_ROOT = path.resolve(__dirname, '..');

const snapshot = await loadBrainSnapshot(BRAIN_ROOT);
const report = lintBrain(snapshot);

console.log(`\nBrain OS Health — ${report.score}/100 (${report.grade})`);
console.log(`Nodes: ${snapshot.stats.totalNodes} · Domains: ${snapshot.stats.domains} · Raw Captures: ${snapshot.stats.rawCount} · Avg Freshness: ${report.freshnessAvg}%`);
console.log(`Decisions: ${report.decisions.active} active · ${report.decisions.hypothesis} hypothesis · ${report.decisions.superseded} superseded · ${report.decisions.rejected} rejected`);
console.log(`Issues: ${report.summary.errors} errors · ${report.summary.warnings} warnings · ${report.summary.infos} info\n`);

if (report.issues.length > 0) {
  for (const issue of report.issues) {
    console.log(`  [${issue.severity.toUpperCase()}] ${issue.path} — ${issue.message}`);
  }
  console.log('');
}
if (report.summary.errors > 0) process.exit(1);
