import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  IGNORE_DIRS,
  safeResolveBrainPath,
  parseFrontmatter,
  loadBrainSnapshot,
  invalidateBrainCache,
  captureMemory,
  createDomain,
} from './engine/brain-store.mjs';
import { hybridSearch } from './engine/search.mjs';
import { compileContext } from './engine/compiler.mjs';
import { lintBrain } from './engine/lint.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseCliArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return null;
}

const BRAIN_ROOT = path.resolve(
  parseCliArg('--root') || process.env.BRAIN_ROOT || path.resolve(__dirname, '..')
);
const PUBLIC_DIR = path.join(__dirname, 'public');
const NODE_MODULES = path.join(__dirname, 'node_modules');
const PORT = Number(parseCliArg('--port') || process.env.PORT || 4173);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

const sseClients = new Set();
const recentSynapses = [];

function broadcastEvent(eventName, data) {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

function recordAndBroadcastSynapse(event) {
  const enriched = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    source: event.source || 'ui',
    action: event.action || 'pulse',
    query: event.query || '',
    domain: event.domain || 'all',
    tokens: event.tokens || null,
    nodeIds: Array.isArray(event.nodeIds) ? event.nodeIds.slice(0, 10) : [],
    summary: event.summary || 'Synaptic wave',
  };
  recentSynapses.unshift(enriched);
  if (recentSynapses.length > 24) recentSynapses.length = 24;
  broadcastEvent('synapse-fire', enriched);
  return enriched;
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function serveStatic(res, filePath) {
  try {
    const stat = await fsp.stat(filePath);
    if (!stat.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const isVendor = filePath.startsWith(NODE_MODULES);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': isVendor ? 'public, max-age=3600' : 'no-store',
    });
    fs.createReadStream(filePath).pipe(res);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, `http://127.0.0.1:${PORT}`);
    const pathname = reqUrl.pathname;

    if (pathname === '/api/events' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write('event: connected\ndata: {"ok":true,"version":"2.0"}\n\n');
      sseClients.add(res);
      req.on('close', () => sseClients.delete(res));
      return;
    }

    if (pathname === '/api/graph' && req.method === 'GET') {
      const snapshot = await loadBrainSnapshot(BRAIN_ROOT);
      const health = lintBrain(snapshot);

      const enrichedNodes = snapshot.nodes.map((n) => {
        const nodeIssues = health.nodeIssueMap[n.id] || [];
        const hasError = nodeIssues.some((i) => i.severity === 'error');
        const hasWarn = nodeIssues.some((i) => i.severity === 'warn');
        return {
          ...n,
          issueCount: nodeIssues.length,
          issueSeverity: hasError ? 'error' : hasWarn ? 'warn' : nodeIssues.length ? 'info' : null,
        };
      });

      return sendJson(res, 200, {
        config: {
          name: snapshot.config.name,
          lang: snapshot.config.lang,
          staleDays: snapshot.config.staleDays,
        },
        nodes: enrichedNodes,
        edges: snapshot.edges,
        domains: snapshot.domains,
        decisions: snapshot.decisions,
        health: {
          score: health.score,
          grade: health.grade,
          freshnessAvg: health.freshnessAvg,
          summary: health.summary,
        },
        recentSynapses: recentSynapses.slice(0, 6),
        stats: snapshot.stats,
      });
    }

    if (pathname === '/api/search' && req.method === 'GET') {
      const q = reqUrl.searchParams.get('q') || '';
      const domain = reqUrl.searchParams.get('domain') || 'all';
      const limit = Number(reqUrl.searchParams.get('limit') || 12);
      const snapshot = await loadBrainSnapshot(BRAIN_ROOT);
      const result = hybridSearch(snapshot, q, { domain, limit });
      return sendJson(res, 200, result);
    }

    if (pathname === '/api/context' && req.method === 'GET') {
      const domain = reqUrl.searchParams.get('domain') || '';
      const query = reqUrl.searchParams.get('q') || '';
      const maxTokens = Number(reqUrl.searchParams.get('maxTokens') || 1400);
      const includeRaw = reqUrl.searchParams.get('includeRaw') === '1';
      const snapshot = await loadBrainSnapshot(BRAIN_ROOT);
      const compiled = compileContext(snapshot, {
        domain,
        query,
        maxTokens,
        includeRaw,
      });
      if (reqUrl.searchParams.get('fire') !== '0' && compiled.includedNodes.length) {
        recordAndBroadcastSynapse({
          source: 'compiler',
          action: 'context',
          domain: compiled.domain,
          query: compiled.query,
          tokens: compiled.usedTokens,
          nodeIds: compiled.includedNodes.slice(0, 8),
          summary: `compile [${compiled.domain}] · ${compiled.usedTokens}/${compiled.maxTokens} tok · ${compiled.includedNodes.length} nodes`,
        });
      }
      return sendJson(res, 200, compiled);
    }

    if (pathname === '/api/lint' && req.method === 'GET') {
      const snapshot = await loadBrainSnapshot(BRAIN_ROOT);
      const report = lintBrain(snapshot);
      return sendJson(res, 200, report);
    }

    if (pathname === '/api/synapse' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      const event = recordAndBroadcastSynapse(payload);
      return sendJson(res, 200, { ok: true, event });
    }

    if (pathname === '/api/file' && req.method === 'GET') {
      const rel = reqUrl.searchParams.get('path') || '';
      const resolved = safeResolveBrainPath(BRAIN_ROOT, rel);
      if (!resolved) return sendJson(res, 400, { error: 'Invalid path' });
      const content = await fsp.readFile(resolved.full, 'utf8');
      const stat = await fsp.stat(resolved.full);
      const { meta, body } = parseFrontmatter(content);
      return sendJson(res, 200, {
        path: resolved.rel,
        id: resolved.rel.replace(/\.md$/i, ''),
        meta,
        body,
        raw: content,
        updated: meta.updated || meta.date || stat.mtime.toISOString().slice(0, 10),
      });
    }

    if (pathname === '/api/file' && req.method === 'PUT') {
      const payload = await readJsonBody(req);
      const resolved = safeResolveBrainPath(BRAIN_ROOT, payload.path);
      if (!resolved || !resolved.rel.endsWith('.md')) {
        return sendJson(res, 400, { error: 'Invalid markdown path' });
      }
      if (typeof payload.raw !== 'string') {
        return sendJson(res, 400, { error: 'Missing content' });
      }
      await fsp.writeFile(resolved.full, payload.raw, 'utf8');
      invalidateBrainCache(BRAIN_ROOT);
      const changedId = resolved.rel.replace(/\.md$/i, '');
      broadcastEvent('brain-updated', { changedId });
      recordAndBroadcastSynapse({
        source: 'editor',
        action: 'save',
        nodeIds: [changedId],
        summary: `updated ${resolved.rel}`,
      });
      return sendJson(res, 200, { ok: true, path: resolved.rel });
    }

    if (pathname === '/api/capture' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      const created = await captureMemory(BRAIN_ROOT, {
        text: payload.text,
        domain: payload.domain,
        title: payload.title,
        tags: payload.tags,
      });
      broadcastEvent('brain-updated', { changedId: created.id });
      recordAndBroadcastSynapse({
        source: payload.source || 'ui',
        action: 'capture',
        domain: created.domain,
        nodeIds: [created.id, `domains/${created.domain}/STATE`],
        summary: `capture → ${created.title.slice(0, 42)}`,
      });
      return sendJson(res, 201, { ok: true, ...created });
    }

    if (pathname === '/api/domain' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      const created = await createDomain(BRAIN_ROOT, {
        name: payload.name,
        short: payload.short,
        summary: payload.summary,
      });
      broadcastEvent('brain-updated', { changedId: created.stateId });
      recordAndBroadcastSynapse({
        source: 'ui',
        action: 'domain',
        domain: created.id,
        nodeIds: [
          created.stateId,
          `domains/${created.id}/PLAYBOOK`,
          `domains/${created.id}/DECISIONS`,
        ],
        summary: `new domain → ${created.label}`,
      });
      return sendJson(res, 201, { ok: true, ...created });
    }

    // Local vendor serving (100% offline capable)
    if (pathname.startsWith('/vendor/three/')) {
      const sub = pathname.replace('/vendor/three/', '');
      const full = path.resolve(NODE_MODULES, 'three', sub);
      if (full.startsWith(path.join(NODE_MODULES, 'three'))) {
        return serveStatic(res, full);
      }
    }
    if (pathname === '/vendor/marked.esm.js') {
      return serveStatic(res, path.join(NODE_MODULES, 'marked', 'lib', 'marked.esm.js'));
    }

    // Static public files
    const targetPath = pathname === '/' ? '/index.html' : pathname;
    const staticFull = path.resolve(PUBLIC_DIR, '.' + targetPath);
    if (staticFull.startsWith(PUBLIC_DIR)) {
      return serveStatic(res, staticFull);
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Server error' });
  }
});

// Watch brain root recursively for live 3D updates whenever any AI agent or user edits a markdown file
let watchTimer = null;
let lastChanged = null;
try {
  fs.watch(BRAIN_ROOT, { recursive: true }, (_eventType, filename) => {
    if (!filename) return;
    const norm = filename.replace(/\\/g, '/');
    const top = norm.split('/')[0];
    if (IGNORE_DIRS.has(top) || top.startsWith('.') || !norm.toLowerCase().endsWith('.md')) {
      return;
    }
    lastChanged = norm.replace(/\.md$/i, '');
    clearTimeout(watchTimer);
    watchTimer = setTimeout(() => {
      broadcastEvent('brain-updated', { changedId: lastChanged });
    }, 180);
  });
} catch {
  // fallback gracefully if watcher fails
}

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Brain OS v2 viewer [${path.basename(BRAIN_ROOT)}] running at http://127.0.0.1:${PORT}`);
});
