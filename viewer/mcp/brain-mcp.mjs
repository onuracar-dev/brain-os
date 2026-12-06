#!/usr/bin/env node
/**
 * Brain OS v2 — Zero-Dependency Local MCP Server (JSON-RPC 2.0 over stdio)
 *
 * Works with Antigravity, Claude Code, Cursor, Windsurf, Codex, and any MCP client.
 * Usage:
 *   node viewer/mcp/brain-mcp.mjs --root /path/to/brain
 *   BRAIN_ROOT=/path/to/brain node viewer/mcp/brain-mcp.mjs
 *
 * Exposes 4 surgical tools:
 *   - brain_search   (Hybrid BM25 + 1-hop graph expansion + freshness weighting)
 *   - brain_context  (Token-budgeted isolated context compiler with source citations)
 *   - brain_capture  (Immutable MindCorpus raw capture + chronological log append)
 *   - brain_lint     (Anti-rot health diagnostics, broken links, stale states, decisions)
 *
 * Live Synapse Bridge:
 *   Whenever any tool executes, fires a non-blocking 180ms HTTP POST to the local
 *   Brain OS 3D Viewer (/api/synapse) so the exact matched neurons & axons ignite live.
 */
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBrainSnapshot, captureMemory } from '../engine/brain-store.mjs';
import { hybridSearch } from '../engine/search.mjs';
import { compileContext } from '../engine/compiler.mjs';
import { lintBrain } from '../engine/lint.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseCliArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return null;
}

const BRAIN_ROOT = path.resolve(
  parseCliArg('--root') || process.env.BRAIN_ROOT || path.resolve(__dirname, '..', '..')
);
const VIEWER_PORT = Number(parseCliArg('--viewer-port') || process.env.BRAIN_VIEWER_PORT || process.env.PORT || 4173);

const SERVER_INFO = {
  name: 'brain-os-mcp',
  version: '2.0.0',
};

const TOOLS = [
  {
    name: 'brain_search',
    description:
      'Hybrid local search (Okapi BM25 + 1-hop graph-neighbor expansion + role & freshness weighting) across the user Second Brain. Call when past cross-project decisions, hardware recipes, or stored knowledge are relevant; avoid unnecessary calls during routine isolated coding.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query (supports English and Turkish keywords).' },
        domain: {
          type: 'string',
          description: 'Optional domain slug filter (e.g. "01-product-launch") or "all".',
        },
        limit: { type: 'number', description: 'Max results to return (default 8, max 20).' },
      },
      required: ['query'],
    },
  },
  {
    name: 'brain_context',
    description:
      'Compile a strictly token-budgeted, context-isolated markdown brief for a specific domain and/or task query, with mandatory [source: path#section, updated] citations. Call when entering a known domain task or pulling specific project playbooks/decisions.',
    inputSchema: {
      type: 'object',
      properties: {
        domain: {
          type: 'string',
          description: 'Target domain slug or short name (e.g. "02-gpu-engineering" or "gpu"). Omit for global overview.',
        },
        query: {
          type: 'string',
          description: 'Optional task/question focus to boost relevant sections.',
        },
        maxTokens: {
          type: 'number',
          description: 'Hard token budget cap (default 1400, range 250-8000).',
        },
        includeCore: {
          type: 'boolean',
          description: 'Include compact core principles/handoff (default true).',
        },
        includeRaw: {
          type: 'boolean',
          description: 'Include matching immutable raw captures (default false).',
        },
      },
    },
  },
  {
    name: 'brain_capture',
    description:
      'Atomically append an immutable timestamped raw capture to raw/captures/ and log.md without modifying compiled playbooks. Only call when the user explicitly asks to save a note/decision to their Second Brain.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Raw idea, decision rationale, benchmark result, or milestone note.' },
        domain: { type: 'string', description: 'Associated domain slug (default "core").' },
        title: { type: 'string', description: 'Optional concise title (auto-derived from first line if omitted).' },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional lowercase tags.',
        },
      },
      required: ['text'],
    },
  },
  {
    name: 'brain_lint',
    description:
      'Run anti-rot health diagnostics: detects broken [[wikilinks]], stale active STATE files, orphaned raw captures, contradictions, and decision lifecycle summary. Call when auditing or checking Second Brain health.',
    inputSchema: {
      type: 'object',
      properties: {
        verbose: {
          type: 'boolean',
          description: 'Include full list of all issues (default true).',
        },
      },
    },
  },
];

function emitLiveSynapse(payload) {
  try {
    const body = JSON.stringify({
      source: 'mcp',
      timestamp: new Date().toISOString(),
      ...payload,
    });
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: VIEWER_PORT,
        path: '/api/synapse',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
        timeout: 180,
      },
      (res) => {
        res.resume();
      }
    );
    req.on('error', () => {
      // Viewer may not be running — never block or fail MCP
    });
    req.on('timeout', () => req.destroy());
    req.write(body);
    req.end();
  } catch {
    // Silent fire-and-forget
  }
}

async function handleToolCall(name, args = {}) {
  const snapshot = await loadBrainSnapshot(BRAIN_ROOT);

  if (name === 'brain_search') {
    const query = String(args.query || '').trim();
    if (!query) {
      return { content: [{ type: 'text', text: 'Error: query is required.' }], isError: true };
    }
    const res = hybridSearch(snapshot, query, {
      domain: args.domain,
      limit: Math.min(20, Math.max(1, Number(args.limit) || 8)),
    });
    emitLiveSynapse({
      action: 'search',
      query,
      domain: args.domain || 'all',
      nodeIds: res.hits.slice(0, 6).map((h) => h.id),
      summary: `brain_search "${query}" → ${res.hits.length} hits (${res.elapsedMs}ms)`,
    });
    const lines = [
      `# Brain Search: "${query}" (${res.hits.length} hits · ${res.elapsedMs}ms)`,
      '',
      ...res.hits.map(
        (h, i) =>
          `${i + 1}. **${h.title}** — \`${h.path}\` (score: ${h.score}, freshness: ${h.freshnessPct}%, updated: ${h.updated}${
            h.viaGraph ? ', via 1-hop graph' : ''
          })\n   > ${h.snippet}`
      ),
    ];
    if (res.hits.length === 0) lines.push('_No matching nodes found._');
    return { content: [{ type: 'text', text: lines.join('\n') }] };
  }

  if (name === 'brain_context') {
    const compiled = compileContext(snapshot, {
      domain: args.domain,
      query: args.query,
      maxTokens: args.maxTokens,
      includeCore: args.includeCore,
      includeRaw: args.includeRaw,
    });
    emitLiveSynapse({
      action: 'context',
      query: compiled.query,
      domain: compiled.domain,
      tokens: compiled.usedTokens,
      nodeIds: compiled.includedNodes.slice(0, 8),
      summary: `brain_context [${compiled.domain}] → ${compiled.usedTokens}/${compiled.maxTokens} tok · ${compiled.includedNodes.length} nodes`,
    });
    return {
      content: [
        {
          type: 'text',
          text: `${compiled.markdown}\n---\n_Compiled ${compiled.includedSections.length} sections from ${compiled.includedNodes.length} nodes (${compiled.usedTokens}/${compiled.maxTokens} tokens, ${compiled.elapsedMs}ms)._`,
        },
      ],
    };
  }

  if (name === 'brain_capture') {
    const text = String(args.text || '').trim();
    if (!text) {
      return { content: [{ type: 'text', text: 'Error: text is required.' }], isError: true };
    }
    const created = await captureMemory(BRAIN_ROOT, {
      text,
      domain: args.domain || 'core',
      title: args.title,
      tags: args.tags,
    });
    emitLiveSynapse({
      action: 'capture',
      domain: created.domain,
      nodeIds: [created.id, `domains/${created.domain}/STATE`],
      summary: `brain_capture → ${created.path}`,
    });
    return {
      content: [
        {
          type: 'text',
          text: `Saved immutable raw capture:\n- Path: \`${created.path}\`\n- Domain: \`${created.domain}\`\n- Title: ${created.title}\n- Logged in \`log.md\`.`,
        },
      ],
    };
  }

  if (name === 'brain_lint') {
    const report = lintBrain(snapshot);
    const issueNodes = [...new Set(report.issues.map((i) => i.nodeId).filter(Boolean))].slice(0, 8);
    emitLiveSynapse({
      action: 'lint',
      nodeIds: issueNodes.length ? issueNodes : ['index'],
      summary: `brain_lint → ${report.score}% (${report.grade}) · ${report.summary.total} issues`,
    });
    const lines = [
      `# Brain OS Health Report — ${report.score}/100 (${report.grade})`,
      `- Avg Freshness: ${report.freshnessAvg}%`,
      `- Issues: ${report.summary.errors} errors, ${report.summary.warnings} warnings, ${report.summary.infos} info`,
      `- Decisions: ${report.decisions.active} active · ${report.decisions.hypothesis} hypothesis · ${report.decisions.superseded} superseded · ${report.decisions.rejected} rejected`,
      '',
    ];
    if (args.verbose !== false && report.issues.length > 0) {
      lines.push('## Findings', '');
      for (const issue of report.issues) {
        lines.push(`- [${issue.severity.toUpperCase()}] \`${issue.path}\` — ${issue.message}`);
      }
    } else if (report.issues.length === 0) {
      lines.push('All wikilinks, active domain states, and raw captures are healthy.');
    }
    return { content: [{ type: 'text', text: lines.join('\n') }] };
  }

  return {
    content: [{ type: 'text', text: `Unknown tool: ${name}` }],
    isError: true,
  };
}

let useContentLengthFraming = false;

function sendResponse(obj) {
  const json = JSON.stringify(obj);
  if (useContentLengthFraming) {
    const bytes = Buffer.byteLength(json, 'utf8');
    process.stdout.write(`Content-Length: ${bytes}\r\n\r\n${json}`);
  } else {
    process.stdout.write(json + '\n');
  }
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;

  // Notifications have no id and expect no reply
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    return;
  }

  if (method === 'initialize') {
    const clientProto = params?.protocolVersion || '2024-11-05';
    return sendResponse({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: clientProto,
        capabilities: {
          tools: {},
        },
        serverInfo: SERVER_INFO,
      },
    });
  }

  if (method === 'ping') {
    return sendResponse({ jsonrpc: '2.0', id, result: {} });
  }

  if (method === 'tools/list') {
    return sendResponse({
      jsonrpc: '2.0',
      id,
      result: { tools: TOOLS },
    });
  }

  if (method === 'tools/call') {
    try {
      const result = await handleToolCall(params?.name, params?.arguments || {});
      return sendResponse({ jsonrpc: '2.0', id, result });
    } catch (err) {
      return sendResponse({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: `Tool error: ${err.message || String(err)}` }],
          isError: true,
        },
      });
    }
  }

  if (id !== undefined) {
    sendResponse({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }
}

// Dual framing parser: supports standard NDJSON stdio AND LSP-style Content-Length headers
let rawBuf = Buffer.alloc(0);
let inFlight = 0;
let stdinEnded = false;

function maybeExit() {
  if (stdinEnded && inFlight === 0) {
    process.exit(0);
  }
}

function dispatchMessage(msg) {
  inFlight++;
  Promise.resolve(handleMessage(msg))
    .catch((err) => {
      if (msg && msg.id !== undefined) {
        sendResponse({
          jsonrpc: '2.0',
          id: msg.id,
          error: { code: -32603, message: err.message || String(err) },
        });
      }
    })
    .finally(() => {
      inFlight--;
      maybeExit();
    });
}

function drainBuffer() {
  while (rawBuf.length > 0) {
    const headStr = rawBuf.subarray(0, Math.min(64, rawBuf.length)).toString('utf8');

    if (/^Content-Length:\s*\d+/i.test(headStr)) {
      useContentLengthFraming = true;
      const headerEnd = rawBuf.indexOf('\r\n\r\n');
      if (headerEnd === -1) return;
      const headerText = rawBuf.subarray(0, headerEnd).toString('utf8');
      const match = headerText.match(/Content-Length:\s*(\d+)/i);
      if (!match) return;
      const len = Number(match[1]);
      const bodyStart = headerEnd + 4;
      if (rawBuf.length < bodyStart + len) return;
      const bodyStr = rawBuf.subarray(bodyStart, bodyStart + len).toString('utf8');
      rawBuf = rawBuf.subarray(bodyStart + len);
      try {
        dispatchMessage(JSON.parse(bodyStr));
      } catch {
        // ignore malformed packet
      }
      continue;
    }

    const nlIdx = rawBuf.indexOf(0x0a);
    if (nlIdx === -1) return;
    const line = rawBuf.subarray(0, nlIdx).toString('utf8').trim();
    rawBuf = rawBuf.subarray(nlIdx + 1);
    if (!line) continue;
    try {
      dispatchMessage(JSON.parse(line));
    } catch {
      // ignore non-json noise
    }
  }
}

process.stdin.on('data', (chunk) => {
  rawBuf = Buffer.concat([rawBuf, chunk]);
  drainBuffer();
});

process.stdin.on('end', () => {
  stdinEnded = true;
  maybeExit();
});
