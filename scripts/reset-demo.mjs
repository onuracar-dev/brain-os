#!/usr/bin/env node
/**
 * Brain OS v2 — Reset Demo Vault into a Clean Personal Brain
 *
 * Removes the 3 sample demo domains and 3 sample raw captures, leaving a crisp
 * blank Brain OS ready for your own domains and ideas.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BRAIN_ROOT = path.resolve(__dirname, '..');

const DEMO_DOMAINS = ['01-flagship-product', '02-gpu-systems', '03-build-in-public'];
const DEMO_CAPTURES = [
  '2026-12-02-zero-dependency-mcp-architecture.md',
  '2026-12-04-local-inference-latency-benchmark.md',
  '2026-12-05-launch-thread-story-arc.md',
];

async function main() {
  if (!process.argv.includes('--yes')) {
    console.log('\nThis will remove the 3 demo domains and 3 demo raw captures so you can start fresh.');
    console.log('Run with --yes to confirm:\n');
    console.log('  node scripts/reset-demo.mjs --yes\n');
    return;
  }

  for (const dom of DEMO_DOMAINS) {
    const p = path.join(BRAIN_ROOT, 'domains', dom);
    if (fs.existsSync(p)) {
      await fsp.rm(p, { recursive: true, force: true });
      console.log(`  Removed demo domain: domains/${dom}`);
    }
  }

  for (const cap of DEMO_CAPTURES) {
    const p = path.join(BRAIN_ROOT, 'raw', 'captures', cap);
    if (fs.existsSync(p)) {
      await fsp.rm(p, { force: true });
      console.log(`  Removed demo capture: raw/captures/${cap}`);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  await fsp.writeFile(
    path.join(BRAIN_ROOT, 'brain.config.json'),
    JSON.stringify({ name: 'my-brain', lang: 'en', staleDays: 14, domainMeta: {} }, null, 2) + '\n',
    'utf8'
  );

  await fsp.writeFile(
    path.join(BRAIN_ROOT, 'index.md'),
    [
      '---',
      'title: "Brain OS — Global Index"',
      `updated: ${today}`,
      'role: index',
      '---',
      '',
      '# Brain OS — Knowledge Map',
      '',
      '## Core Spine',
      '',
      '- [[AGENTS|Constitution]]',
      '- [[core/profile|Profile]]',
      '- [[core/principles|Principles]]',
      '- [[core/handoff|Session Handoff]]',
      '- [[log|Chronological Log]]',
      '',
      '## Active Domains',
      '',
      '> Click `+ Domain` inside the 3D viewer (`H` key) or ask your AI agent to create your first domain.',
      '',
    ].join('\n'),
    'utf8'
  );

  await fsp.writeFile(
    path.join(BRAIN_ROOT, 'log.md'),
    [
      '---',
      'title: "Chronological Activity Log"',
      `updated: ${today}`,
      'role: log',
      '---',
      '',
      '# Brain OS — Chronological Log',
      '',
      'Newest entries first.',
      '',
      `- **${today}** | \`core\` | Fresh personal Brain OS initialized.`,
      '',
    ].join('\n'),
    'utf8'
  );

  console.log('\nDone! Your clean personal Brain OS is ready. Run `npm start` and open `+ Domain` (H).\n');
}

main().catch((err) => {
  console.error('Reset failed:', err.message);
  process.exit(1);
});
