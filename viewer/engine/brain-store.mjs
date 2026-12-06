import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

export const IGNORE_DIRS = new Set([
  'viewer',
  'node_modules',
  '.git',
  '.agents',
  '.obsidian',
  'scripts',
  'skills',
  'docs',
]);

const DEFAULT_CONFIG = {
  name: null,
  lang: 'en',
  staleDays: 14,
  domainMeta: {},
};

const ANATOMICAL_REGIONS = [
  'Prefrontal',
  'Temporal',
  'Parietal',
  'Occipital',
  'Dorsal',
  'Frontal',
  'Insular',
  'Limbic',
  'Motor',
  'Ventral',
  'Somatosensory',
  'Association',
];

export function slugify(text) {
  const map = { ç: 'c', ğ: 'g', ı: 'i', İ: 'i', ö: 'o', ş: 's', ü: 'u' };
  return (
    String(text || '')
      .toLowerCase()
      .replace(/[çğıİöşü]/g, (ch) => map[ch] || ch)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 44) || 'note'
  );
}

export function safeResolveBrainPath(brainRoot, relPath) {
  if (!relPath || typeof relPath !== 'string') return null;
  const normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const full = path.resolve(brainRoot, normalized);
  if (!full.startsWith(brainRoot + path.sep) && full !== brainRoot) {
    return null;
  }
  const topSegment = normalized.split('/')[0];
  if (IGNORE_DIRS.has(topSegment) || topSegment.startsWith('.')) return null;
  return { full, rel: normalized };
}

export async function loadBrainConfig(brainRoot) {
  const cfgPath = path.join(brainRoot, 'brain.config.json');
  let parsed = {};
  try {
    const raw = await fsp.readFile(cfgPath, 'utf8');
    parsed = JSON.parse(raw);
  } catch {
    // Optional config file
  }
  const folderName = path.basename(brainRoot) || 'brain-os';
  // Detect Turkish default if AGENTS.md contains Turkish headings and no explicit lang set
  let detectedLang = parsed.lang;
  if (!detectedLang) {
    try {
      const agentsRaw = await fsp.readFile(path.join(brainRoot, 'AGENTS.md'), 'utf8');
      detectedLang = /Çalışma Anayasası|İkinci Beyin|Temel Prensipler/i.test(agentsRaw) ? 'tr' : 'en';
    } catch {
      detectedLang = 'en';
    }
  }
  return {
    ...DEFAULT_CONFIG,
    ...parsed,
    name: parsed.name || folderName,
    lang: detectedLang === 'tr' ? 'tr' : 'en',
    staleDays: Number(parsed.staleDays) > 0 ? Number(parsed.staleDays) : 14,
    domainMeta: parsed.domainMeta && typeof parsed.domainMeta === 'object' ? parsed.domainMeta : {},
  };
}

export function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { meta: {}, body: raw };
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const m = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].trim();
    let val = m[2].trim();
    if (!val) {
      meta[key] = '';
    } else if (val.startsWith('[') && val.endsWith(']')) {
      meta[key] = val
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean);
    } else if (val === 'true' || val === 'false') {
      meta[key] = val === 'true';
    } else if (/^-?\d+(\.\d+)?$/.test(val)) {
      meta[key] = Number(val);
    } else {
      meta[key] = val.replace(/^['"]|['"]$/g, '');
    }
  }
  return { meta, body: raw.slice(match[0].length) };
}

export function classifyNode(relPath, meta) {
  const parts = relPath.split('/');
  const base = path.basename(relPath, '.md').toLowerCase();

  if (parts[0] === 'domains' && parts.length >= 2) {
    const domain = parts[1];
    let role = meta.role || 'note';
    if (base === 'playbook') role = 'playbook';
    else if (base === 'state') role = 'state';
    else if (base === 'decisions') role = 'decisions';
    return { cluster: domain, layer: 'compiled', role };
  }

  if (parts[0] === 'raw') {
    return {
      cluster: 'raw',
      layer: 'raw',
      role: parts[1] === 'captures' ? 'raw-capture' : 'raw-inbox',
    };
  }

  if (parts[0] === 'core') {
    return { cluster: 'core', layer: 'core', role: base };
  }

  return { cluster: 'core', layer: 'system', role: base };
}

export function extractTitle(relPath, meta, body) {
  if (meta.title && typeof meta.title === 'string') return meta.title.trim();
  const h1 = body.match(/^#\s+(.+)$/m);
  if (h1) return h1[1].trim();
  return path.basename(relPath, '.md');
}

export function extractExcerpt(body, maxLen = 180) {
  const cleaned = body
    .replace(/^#.*$/gm, '')
    .replace(/^>.*$/gm, '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, maxLen);
}

export function extractSections(body, fallbackHeading = 'Overview') {
  const lines = body.split(/\r?\n/);
  const sections = [];
  let currentHeading = fallbackHeading;
  let startLine = 1;
  let buffer = [];

  const flush = () => {
    const text = buffer.join('\n').trim();
    if (!text) return;
    const words = text.split(/\s+/).filter(Boolean).length;
    sections.push({
      heading: currentHeading,
      anchor: slugify(currentHeading),
      text,
      words,
      line: startLine,
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h = line.match(/^(#{1,3})\s+(.+)$/);
    if (h) {
      flush();
      currentHeading = h[2].trim();
      startLine = i + 1;
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  flush();
  return sections;
}

const TYPED_RELATION_KEYS = new Set([
  'depends_on',
  'supersedes',
  'feeds_into',
  'contradicts',
  'hardware_bridge',
  'synergy',
  'blocks',
]);

export function extractTypedAndPlainLinks(text) {
  const typed = [];
  const plain = [];

  // Strip fenced code blocks so example syntax inside docs doesn't trigger false links
  const cleaned = text.replace(/```[\s\S]*?```/g, '');

  // Typed inline syntax: [depends_on:: [[target]]] or depends_on:: [[target]]
  const typedRegex =
    /\[?\b(depends_on|supersedes|feeds_into|contradicts|hardware_bridge|synergy|blocks)\s*::\s*\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]\]?/gi;
  let tm;
  const matchedSpans = [];
  while ((tm = typedRegex.exec(cleaned)) !== null) {
    const relation = tm[1].toLowerCase();
    const target = tm[2].trim().replace(/\\/g, '/').replace(/\.md$/i, '');
    if (TYPED_RELATION_KEYS.has(relation) && target) {
      typed.push({ target, relation });
      matchedSpans.push([tm.index, tm.index + tm[0].length]);
    }
  }

  // Plain [[wikilinks]]
  const plainRegex = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g;
  let pm;
  while ((pm = plainRegex.exec(cleaned)) !== null) {
    const insideTyped = matchedSpans.some(([s, e]) => pm.index >= s && pm.index < e);
    const target = pm[1].trim().replace(/\\/g, '/').replace(/\.md$/i, '');
    if (!target) continue;
    if (!insideTyped) {
      plain.push(target);
    }
  }

  return { typed, plain };
}

export function parseDecisions(body, role) {
  const result = {
    active: 0,
    superseded: 0,
    rejected: 0,
    hypothesis: 0,
    items: [],
  };

  const lines = body.split(/\r?\n/);
  let currentSectionMode = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Detect explicit lifecycle tags anywhere: [ACTIVE], [SUPERSEDED], [REJECTED], [HYPOTHESIS]
    const tagMatch = line.match(/\[(ACTIVE|SUPERSEDED|REJECTED|HYPOTHESIS)\]/i);
    if (tagMatch) {
      const status = tagMatch[1].toLowerCase();
      const text = line
        .replace(/^[-*#>\d.\s]+/, '')
        .replace(/\[(ACTIVE|SUPERSEDED|REJECTED|HYPOTHESIS)\]/i, '')
        .trim();
      result[status]++;
      result.items.push({ status, text: text.slice(0, 140), line: i + 1 });
      continue;
    }

    // For DECISIONS.md files without explicit tags, infer gracefully from section headers + bullets
    if (role === 'decisions') {
      const h = line.match(/^#{2,3}\s+(.+)$/);
      if (h) {
        const heading = h[1].toLowerCase();
        if (/vazge|rejected|ertelen|discard|avoid|reddedilen/i.test(heading)) {
          currentSectionMode = 'rejected';
        } else if (/superseded|değişen|eski|iptal|replaced|deprecated/i.test(heading)) {
          currentSectionMode = 'superseded';
        } else if (/hipotez|hypothesis|deneme|experiment|rfc|open/i.test(heading)) {
          currentSectionMode = 'hypothesis';
        } else {
          currentSectionMode = 'active';
        }
        continue;
      }

      if (currentSectionMode && /^[-*]\s+\*\*/.test(line)) {
        const text = line.replace(/^[-*]\s+/, '').trim();
        result[currentSectionMode]++;
        result.items.push({ status: currentSectionMode, text: text.slice(0, 140), line: i + 1 });
      }
    }
  }

  return result;
}

export function computeFreshness(updatedStr, mtimeMs, role, layer, staleDays = 14) {
  let ts = mtimeMs || Date.now();
  if (typeof updatedStr === 'string' && /^\d{4}-\d{2}-\d{2}/.test(updatedStr)) {
    const parsed = Date.parse(updatedStr.slice(0, 10) + 'T12:00:00Z');
    if (!Number.isNaN(parsed)) {
      // Use the newer of frontmatter date or file mtime so recent edits stay fresh
      ts = Math.max(parsed, mtimeMs || 0);
    }
  }
  const ageDays = Math.max(0, (Date.now() - ts) / 86400000);

  if (layer === 'raw') {
    // Immutable raw archives gently settle to archival patina (0.72) rather than rotting
    const f = Math.max(0.72, Math.exp(-ageDays / 120));
    return {
      freshness: Number(f.toFixed(3)),
      freshnessPct: Math.round(f * 100),
      ageDays: Number(ageDays.toFixed(1)),
      isStale: false,
    };
  }

  const halfLife =
    role === 'state' || role === 'handoff'
      ? staleDays * 1.35
      : role === 'playbook' || role === 'decisions'
      ? staleDays * 3.5
      : staleDays * 2.5;

  const freshness = Math.max(0.18, Math.min(1.0, Math.pow(0.5, ageDays / Math.max(1, halfLife))));
  const isStale = (role === 'state' || role === 'handoff') && ageDays > staleDays;

  return {
    freshness: Number(freshness.toFixed(3)),
    freshnessPct: Math.round(freshness * 100),
    ageDays: Number(ageDays.toFixed(1)),
    isStale,
  };
}

export async function walkMarkdownFiles(dir, prefix = '') {
  const results = [];
  let entries = [];
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name) || entry.name.startsWith('.')) continue;
      const sub = await walkMarkdownFiles(
        path.join(dir, entry.name),
        prefix ? `${prefix}/${entry.name}` : entry.name
      );
      results.push(...sub);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      // Skip root README / LICENSE / CONTRIBUTING so open-source repo meta doesn't pollute the brain graph
      const lower = entry.name.toLowerCase();
      if (!prefix && (lower === 'readme.md' || lower === 'contributing.md' || lower === 'license.md' || lower === 'claude.md')) {
        continue;
      }
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      results.push({ rel, full: path.join(dir, entry.name) });
    }
  }
  return results;
}

function prettifyDomainName(domainId) {
  const match = domainId.match(/^(\d+)-(.+)$/);
  const num = match ? match[1] : '';
  const slug = match ? match[2] : domainId;
  const words = slug
    .split('-')
    .filter(Boolean)
    .map((w) => (w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)));
  const title = words.join(' ');
  const short = words.slice(0, 2).join(' ').slice(0, 12);
  return {
    short: short || domainId,
    label: num ? `${num} · ${title}` : title,
  };
}

// Per-root incremental cache:
// 1. Snapshot cache invalidated instantly by fs.watch() or atomic writes -> <1ms warm reads even at 2,000+ notes.
// 2. Per-file (mtimeMs + size) parse cache -> editing 1 note in a 2,000-note vault only re-parses that 1 file.
const rootCaches = new Map();

function getRootCache(brainRoot) {
  const key = path.resolve(brainRoot);
  let entry = rootCaches.get(key);
  if (!entry) {
    entry = {
      fileCache: new Map(), // fullPath -> { mtimeMs, size, parsed }
      snapshot: null,
      dirty: true,
      builtAt: 0,
      watcher: null,
      watcherActive: false,
    };
    try {
      const watcher = fs.watch(key, { recursive: true }, (_ev, filename) => {
        if (!filename) {
          entry.dirty = true;
          return;
        }
        const norm = String(filename).replace(/\\/g, '/');
        const top = norm.split('/')[0];
        if (IGNORE_DIRS.has(top) || top.startsWith('.')) return;
        if (norm.toLowerCase().endsWith('.md') || norm === 'brain.config.json') {
          entry.dirty = true;
        }
      });
      watcher.unref?.(); // Never keep CLI / one-shot scripts alive
      entry.watcher = watcher;
      entry.watcherActive = true;
    } catch {
      entry.watcherActive = false;
    }
    rootCaches.set(key, entry);
  }
  return entry;
}

export function invalidateBrainCache(brainRoot) {
  const entry = rootCaches.get(path.resolve(brainRoot));
  if (entry) {
    entry.dirty = true;
    entry.snapshot = null;
  }
}

export async function loadBrainSnapshot(brainRoot, options = {}) {
  const cache = getRootCache(brainRoot);
  const maxAgeMs = cache.watcherActive ? 300_000 : 2_000;
  if (!options.force && cache.snapshot && !cache.dirty && Date.now() - cache.builtAt < maxAgeMs) {
    return cache.snapshot;
  }

  const [config, files] = await Promise.all([
    loadBrainConfig(brainRoot),
    walkMarkdownFiles(brainRoot),
  ]);

  const nodes = [];
  const docs = new Map();
  const lookup = new Map();
  const rawLinks = [];
  const seenFullPaths = new Set();

  // Stat & incrementally parse in bounded batches for fast 1,500+ note performance
  const BATCH = 64;
  for (let i = 0; i < files.length; i += BATCH) {
    const slice = files.slice(i, i + BATCH);
    const parsedBatch = await Promise.all(
      slice.map(async (file) => {
        seenFullPaths.add(file.full);
        const stat = await fsp.stat(file.full);
        const cached = cache.fileCache.get(file.full);
        if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
          return { file, stat, ...cached.parsed };
        }
        const content = await fsp.readFile(file.full, 'utf8');
        const { meta, body } = parseFrontmatter(content);
        const id = file.rel.replace(/\.md$/i, '');
        const cls = classifyNode(file.rel, meta);
        const title = extractTitle(file.rel, meta, body);
        const words = body.trim() ? body.trim().split(/\s+/).length : 0;
        const excerpt = extractExcerpt(body);
        const decisions = parseDecisions(body, cls.role);
        const sections = extractSections(body, title);
        const extracted = extractTypedAndPlainLinks(content);
        const parsed = {
          content,
          meta,
          body,
          id,
          cls,
          title,
          words,
          excerpt,
          decisions,
          sections,
          extracted,
        };
        cache.fileCache.set(file.full, { mtimeMs: stat.mtimeMs, size: stat.size, parsed });
        return { file, stat, ...parsed };
      })
    );

    for (const item of parsedBatch) {
      const { file, stat, content, meta, body, id, cls, title, words, excerpt, decisions, sections, extracted } = item;
      const updated =
        (typeof meta.updated === 'string' && meta.updated) ||
        (typeof meta.date === 'string' && meta.date) ||
        stat.mtime.toISOString().slice(0, 10);

      const fresh = computeFreshness(updated, stat.mtimeMs, cls.role, cls.layer, config.staleDays);

      const node = {
        id,
        path: file.rel,
        title,
        cluster: cls.cluster,
        layer: cls.layer,
        role: cls.role,
        priority: meta.priority || null,
        updated,
        mtimeMs: stat.mtimeMs,
        words,
        excerpt,
        domains: Array.isArray(meta.domains) ? meta.domains : [],
        tags: Array.isArray(meta.tags) ? meta.tags : [],
        freshness: fresh.freshness,
        freshnessPct: fresh.freshnessPct,
        ageDays: fresh.ageDays,
        isStale: fresh.isStale,
        decisions: {
          active: decisions.active,
          superseded: decisions.superseded,
          rejected: decisions.rejected,
          hypothesis: decisions.hypothesis,
        },
        links: [],
        typedLinks: [],
        inDegree: 0,
        outDegree: 0,
      };

      nodes.push(node);
      docs.set(id, {
        id,
        path: file.rel,
        title,
        meta,
        body,
        raw: content,
        sections,
        decisions,
        node,
      });

      lookup.set(id.toLowerCase(), id);
      const base = path.basename(id).toLowerCase();
      if (!lookup.has(base)) lookup.set(base, id);

      rawLinks.push({ source: id, typed: extracted.typed, plain: extracted.plain });
    }
  }

  // Prune deleted files from incremental fileCache
  for (const cachedPath of cache.fileCache.keys()) {
    if (!seenFullPaths.has(cachedPath)) {
      cache.fileCache.delete(cachedPath);
    }
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const edgeMap = new Map();
  const edges = [];
  const brokenLinks = [];

  function addEdge(source, target, kind = 'wikilink', relation = null) {
    if (!source || !target || source === target) return;
    const key = source < target ? `${source}::${target}` : `${target}::${source}`;
    const existing = edgeMap.get(key);
    // Upgrade structural edge to wikilink/typed/synergy if a stronger semantic link exists
    const rank = { structure: 1, synergy: 2, provenance: 3, wikilink: 4, typed: 5 };
    if (existing) {
      if ((rank[kind] || 0) > (rank[existing.kind] || 0)) {
        existing.kind = kind;
        if (relation) existing.relation = relation;
      }
      return;
    }
    const edge = { source, target, kind, ...(relation ? { relation } : {}) };
    edgeMap.set(key, edge);
    edges.push(edge);
  }

  for (const item of rawLinks) {
    const sourceNode = nodeMap.get(item.source);

    for (const t of item.typed) {
      const resolved = lookup.get(t.target.toLowerCase());
      if (resolved) {
        addEdge(item.source, resolved, 'typed', t.relation);
        if (sourceNode) {
          if (!sourceNode.links.includes(resolved)) sourceNode.links.push(resolved);
          sourceNode.typedLinks.push({ target: resolved, relation: t.relation });
        }
      } else {
        brokenLinks.push({ source: item.source, target: t.target, relation: t.relation });
      }
    }

    for (const rawTarget of item.plain) {
      const resolved = lookup.get(rawTarget.toLowerCase());
      if (resolved) {
        addEdge(item.source, resolved, 'wikilink');
        if (sourceNode && !sourceNode.links.includes(resolved)) {
          sourceNode.links.push(resolved);
        }
      } else {
        // Ignore template placeholders like <alan> or domains/<ilgili-alan>/
        if (!/[<>]/.test(rawTarget) && rawTarget.length > 1) {
          brokenLinks.push({ source: item.source, target: rawTarget, relation: null });
        }
      }
    }
  }

  // Structural cohesion + provenance + automatic cross-domain synergy bridges
  const domainCaptureRefs = new Map(); // rawId -> Set<domainId>

  for (const node of nodes) {
    const isDomainCluster = node.layer === 'compiled';
    if (isDomainCluster) {
      const stateId = `domains/${node.cluster}/STATE`;
      const playbookId = `domains/${node.cluster}/PLAYBOOK`;
      if (node.id !== stateId && lookup.has(stateId.toLowerCase())) {
        addEdge(node.id, stateId, 'structure');
      }
      if (node.role === 'note' && lookup.has(playbookId.toLowerCase())) {
        addEdge(node.id, playbookId, 'structure');
      }
    } else if (node.cluster === 'raw') {
      const referencedDomains = new Set();
      for (const dom of node.domains) {
        const domState = `domains/${dom}/STATE`;
        if (lookup.has(domState.toLowerCase())) {
          addEdge(node.id, domState, 'provenance');
          referencedDomains.add(dom);
        }
      }
      if (referencedDomains.size >= 2) {
        domainCaptureRefs.set(node.id, [...referencedDomains]);
      }
      if (lookup.has('index')) {
        addEdge(node.id, 'index', 'structure');
      }
    } else if (node.cluster === 'core' && node.id !== 'index' && lookup.has('index')) {
      addEdge(node.id, 'index', 'structure');
    }
  }

  // Cross-domain synergy edges inferred when a raw capture feeds 2+ domains
  for (const [_rawId, doms] of domainCaptureRefs.entries()) {
    for (let i = 0; i < doms.length; i++) {
      for (let j = i + 1; j < doms.length; j++) {
        const a = `domains/${doms[i]}/STATE`;
        const b = `domains/${doms[j]}/STATE`;
        if (lookup.has(a.toLowerCase()) && lookup.has(b.toLowerCase())) {
          addEdge(a, b, 'synergy', 'shared_provenance');
        }
      }
    }
  }

  // Compute degree metrics
  for (const e of edges) {
    const a = nodeMap.get(e.source);
    const b = nodeMap.get(e.target);
    if (a) a.outDegree++;
    if (b) b.inDegree++;
  }

  // Dynamic domain discovery (works for ANY number of domains, no hardcoding!)
  const domainIds = [
    ...new Set(nodes.filter((n) => n.layer === 'compiled').map((n) => n.cluster)),
  ].sort();

  const domainList = domainIds.map((id, idx) => {
    const cfgMeta = config.domainMeta[id] || {};
    const stateDoc = docs.get(`domains/${id}/STATE`);
    const pretty = prettifyDomainName(id);
    const stateShort = stateDoc?.meta?.short;
    const stateLabel = stateDoc?.meta?.domain_label;

    const domainNodes = nodes.filter((n) => n.cluster === id);
    const avgFreshness = domainNodes.length
      ? Math.round(
          (domainNodes.reduce((sum, n) => sum + n.freshness, 0) / domainNodes.length) * 100
        )
      : 100;

    return {
      id,
      index: idx,
      short: cfgMeta.short || stateShort || pretty.short,
      label: cfgMeta.label || stateLabel || pretty.label,
      region: cfgMeta.region || ANATOMICAL_REGIONS[idx % ANATOMICAL_REGIONS.length],
      nodeCount: domainNodes.length,
      freshnessPct: avgFreshness,
      stale: domainNodes.some((n) => n.isStale),
    };
  });

  // Aggregate decision lifecycle counts
  const decisionSummary = { active: 0, superseded: 0, rejected: 0, hypothesis: 0 };
  for (const n of nodes) {
    decisionSummary.active += n.decisions.active;
    decisionSummary.superseded += n.decisions.superseded;
    decisionSummary.rejected += n.decisions.rejected;
    decisionSummary.hypothesis += n.decisions.hypothesis;
  }

  const snapshot = {
    brainRoot,
    config,
    nodes,
    nodeMap,
    docs,
    edges,
    brokenLinks,
    domains: domainList,
    decisions: decisionSummary,
    stats: {
      totalNodes: nodes.length,
      totalEdges: edges.length,
      typedEdges: edges.filter((e) => e.kind === 'typed' || e.kind === 'synergy').length,
      domains: domainIds.length,
      rawCount: nodes.filter((n) => n.layer === 'raw').length,
      wordsTotal: nodes.reduce((s, n) => s + n.words, 0),
      updatedAt: new Date().toISOString(),
    },
  };

  cache.snapshot = snapshot;
  cache.dirty = false;
  cache.builtAt = Date.now();
  return snapshot;
}

export async function captureMemory(brainRoot, { text, domain = 'core', title: customTitle, tags = [] }) {
  const cleanText = String(text || '').trim();
  if (!cleanText) throw new Error('Empty capture text');

  const config = await loadBrainConfig(brainRoot);
  const safeDomain =
    typeof domain === 'string' && domain && domain !== 'all' && domain !== 'raw'
      ? domain
      : 'core';

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const firstLine = cleanText.split(/\r?\n/)[0];
  const title = (customTitle ? String(customTitle).trim() : firstLine).slice(0, 76);
  const slug = slugify(title);
  const baseName = `${dateStr}-${slug}`;

  const capturesDir = path.join(brainRoot, 'raw', 'captures');
  await fsp.mkdir(capturesDir, { recursive: true });

  let filename = `${baseName}.md`;
  let counter = 2;
  while (fs.existsSync(path.join(capturesDir, filename))) {
    filename = `${baseName}-${counter}.md`;
    counter++;
  }

  const rel = `raw/captures/${filename}`;
  const cleanTags = Array.isArray(tags) ? tags.map((t) => slugify(t)).filter(Boolean) : [];
  const headerLine =
    config.lang === 'tr'
      ? `> Ham kayıt · \`${dateStr} ${timeStr}\``
      : `> Immutable raw capture · \`${dateStr} ${timeStr}\``;

  const fmLines = [
    '---',
    `title: "${title.replace(/"/g, '\\"')}"`,
    `date: ${dateStr}`,
    'type: raw-capture',
    'immutable: true',
    `domains: [${safeDomain}]`,
  ];
  if (cleanTags.length) fmLines.push(`tags: [${cleanTags.join(', ')}]`);
  fmLines.push('---', '', `# ${title}`, '', headerLine, '', cleanText, '');

  await fsp.writeFile(path.join(capturesDir, filename), fmLines.join('\n'), 'utf8');

  // Append concise entry to log.md
  const logPath = path.join(brainRoot, 'log.md');
  try {
    const logRaw = await fsp.readFile(logPath, 'utf8');
    const id = rel.replace(/\.md$/, '');
    const entry =
      config.lang === 'tr'
        ? `- **${dateStr} ${timeStr}** | \`${safeDomain}\` | Ham kayıt eklendi: "${title}" · Kaynak: [[${id}]].`
        : `- **${dateStr} ${timeStr}** | \`${safeDomain}\` | Raw capture added: "${title}" · Source: [[${id}]].`;

    const trMarker = 'En yeni kayıt en üsttedir.';
    const enMarker = 'Newest entries first.';
    let updatedLog;
    if (logRaw.includes(trMarker)) {
      updatedLog = logRaw.replace(trMarker, `${trMarker}\n\n${entry}`);
    } else if (logRaw.includes(enMarker)) {
      updatedLog = logRaw.replace(enMarker, `${enMarker}\n\n${entry}`);
    } else {
      updatedLog = `${logRaw.trim()}\n${entry}\n`;
    }
    await fsp.writeFile(logPath, updatedLog, 'utf8');
  } catch {
    // log.md optional
  }

  invalidateBrainCache(brainRoot);

  return {
    id: rel.replace(/\.md$/, ''),
    path: rel,
    title,
    domain: safeDomain,
    date: dateStr,
  };
}

export async function createDomain(brainRoot, { name, short, summary }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Domain name is required');

  const config = await loadBrainConfig(brainRoot);
  const domainsDir = path.join(brainRoot, 'domains');
  await fsp.mkdir(domainsDir, { recursive: true });

  const existing = (await fsp.readdir(domainsDir, { withFileTypes: true }))
    .filter((e) => e.isDirectory())
    .map((e) => e.name);

  let maxNum = 0;
  for (const dir of existing) {
    const m = dir.match(/^(\d+)-/);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  const nextNum = String(maxNum + 1).padStart(2, '0');
  const slug = slugify(cleanName);
  const domainId = `${nextNum}-${slug}`;
  const targetDir = path.join(domainsDir, domainId);

  if (fs.existsSync(targetDir)) {
    throw new Error(`Domain already exists: ${domainId}`);
  }
  await fsp.mkdir(targetDir, { recursive: true });

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const shortLabel = (short ? String(short).trim() : cleanName).slice(0, 14);
  const desc =
    String(summary || '').trim() ||
    (config.lang === 'tr'
      ? `${cleanName} alanı için aktif çalışma durumu, strateji ve karar günlüğü.`
      : `Active working state, agent playbook, and decision log for ${cleanName}.`);

  const isTr = config.lang === 'tr';

  const stateMd = isTr
    ? [
        '---',
        `title: "${nextNum} · ${cleanName} — Durum"`,
        `short: "${shortLabel}"`,
        `domain_label: "${nextNum} · ${cleanName}"`,
        `updated: ${dateStr}`,
        'role: state',
        '---',
        '',
        `# ${cleanName} — Güncel Durum`,
        '',
        `> ${desc}`,
        '',
        '## Aktif Odak',
        '',
        '- Alan yeni açıldı; ilk hedefler ve kısıtlar belirleniyor.',
        '',
        '## Sonraki Adımlar',
        '',
        `- [ ] [[domains/${domainId}/PLAYBOOK|Playbook]] kurallarını netleştir.`,
        `- [ ] İlk kritik kararları [[domains/${domainId}/DECISIONS|Kararlar]] dosyasına işle.`,
        '',
        '## Bağlantılar',
        '',
        `- [[index|Beyin Haritası]]`,
        `- [[domains/${domainId}/PLAYBOOK]]`,
        `- [[domains/${domainId}/DECISIONS]]`,
        '',
      ].join('\n')
    : [
        '---',
        `title: "${nextNum} · ${cleanName} — State"`,
        `short: "${shortLabel}"`,
        `domain_label: "${nextNum} · ${cleanName}"`,
        `updated: ${dateStr}`,
        'role: state',
        '---',
        '',
        `# ${cleanName} — Current State`,
        '',
        `> ${desc}`,
        '',
        '## Active Focus',
        '',
        '- Domain initialized; defining concrete milestones and constraints.',
        '',
        '## Next Actions',
        '',
        `- [ ] Define agent execution rules in [[domains/${domainId}/PLAYBOOK|Playbook]].`,
        `- [ ] Log initial architectural choices in [[domains/${domainId}/DECISIONS|Decisions]].`,
        '',
        '## Links',
        '',
        `- [[index|Brain Index]]`,
        `- [[domains/${domainId}/PLAYBOOK]]`,
        `- [[domains/${domainId}/DECISIONS]]`,
        '',
      ].join('\n');

  const playbookMd = isTr
    ? [
        '---',
        `title: "${nextNum} · ${cleanName} — Playbook"`,
        `updated: ${dateStr}`,
        'role: playbook',
        '---',
        '',
        `# ${cleanName} — Ajan Playbook`,
        '',
        `> Bu dosya ${cleanName} alanında çalışan yapay zeka ajanları için doğrudan uygulanacak tarz, kısıt ve kalite kurallarını tanımlar.`,
        '',
        '## Temel Kurallar',
        '',
        '- Net, ölçülebilir ve kanıta dayalı çıktılar üret.',
        '- Değişiklik öncesi [[domains/' + domainId + '/DECISIONS|Kararlar]] dosyasındaki reddedilmiş yaklaşımları kontrol et.',
        '',
        '## Referanslar',
        '',
        `- [[domains/${domainId}/STATE]]`,
        `- [[core/principles]]`,
        '',
      ].join('\n')
    : [
        '---',
        `title: "${nextNum} · ${cleanName} — Playbook"`,
        `updated: ${dateStr}`,
        'role: playbook',
        '---',
        '',
        `# ${cleanName} — Agent Playbook`,
        '',
        `> Executable constraints, style rules, and verification checklists for AI agents operating inside ${cleanName}.`,
        '',
        '## Core Directives',
        '',
        '- Produce concrete, evidence-backed outputs with zero fluff.',
        `- Check [[domains/${domainId}/DECISIONS|Decisions]] before proposing alternatives so rejected paths are never repeated.`,
        '',
        '## References',
        '',
        `- [[domains/${domainId}/STATE]]`,
        `- [[core/principles]]`,
        '',
      ].join('\n');

  const decisionsMd = isTr
    ? [
        '---',
        `title: "${nextNum} · ${cleanName} — Kararlar"`,
        `updated: ${dateStr}`,
        'role: decisions',
        '---',
        '',
        `# ${cleanName} — Karar Günlüğü`,
        '',
        '## Aktif Kararlar',
        '',
        `- [ACTIVE] **${dateStr} · Alan başlatıldı:** ${desc}`,
        '',
        '## Hipotezler',
        '',
        '- [HYPOTHESIS] İlk doğrulama döngüsü sonrası güncellenecek.',
        '',
        '## Vazgeçilen / Değiştirilen',
        '',
        `> Değişen kararları silme; \`[SUPERSEDED]\` veya \`[REJECTED]\` etiketiyle nedenini burada tut.`,
        '',
      ].join('\n')
    : [
        '---',
        `title: "${nextNum} · ${cleanName} — Decisions"`,
        `updated: ${dateStr}`,
        'role: decisions',
        '---',
        '',
        `# ${cleanName} — Decision Log`,
        '',
        '## Active Decisions',
        '',
        `- [ACTIVE] **${dateStr} · Domain initialized:** ${desc}`,
        '',
        '## Hypotheses',
        '',
        '- [HYPOTHESIS] Validate first iteration metrics before locking long-term architecture.',
        '',
        '## Superseded & Rejected',
        '',
        '> Never delete changed decisions; mark them `[SUPERSEDED]` or `[REJECTED]` with rationale so agents avoid repeating dead ends.',
        '',
      ].join('\n');

  await Promise.all([
    fsp.writeFile(path.join(targetDir, 'STATE.md'), stateMd, 'utf8'),
    fsp.writeFile(path.join(targetDir, 'PLAYBOOK.md'), playbookMd, 'utf8'),
    fsp.writeFile(path.join(targetDir, 'DECISIONS.md'), decisionsMd, 'utf8'),
  ]);

  // Register in index.md if present
  const indexPath = path.join(brainRoot, 'index.md');
  try {
    const idxRaw = await fsp.readFile(indexPath, 'utf8');
    const linkLine = `- **${nextNum} · ${cleanName}:** [[domains/${domainId}/STATE|State]] · [[domains/${domainId}/PLAYBOOK|Playbook]] · [[domains/${domainId}/DECISIONS|Decisions]]`;
    if (!idxRaw.includes(`domains/${domainId}/STATE`)) {
      await fsp.writeFile(indexPath, `${idxRaw.trimEnd()}\n${linkLine}\n`, 'utf8');
    }
  } catch {
    // index.md optional
  }

  // Register in log.md if present
  const logPath = path.join(brainRoot, 'log.md');
  try {
    const logRaw = await fsp.readFile(logPath, 'utf8');
    const entry = isTr
      ? `- **${dateStr}** | \`${domainId}\` | Yeni alan oluşturuldu: **${cleanName}** · [[domains/${domainId}/STATE]].`
      : `- **${dateStr}** | \`${domainId}\` | New domain created: **${cleanName}** · [[domains/${domainId}/STATE]].`;
    const trMarker = 'En yeni kayıt en üsttedir.';
    const enMarker = 'Newest entries first.';
    const updatedLog = logRaw.includes(trMarker)
      ? logRaw.replace(trMarker, `${trMarker}\n\n${entry}`)
      : logRaw.includes(enMarker)
      ? logRaw.replace(enMarker, `${enMarker}\n\n${entry}`)
      : `${logRaw.trim()}\n${entry}\n`;
    await fsp.writeFile(logPath, updatedLog, 'utf8');
  } catch {
    // log.md optional
  }

  invalidateBrainCache(brainRoot);

  return {
    id: domainId,
    stateId: `domains/${domainId}/STATE`,
    short: shortLabel,
    label: `${nextNum} · ${cleanName}`,
    files: [
      `domains/${domainId}/STATE.md`,
      `domains/${domainId}/PLAYBOOK.md`,
      `domains/${domainId}/DECISIONS.md`,
    ],
  };
}
