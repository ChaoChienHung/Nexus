import type { GraphEdge, GraphNode, IndexedDocument } from '../../server/types';

export interface GraphScope {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

function subgraph(nodes: GraphNode[], edges: GraphEdge[], ids: Set<string>): GraphScope {
  return {
    nodes: nodes.filter((n) => ids.has(n.id)),
    edges: edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
  };
}

/** One node (a note or a concept) with everything directly linked to it. */
export function scopeAroundNode(
  nodes: GraphNode[],
  edges: GraphEdge[],
  centerId: string,
): GraphScope {
  const ids = new Set([centerId]);
  for (const e of edges) {
    if (e.source === centerId) ids.add(e.target);
    if (e.target === centerId) ids.add(e.source);
  }
  return subgraph(nodes, edges, ids);
}

/** The notes carrying a tag plus the concepts they explain; passing mentions are left out. */
export function scopeToTag(
  nodes: GraphNode[],
  edges: GraphEdge[],
  documents: Iterable<IndexedDocument>,
  tag: string,
): GraphScope {
  const ids = new Set<string>();
  for (const d of documents) {
    if (!d.tags.includes(tag)) continue;
    ids.add(d.id);
    for (const cid of d.concepts) ids.add(cid);
  }
  return subgraph(nodes, edges, ids);
}
