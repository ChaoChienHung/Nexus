import type { GraphEdge, GraphNode, NexusIndex, OntologyConcept } from './types';

export interface LocalSubgraphOptions {
  includeMentions?: boolean;
}

export interface LocalSubgraphResult {
  centerId: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  coreConceptIds: string[];
  mentionedConceptIds: string[];
  linkedDocIds: string[];
  backlinkDocIds: string[];
  totalMentionedCount: number;
}

export interface SerializeLocalGraphOptions {
  lang?: 'zh-Hant' | 'en';
  includeMentions?: boolean;
  maxCoreConcepts?: number;
  maxMentionedConcepts?: number;
  maxNeighborDocs?: number;
  maxRelations?: number;
}

export interface SerializedLocalGraph {
  text: string;
  nodeCount: number;
  edgeCount: number;
  summaryLines: string[];
}

function dedupeOrdered(ids: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function extractLocalSubgraph(
  nodes: GraphNode[],
  edges: GraphEdge[],
  docId: string,
  options: LocalSubgraphOptions = {},
): LocalSubgraphResult {
  const includeMentions = options.includeMentions ?? false;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  if (!docId || !nodeMap.has(docId)) {
    return {
      centerId: docId,
      nodes: [],
      edges: [],
      coreConceptIds: [],
      mentionedConceptIds: [],
      linkedDocIds: [],
      backlinkDocIds: [],
      totalMentionedCount: 0,
    };
  }

  const rawCoreIds: string[] = [];
  const rawMentionedIds: string[] = [];
  const rawLinkedDocIds: string[] = [];
  const rawBacklinkDocIds: string[] = [];

  for (const e of edges) {
    if (e.source === docId && e.type === 'explains' && nodeMap.has(e.target)) {
      rawCoreIds.push(e.target);
    } else if (e.source === docId && e.type === 'mentions' && nodeMap.has(e.target)) {
      rawMentionedIds.push(e.target);
    } else if (
      e.source === docId &&
      e.type === 'links_to' &&
      e.target !== docId &&
      nodeMap.has(e.target)
    ) {
      rawLinkedDocIds.push(e.target);
    } else if (
      e.target === docId &&
      e.type === 'links_to' &&
      e.source !== docId &&
      nodeMap.has(e.source)
    ) {
      rawBacklinkDocIds.push(e.source);
    }
  }

  const coreConceptIds = dedupeOrdered(rawCoreIds);
  const coreSet = new Set(coreConceptIds);
  const allMentionedIds = dedupeOrdered(rawMentionedIds).filter((id) => !coreSet.has(id));
  const mentionedConceptIds = includeMentions ? allMentionedIds : [];
  const linkedDocIds = dedupeOrdered(rawLinkedDocIds);
  const backlinkDocIds = dedupeOrdered(rawBacklinkDocIds);

  const includedNodeIds = new Set<string>([
    docId,
    ...coreConceptIds,
    ...mentionedConceptIds,
    ...linkedDocIds,
    ...backlinkDocIds,
  ]);

  const subNodes = nodes.filter((n) => includedNodeIds.has(n.id));
  const subEdges: GraphEdge[] = [];

  for (const e of edges) {
    if (!includedNodeIds.has(e.source) || !includedNodeIds.has(e.target)) continue;

    if (e.source === docId && e.type === 'explains') {
      subEdges.push(e);
      continue;
    }

    if (e.source === docId && e.type === 'mentions') {
      if (includeMentions && !coreSet.has(e.target)) {
        subEdges.push(e);
      }
      continue;
    }

    if (e.type === 'links_to') {
      subEdges.push(e);
      continue;
    }

    const srcNode = nodeMap.get(e.source);
    const tgtNode = nodeMap.get(e.target);
    if (srcNode?.type === 'concept' && tgtNode?.type === 'concept') {
      subEdges.push(e);
    }
  }

  return {
    centerId: docId,
    nodes: subNodes,
    edges: subEdges,
    coreConceptIds,
    mentionedConceptIds,
    linkedDocIds,
    backlinkDocIds,
    totalMentionedCount: allMentionedIds.length,
  };
}

function truncateText(text: string | undefined, max: number): string {
  const normalized = (text ?? '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  if (normalized.length <= max) return normalized;
  return `${normalized.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function localizeConceptLabel(c: OntologyConcept, lang: 'zh-Hant' | 'en'): string {
  return lang === 'zh-Hant'
    ? c.labels['zh-Hant'] || c.labels.en
    : c.labels.en || c.labels['zh-Hant'];
}

function localizeConceptContext(c: OntologyConcept, lang: 'zh-Hant' | 'en'): string {
  return lang === 'zh-Hant'
    ? c.contexts['zh-Hant'] || c.contexts.en
    : c.contexts.en || c.contexts['zh-Hant'];
}

export function serializeLocalGraphForPrompt(
  index: NexusIndex,
  docId: string,
  options: SerializeLocalGraphOptions = {},
): SerializedLocalGraph {
  const lang = options.lang ?? 'zh-Hant';
  const includeMentions = options.includeMentions ?? true;
  const maxCoreConcepts = options.maxCoreConcepts ?? 12;
  const maxMentionedConcepts = options.maxMentionedConcepts ?? 8;
  const maxNeighborDocs = options.maxNeighborDocs ?? 10;
  const maxRelations = options.maxRelations ?? 28;

  const sub = extractLocalSubgraph(index.graph.nodes, index.graph.edges, docId, {
    includeMentions,
  });

  if (sub.nodes.length <= 1) {
    return {
      text: '',
      nodeCount: sub.nodes.length,
      edgeCount: 0,
      summaryLines: [],
    };
  }

  const docMap = new Map(index.documents.map((d) => [d.id, d]));
  const conceptMap = new Map(index.concepts.map((c) => [c.concept_id, c]));
  const activeDoc = docMap.get(docId);

  const noteLines: string[] = [];
  if (activeDoc) {
    const summary = truncateText(activeDoc.summary, 180);
    noteLines.push(
      `- [Active] ${activeDoc.title} (\`${activeDoc.id}\`)${summary ? `: ${summary}` : ''}`,
    );
  }

  const linkedSet = new Set(sub.linkedDocIds);
  const backlinkSet = new Set(sub.backlinkDocIds);
  const neighborDocIds = dedupeOrdered([...sub.linkedDocIds, ...sub.backlinkDocIds]).slice(
    0,
    maxNeighborDocs,
  );
  const keptNeighborDocSet = new Set(neighborDocIds);

  for (const nid of neighborDocIds) {
    const neighbor = docMap.get(nid);
    if (!neighbor) continue;
    const isOut = linkedSet.has(nid);
    const isIn = backlinkSet.has(nid);
    const tag =
      isOut && isIn ? '[Linked & Backlink]' : isOut ? '[Links To]' : '[Backlink]';
    const summary = truncateText(neighbor.summary, 180);
    noteLines.push(
      `- ${tag} ${neighbor.title} (\`${neighbor.id}\`)${summary ? `: ${summary}` : ''}`,
    );
  }

  const keptCoreIds = sub.coreConceptIds.slice(0, maxCoreConcepts);
  const keptCoreSet = new Set(keptCoreIds);
  const keptMentionedIds = sub.mentionedConceptIds.slice(0, maxMentionedConcepts);
  const keptConceptSet = new Set([...keptCoreIds, ...keptMentionedIds]);

  const conceptLines: string[] = [];
  for (const cid of keptCoreIds) {
    const c = conceptMap.get(cid);
    if (!c) continue;
    const label = localizeConceptLabel(c, lang);
    const ctx = truncateText(localizeConceptContext(c, lang), 160);
    const kind = c.kind ?? 'concept';
    conceptLines.push(`- [Core] ${label} (\`${cid}\`, ${kind})${ctx ? `: ${ctx}` : ''}`);
  }
  for (const cid of keptMentionedIds) {
    const c = conceptMap.get(cid);
    if (!c) continue;
    const label = localizeConceptLabel(c, lang);
    const ctx = truncateText(localizeConceptContext(c, lang), 140);
    const kind = c.kind ?? 'concept';
    conceptLines.push(`- [Mentioned] ${label} (\`${cid}\`, ${kind})${ctx ? `: ${ctx}` : ''}`);
  }

  const resolveLabel = (id: string): string => {
    const c = conceptMap.get(id);
    if (c) return localizeConceptLabel(c, lang);
    const d = docMap.get(id);
    if (d) return d.title;
    return id;
  };

  // Prioritize concept-to-concept ontology edges between kept core concepts,
  // then other concept-to-concept edges among kept concepts, then doc links involving docId.
  const coreOntologyEdges: GraphEdge[] = [];
  const otherOntologyEdges: GraphEdge[] = [];
  const docLinkEdges: GraphEdge[] = [];

  for (const e of sub.edges) {
    const srcIsConcept = conceptMap.has(e.source);
    const tgtIsConcept = conceptMap.has(e.target);

    if (srcIsConcept && tgtIsConcept) {
      if (!keptConceptSet.has(e.source) || !keptConceptSet.has(e.target)) continue;
      if (keptCoreSet.has(e.source) && keptCoreSet.has(e.target)) {
        coreOntologyEdges.push(e);
      } else {
        otherOntologyEdges.push(e);
      }
    } else if (
      e.type === 'links_to' &&
      (e.source === docId || e.target === docId) &&
      (e.source === docId || keptNeighborDocSet.has(e.source)) &&
      (e.target === docId || keptNeighborDocSet.has(e.target))
    ) {
      docLinkEdges.push(e);
    }
  }

  const prioritizedRelations = [
    ...coreOntologyEdges,
    ...otherOntologyEdges,
    ...docLinkEdges,
  ].slice(0, maxRelations);

  const relationLines = prioritizedRelations.map(
    (e) => `- ${resolveLabel(e.source)} --[${e.type}]--> ${resolveLabel(e.target)}`,
  );

  const sections: string[] = ['### Local Knowledge Graph'];
  if (noteLines.length > 0) {
    sections.push(`#### Center & Connected Notes\n${noteLines.join('\n')}`);
  }
  if (conceptLines.length > 0) {
    sections.push(`#### Local Concepts\n${conceptLines.join('\n')}`);
  }
  if (relationLines.length > 0) {
    sections.push(`#### Semantic Relations\n${relationLines.join('\n')}`);
  }

  const summaryLines: string[] = [];
  for (const e of [...coreOntologyEdges, ...otherOntologyEdges].slice(0, 4)) {
    summaryLines.push(`${resolveLabel(e.source)} --[${e.type}]--> ${resolveLabel(e.target)}`);
  }
  for (const nid of neighborDocIds) {
    if (summaryLines.length >= 6) break;
    const neighbor = docMap.get(nid);
    if (!neighbor) continue;
    const relTag =
      linkedSet.has(nid) && backlinkSet.has(nid)
        ? lang === 'zh-Hant'
          ? '雙向關聯筆記'
          : 'Linked & Backlink note'
        : linkedSet.has(nid)
          ? lang === 'zh-Hant'
            ? '延伸筆記'
            : 'Linked note'
          : lang === 'zh-Hant'
            ? '反向引用筆記'
            : 'Backlink note';
    summaryLines.push(`${relTag}：${neighbor.title}`);
  }
  if (summaryLines.length === 0) {
    for (const cid of keptCoreIds.slice(0, 4)) {
      const c = conceptMap.get(cid);
      if (!c) continue;
      summaryLines.push(
        `${lang === 'zh-Hant' ? '核心概念' : 'Core concept'}：${localizeConceptLabel(c, lang)}`,
      );
    }
  }

  return {
    text: sections.join('\n\n'),
    nodeCount: sub.nodes.length,
    edgeCount: sub.edges.length,
    summaryLines: summaryLines.slice(0, 6),
  };
}
