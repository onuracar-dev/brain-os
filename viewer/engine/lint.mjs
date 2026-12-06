/**
 * Anti-Rot & Brain Health Diagnostics Engine
 * Detects broken [[wikilinks]], stale active STATE nodes, orphaned raw captures,
 * incomplete domain scaffolds, and unresolved contradicts:: edges.
 */
export function lintBrain(snapshot) {
  const issues = [];
  const nodeIssueMap = {};
  const staleDays = snapshot.config?.staleDays || 14;
  const isTr = snapshot.config?.lang === 'tr';

  const pushIssue = (issue) => {
    issues.push(issue);
    if (issue.nodeId) {
      if (!nodeIssueMap[issue.nodeId]) nodeIssueMap[issue.nodeId] = [];
      nodeIssueMap[issue.nodeId].push(issue);
    }
  };

  // 1. Broken [[wikilinks]]
  const seenBroken = new Set();
  for (const b of snapshot.brokenLinks || []) {
    const key = `${b.source}->${b.target}`;
    if (seenBroken.has(key)) continue;
    seenBroken.add(key);
    const srcNode = snapshot.nodeMap.get(b.source);
    pushIssue({
      id: `broken-${key}`,
      severity: 'error',
      kind: 'broken_link',
      nodeId: b.source,
      path: srcNode?.path || `${b.source}.md`,
      title: srcNode?.title || b.source,
      target: b.target,
      message: isTr
        ? `Kırık bağlantı: [[${b.target}]] bulunamadı`
        : `Broken wikilink: [[${b.target}]] does not exist`,
    });
  }

  // 2. Stale STATE / handoff nodes (biological synaptic decay)
  for (const node of snapshot.nodes) {
    if (node.isStale) {
      pushIssue({
        id: `stale-${node.id}`,
        severity: 'warn',
        kind: 'stale_state',
        nodeId: node.id,
        path: node.path,
        title: node.title,
        ageDays: node.ageDays,
        message: isTr
          ? `Bayat durum: ${Math.round(node.ageDays)} gündür güncellenmedi (eşik: ${staleDays}g)`
          : `Stale state: untouched for ${Math.round(node.ageDays)}d (threshold: ${staleDays}d)`,
      });
    }
  }

  // 3. Orphaned raw captures (not linked to any compiled domain)
  const linkedTargets = new Set();
  for (const e of snapshot.edges) {
    if (e.kind !== 'structure') {
      linkedTargets.add(e.source);
      linkedTargets.add(e.target);
    }
  }
  for (const node of snapshot.nodes) {
    if (node.layer === 'raw' && node.role === 'raw-capture') {
      const hasValidDomain = (node.domains || []).some((d) =>
        snapshot.nodeMap.has(`domains/${d}/STATE`)
      );
      const isReferenced = linkedTargets.has(node.id);
      if (!hasValidDomain && !isReferenced) {
        pushIssue({
          id: `orphan-${node.id}`,
          severity: 'info',
          kind: 'orphan_capture',
          nodeId: node.id,
          path: node.path,
          title: node.title,
          message: isTr
            ? `Sentezlenmemiş ham kayıt: hiçbir aktif alana bağlanmamış`
            : `Orphaned raw capture: not referenced by any compiled domain`,
        });
      }
    }
  }

  // 4. Incomplete domain scaffolds (missing STATE, PLAYBOOK, or DECISIONS)
  for (const dom of snapshot.domains) {
    const required = ['STATE', 'PLAYBOOK', 'DECISIONS'];
    for (const fileBase of required) {
      const expectedId = `domains/${dom.id}/${fileBase}`;
      if (!snapshot.nodeMap.has(expectedId)) {
        pushIssue({
          id: `scaffold-${dom.id}-${fileBase}`,
          severity: 'warn',
          kind: 'missing_scaffold',
          nodeId: `domains/${dom.id}/STATE`,
          path: `domains/${dom.id}/${fileBase}.md`,
          title: dom.label,
          message: isTr
            ? `${dom.label} alanında ${fileBase}.md eksik`
            : `Domain ${dom.label} is missing ${fileBase}.md`,
        });
      }
    }
  }

  // 5. Explicit contradicts:: relations flagged for review
  for (const edge of snapshot.edges) {
    if (edge.relation === 'contradicts') {
      const src = snapshot.nodeMap.get(edge.source);
      const tgt = snapshot.nodeMap.get(edge.target);
      pushIssue({
        id: `contradict-${edge.source}-${edge.target}`,
        severity: 'warn',
        kind: 'contradiction',
        nodeId: edge.source,
        path: src?.path || edge.source,
        title: src?.title || edge.source,
        target: edge.target,
        message: isTr
          ? `Çelişki işareti: ${tgt?.title || edge.target} ile çelişiyor — Reweave gerekli`
          : `Marked contradiction with ${tgt?.title || edge.target} — Reweave recommended`,
      });
    }
  }

  // Compute Health Score (0..100)
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warn').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;

  const penalty =
    Math.min(40, errorCount * 6) +
    Math.min(35, warnCount * 4) +
    Math.min(15, infoCount * 2);

  const score = Math.max(12, Math.min(100, 100 - penalty));
  const grade =
    score >= 92 ? 'A+' : score >= 85 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : 'D';

  const freshnessAvg = snapshot.nodes.length
    ? Math.round(
        (snapshot.nodes.reduce((s, n) => s + n.freshness, 0) / snapshot.nodes.length) * 100
      )
    : 100;

  return {
    score,
    grade,
    freshnessAvg,
    summary: {
      total: issues.length,
      errors: errorCount,
      warnings: warnCount,
      infos: infoCount,
    },
    decisions: snapshot.decisions,
    issues,
    nodeIssueMap,
  };
}
