const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'are', 'was', 'were',
  'have', 'has', 'had', 'not', 'but', 'you', 'your', 'our', 'can', 'will', 'all', 'any',
  've', 'veya', 'ile', 'bir', 'bu', 'su', 'icin', 'gibi', 'ama', 'fakat', 'daha', 'cok',
  'olarak', 'olan', 'kadar', 'sonra', 'once', 'her', 'hem', 'ise', 'de', 'da', 'mi', 'mu',
]);

const ROLE_WEIGHT = {
  decisions: 1.24,
  playbook: 1.22,
  state: 1.18,
  handoff: 1.16,
  principles: 1.14,
  profile: 1.12,
  note: 1.02,
  'raw-capture': 0.92,
  'raw-inbox': 0.88,
};

export function normalizeText(str) {
  const map = { ç: 'c', ğ: 'g', ı: 'i', İ: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', Ö: 'o', Ş: 's', Ü: 'u' };
  return String(str || '')
    .replace(/[çğıİöşüÇĞÖŞÜ]/g, (c) => map[c] || c)
    .toLowerCase();
}

export function tokenize(str) {
  const norm = normalizeText(str);
  const raw = norm.match(/[a-z0-9]+/g) || [];
  const tokens = [];
  for (const t of raw) {
    if (t.length < 2) continue;
    if (STOP_WORDS.has(t)) continue;
    tokens.push(t);
  }
  return tokens;
}

function makeSnippet(body, terms) {
  const cleanBody = body.replace(/\r/g, '');
  const normBody = normalizeText(cleanBody);
  let bestIdx = -1;

  for (const term of terms) {
    const idx = normBody.indexOf(term);
    if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) {
      bestIdx = idx;
    }
  }

  if (bestIdx === -1) {
    return cleanBody
      .replace(/^#.*$/gm, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 175);
  }

  const start = Math.max(0, bestIdx - 60);
  const end = Math.min(cleanBody.length, bestIdx + 125);
  let snippet = cleanBody
    .slice(start, end)
    .replace(/\s+/g, ' ')
    .trim();
  if (start > 0) snippet = '…' + snippet;
  if (end < cleanBody.length) snippet = snippet + '…';
  return snippet;
}

/**
 * Pure-JS Hybrid Search:
 * Okapi BM25 (title + path + headings + body)
 *  + Role Weighting (DECISIONS/PLAYBOOK/STATE prioritized)
 *  + Biological Freshness multiplier
 *  + 1-Hop Graph-Neighbor Expansion (surfaces linked architectural context)
 */
export function hybridSearch(snapshot, query, options = {}) {
  const t0 = performance.now();
  const limit = Number(options.limit) > 0 ? Number(options.limit) : 12;
  const domainFilter = options.domain && options.domain !== 'all' ? options.domain : null;
  const rawQuery = String(query || '').trim();
  if (!rawQuery) {
    return { query: '', terms: [], elapsedMs: 0, hits: [] };
  }

  const normQuery = normalizeText(rawQuery);
  const terms = [...new Set(tokenize(rawQuery))];
  if (terms.length === 0) {
    terms.push(normQuery);
  }

  const docEntries = [];
  const df = new Map();
  let totalLen = 0;

  for (const [id, doc] of snapshot.docs.entries()) {
    const titleTokens = tokenize(doc.title);
    const pathTokens = tokenize(doc.path);
    const headingTokens = tokenize(doc.sections.map((s) => s.heading).join(' '));
    const bodyTokens = tokenize(doc.body);

    // Weighted term frequency bag
    const tf = new Map();
    const addTokens = (arr, weight) => {
      for (const tok of arr) {
        tf.set(tok, (tf.get(tok) || 0) + weight);
      }
    };
    addTokens(titleTokens, 3.4);
    addTokens(pathTokens, 2.2);
    addTokens(headingTokens, 2.1);
    addTokens(bodyTokens, 1.0);

    const len = bodyTokens.length + titleTokens.length * 3 + 1;
    totalLen += len;

    const seenInDoc = new Set(tf.keys());
    for (const tok of seenInDoc) {
      df.set(tok, (df.get(tok) || 0) + 1);
    }

    docEntries.push({
      id,
      doc,
      tf,
      len,
      normTitle: normalizeText(doc.title),
      normPath: normalizeText(doc.path),
      normBody: normalizeText(doc.body),
    });
  }

  const N = Math.max(1, docEntries.length);
  const avgdl = Math.max(1, totalLen / N);
  const k1 = 1.5;
  const b = 0.75;

  const baseScores = new Map();
  const matchedTermsMap = new Map();

  for (const entry of docEntries) {
    let bm25 = 0;
    const matched = [];

    for (const term of terms) {
      // Exact token match + prefix partial match support (e.g., "graph" matches "graphql")
      let freq = entry.tf.get(term) || 0;
      if (freq === 0 && term.length >= 3) {
        for (const [tok, count] of entry.tf.entries()) {
          if (tok.startsWith(term) || tok.includes(term)) {
            freq += count * 0.65;
          }
        }
      }
      if (freq <= 0) continue;

      matched.push(term);
      const docFreq = df.get(term) || 1;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      bm25 += idf * ((freq * (k1 + 1)) / (freq + k1 * (1 - b + (b * entry.len) / avgdl)));
    }

    // Exact phrase bonus
    if (normQuery.length >= 3) {
      if (entry.normTitle.includes(normQuery)) bm25 += 4.5;
      else if (entry.normPath.includes(normQuery)) bm25 += 3.0;
      else if (entry.normBody.includes(normQuery)) bm25 += 1.8;
    }

    if (bm25 > 0) {
      const node = entry.doc.node;
      const roleMult = ROLE_WEIGHT[node.role] || 1.0;
      const recencyMult = 0.88 + 0.22 * node.freshness;
      baseScores.set(entry.id, bm25 * roleMult * recencyMult);
      matchedTermsMap.set(entry.id, matched);
    }
  }

  // 1-Hop Graph-Neighbor Expansion
  const graphBoosts = new Map();
  for (const edge of snapshot.edges) {
    const weight =
      edge.kind === 'typed'
        ? 0.28
        : edge.kind === 'wikilink'
        ? 0.22
        : edge.kind === 'synergy'
        ? 0.2
        : edge.kind === 'provenance'
        ? 0.16
        : 0.08;

    const sA = baseScores.get(edge.source) || 0;
    const sB = baseScores.get(edge.target) || 0;

    if (sA > 1.2) {
      graphBoosts.set(edge.target, (graphBoosts.get(edge.target) || 0) + sA * weight);
    }
    if (sB > 1.2) {
      graphBoosts.set(edge.source, (graphBoosts.get(edge.source) || 0) + sB * weight);
    }
  }

  const hits = [];
  for (const entry of docEntries) {
    const node = entry.doc.node;
    if (domainFilter && node.cluster !== domainFilter && node.layer !== 'core') {
      continue;
    }
    const bm25 = baseScores.get(entry.id) || 0;
    const gBoost = Math.min(bm25 > 0 ? bm25 * 0.45 : 2.2, graphBoosts.get(entry.id) || 0);
    const total = bm25 + gBoost;
    if (total < 0.45) continue;

    // Find best matching section inside this document
    let bestSection = entry.doc.sections[0]?.heading || entry.doc.title;
    let bestSecScore = -1;
    for (const sec of entry.doc.sections) {
      const normSec = normalizeText(sec.heading + ' ' + sec.text);
      let s = 0;
      for (const t of terms) {
        if (normSec.includes(t)) s += 1;
      }
      if (s > bestSecScore) {
        bestSecScore = s;
        bestSection = sec.heading;
      }
    }

    hits.push({
      id: node.id,
      path: node.path,
      title: node.title,
      cluster: node.cluster,
      layer: node.layer,
      role: node.role,
      updated: node.updated,
      freshnessPct: node.freshnessPct,
      score: Number(total.toFixed(2)),
      bm25: Number(bm25.toFixed(2)),
      graphBoost: Number(gBoost.toFixed(2)),
      matchedTerms: matchedTermsMap.get(entry.id) || [],
      viaGraph: bm25 === 0 && gBoost > 0,
      bestSection,
      snippet: makeSnippet(entry.doc.body, terms),
    });
  }

  hits.sort((a, b) => b.score - a.score);
  const elapsedMs = Number((performance.now() - t0).toFixed(2));
  return {
    query: rawQuery,
    terms,
    elapsedMs,
    hits: hits.slice(0, limit),
  };
}
