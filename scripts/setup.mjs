#!/usr/bin/env node
/**
 * Brain OS v2 — 1-Command Multi-Agent Setup Utility
 *
 * Installs the zero-bloat `save-to-brain` skill and prints ready-to-paste MCP
 * configurations for Antigravity, Claude Code, Cursor, Windsurf, and Codex.
 *
 * Usage:
 *   npm run setup
 *   node scripts/setup.mjs --install-skills
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BRAIN_ROOT = path.resolve(__dirname, '..');
const MCP_ENTRY = path.join(BRAIN_ROOT, 'viewer', 'mcp', 'brain-mcp.mjs');
const SKILL_TEMPLATE = path.join(BRAIN_ROOT, 'skills', 'save-to-brain', 'SKILL.md');

const args = new Set(process.argv.slice(2));
const shouldInstallSkills = args.has('--install-skills') || args.has('--all') || args.size === 0;

function toPosix(p) {
  return p.replace(/\\/g, '/');
}

async function installSkillTo(targetDir, label) {
  const skillDir = path.join(targetDir, 'save-to-brain');
  const template = await fsp.readFile(SKILL_TEMPLATE, 'utf8');
  const rendered = template.replace(/\{\{BRAIN_OS_PATH\}\}/g, BRAIN_ROOT);
  await fsp.mkdir(skillDir, { recursive: true });
  await fsp.writeFile(path.join(skillDir, 'SKILL.md'), rendered, 'utf8');
  console.log(`  [ok] Installed zero-bloat save-to-brain skill for ${label} -> ${skillDir}`);
}

async function main() {
  console.log('\nBrain OS v2 — Local Setup\n');
  console.log(`  Vault Root : ${BRAIN_ROOT}`);
  console.log(`  MCP Server : ${MCP_ENTRY}\n`);

  const home = os.homedir();

  if (shouldInstallSkills) {
    console.log('Installing cross-workspace zero-bloat `save-to-brain` skill...');
    const targets = [
      { check: path.join(home, '.gemini'), dir: path.join(home, '.gemini', 'config', 'skills'), label: 'Antigravity / Gemini' },
      { check: path.join(home, '.claude'), dir: path.join(home, '.claude', 'skills'), label: 'Claude Code' },
      { check: path.join(home, '.cursor'), dir: path.join(home, '.cursor', 'skills'), label: 'Cursor' },
    ];
    let installedAny = false;
    for (const t of targets) {
      if (fs.existsSync(t.check)) {
        await installSkillTo(t.dir, t.label);
        installedAny = true;
      }
    }
    if (!installedAny) {
      console.log('  [info] No ~/.gemini, ~/.claude, or ~/.cursor directory detected yet.');
      console.log('         You can manually copy skills/save-to-brain/SKILL.md into your agent skills folder.');
    }
  }

  const mcpJson = {
    mcpServers: {
      'brain-os': {
        command: 'node',
        args: [toPosix(MCP_ENTRY), '--root', toPosix(BRAIN_ROOT)],
      },
    },
  };

  console.log('\n--- MCP Configuration (Antigravity · Claude Code · Cursor · Windsurf) ---\n');
  console.log(JSON.stringify(mcpJson, null, 2));
  console.log('\nPaste the snippet above into:');
  console.log('  • Antigravity : ~/.gemini/antigravity/mcp_config.json');
  console.log('  • Claude Code : ~/.claude.json  (or project .mcp.json)');
  console.log('  • Cursor      : ~/.cursor/mcp.json');
  console.log('\nNext steps:');
  console.log('  1. Start 3D Cortex viewer : npm start');
  console.log('  2. Check Brain health     : npm run lint');
  console.log('  3. Wipe demo into blank   : npm run reset-demo\n');
}

main().catch((err) => {
  console.error('Setup failed:', err.message);
  process.exit(1);
});
