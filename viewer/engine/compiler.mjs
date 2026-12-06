import { hybridSearch, normalizeText, tokenize } from './search.mjs';

export function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(String(text).length / 3.8);
}

function resolveDomainId(snapshot, domainInput) {
  if (!domainInput || domainInput === 'all') return null;
  const q = normalizeText(domainInput);
  const exact = snapshot.domains.find((d) => normalizeText(d.id) === q);
  if (exact) return exact.id;
  const partial = snapshot.domains.find(
    (d) => normalizeText(d.id).includes(q) || normalizeText(d.short).includes(q) || normalizeText(d.label).includes(q)
  );
  return partial ? partial.id : domainInput;
}

function rolePriority(role) {
  switch (role) {
    case 'playbook':
      return 1.35;
    case 'decisions':
      return 1.3;
    case 'state':
      return 1.25;
    case 'handoff':
      return 1.15;
    case 'principles':
      return 1.1;
    case 'note':
      return 1.0;
    case 'raw-capture':
      return 0.78;
    default:
      return 0.85;
  }
}

/**
 * Token-Budgeted Context Compiler:
 * Compiles strictly isolated, source-cited context within `maxTokens`
 * so AI agents get surgical rules, active decisions, and current state
 * without context bloat or cross-domain bleed.
 */
export function compileContext(snapshot, options = {}) {
  const t0 = performance.now();
  const maxTokens = Math.max(250, Math.min(8000, Number(options.maxTokens) || 1400));
  const query = String(options.query || '').trim();
  const domainId = resolveDomainId(snapshot, options.domain);
  const includeCore = options.includeCore !== false;
  const includeRaw = Boolean(options.includeRaw);

  const queryTerms = tokenize(query);
  const searchBoostMap = new Map();
  if (query) {
    const searchRes = hybridSearch(snapshot, query, { limit: 16 });
    for (const hit of searchRes.hits) {
      searchBoostMap.set(hit.id, hit.score);
    }
  }

  // Gather candidate sections strictly scoped to target domain + optional core + high-relevance query hits
  const candidates = [];

  for (const [id, doc] of snapshot.docs.entries()) {
    const node = doc.node;
    const isTargetDomain = domainId ? node.cluster === domainId : false;
    const isCoreEssential = includeCore && (id === 'core/principles' || id === 'core/handoff');
    const searchScore = searchBoostMap.get(id) || 0;
    const isRelevantRaw =
      node.layer === 'raw' &&
      (includeRaw || searchScore >= 3.0) &&
      (!domainId || node.domains.includes(domainId) || searchScore >= 4.0);

    // Context isolation gate: never leak unrelated domains unless query explicitly matches strongly
    if (domainId) {
      const allowed = isTargetDomain || isCoreEssential || isRelevantRaw || searchScore >= 4.5;
      if (!allowed) continue;
    } else if (!query) {
      // No domain & no query: compile executive brain overview (core + domain STATE anchors)
      if (node.layer !== 'core' && node.role !== 'state') continue;
    } else if (searchScore <= 0 && !isCoreEssential) {
      continue;
    }

    for (const sec of doc.sections) {
      const cleanLines = sec.text.split(/\r?\n/).filter((l) => {
        // Compact superseded lines unless user explicitly queried for history
        if (/\[SUPERSEDED\]/i.test(l) && !/eski|history|superseded|neden/i.test(query)) {
          return false;
        }
        return true;
      });
      const text = cleanLines.join('\n').trim();
      if (!text) continue;

      let secQueryBoost = 0;
      if (queryTerms.length) {
        const normSec = normalizeText(sec.heading + ' ' + text);
        for (const t of queryTerms) {
          if (normSec.includes(t)) secQueryBoost += 1.6;
        }
      }

      let score = rolePriority(node.role) * (0.75 + 0.25 * node.freshness);
      if (isTargetDomain) score += 3.2;
      if (isCoreEssential) score += 1.1;
      score += searchScore * 0.55 + secQueryBoost;

      candidates.push({
        nodeId: id,
        path: node.path,
        cluster: node.cluster,
        role: node.role,
        updated: node.updated,
        freshnessPct: node.freshnessPct,
        heading: sec.heading,
        anchor: sec.anchor,
        text,
        tokens: estimateTokens(text) + 18,
        score,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const headerLines = [
    `# Brain OS Compiled Context`,
    `> Scope: \`${domainId || 'global'}\`${query ? ` · Query: \`${query}\`` : ''} · Budget: \`${maxTokens} tokens\``,
    '',
  ];

  const formatBlock = (c, bodyText) =>
    [
      `## ${c.heading}`,
      `[source: ${c.path}#${c.anchor}, updated: ${c.updated}, freshness: ${c.freshnessPct}%]`,
      '',
      bodyText,
      '',
    ].join('\n');

  let usedTokens = estimateTokens(headerLines.join('\n'));
  const packed = [];
  const includedNodeSet = new Set();
  let omittedCount = 0;

  for (const cand of candidates) {
    const fullBlock = formatBlock(cand, cand.text);
    const blockTokens = estimateTokens(fullBlock);

    if (usedTokens + blockTokens <= maxTokens) {
      packed.push({ ...cand, tokens: blockTokens, rendered: fullBlock });
      usedTokens += blockTokens;
      includedNodeSet.add(cand.nodeId);
    } else if (maxTokens - usedTokens >= 75 && packed.length < 4) {
      // Truncate cleanly so final output stays strictly <= maxTokens
      const shellOverhead = estimateTokens(formatBlock(cand, '\n…[trimmed]'));
      const remainTokens = Math.max(20, maxTokens - usedTokens - shellOverhead - 4);
      const availChars = Math.max(80, Math.floor(remainTokens * 3.5));
      const trimmed = cand.text.slice(0, availChars).trim() + '\n…[trimmed to token budget]';
      const trimmedBlock = formatBlock(cand, trimmed);
      const trimmedTokens = estimateTokens(trimmedBlock);
      if (usedTokens + trimmedTokens <= maxTokens) {
        packed.push({ ...cand, text: trimmed, tokens: trimmedTokens, rendered: trimmedBlock, trimmed: true });
        usedTokens += trimmedTokens;
        includedNodeSet.add(cand.nodeId);
      } else {
        omittedCount++;
      }
    } else {
      omittedCount++;
    }
  }

  // Group output by role clarity (Playbook -> Decisions -> State -> Notes/Core/Raw)
  const orderRank = { playbook: 0, decisions: 1, state: 2, handoff: 3, principles: 4, note: 5, 'raw-capture': 6 };
  packed.sort((a, b) => (orderRank[a.role] ?? 7) - (orderRank[b.role] ?? 7));

  const bodyBlocks = packed.map((c) => c.rendered);
  const markdown = headerLines.join('\n') + bodyBlocks.join('\n');
  const elapsedMs = Number((performance.now() - t0).toFixed(2));

  return {
    markdown,
    usedTokens: estimateTokens(markdown),
    maxTokens,
    domain: domainId || 'global',
    query,
    includedNodes: [...includedNodeSet],
    includedSections: packed.map((p) => ({
      nodeId: p.nodeId,
      path: p.path,
      heading: p.heading,
      role: p.role,
      tokens: p.tokens,
      freshnessPct: p.freshnessPct,
      updated: p.updated,
    })),
    omittedCount,
    elapsedMs,
  };
}
