import type { GraphEdge, GraphEdgeType } from '../../server/types';

export type EdgeFamily =
  | 'hierarchy'
  | 'causal'
  | 'contrast'
  | 'association'
  | 'explains'
  | 'mentions'
  | 'doc_link';

export interface VisualEdge extends GraphEdge {
  family: EdgeFamily;
  bidirectional: boolean;
}

export interface EdgeStyleSpec {
  color: string;
  strokeWidth: number;
  dash?: string;
  arrow: 'none' | 'single' | 'double';
}

export const EDGE_FAMILIES: EdgeFamily[] = [
  'hierarchy',
  'causal',
  'contrast',
  'association',
  'explains',
  'mentions',
  'doc_link',
];

export function getEdgeFamily(type: GraphEdgeType): EdgeFamily {
  switch (type) {
    case 'is_a':
    case 'part_of':
    case 'generalizes':
    case 'example_of':
      return 'hierarchy';
    case 'depends_on':
    case 'enables':
    case 'solves':
    case 'used_in':
    case 'influences':
      return 'causal';
    case 'contrasts_with':
      return 'contrast';
    case 'relates_to':
      return 'association';
    case 'explains':
      return 'explains';
    case 'mentions':
      return 'mentions';
    case 'links_to':
      return 'doc_link';
  }
}

export function getEdgePalette(theme: 'light' | 'dark'): Record<EdgeFamily, EdgeStyleSpec> {
  const isLight = theme === 'light';
  return {
    hierarchy: {
      color: isLight ? '#3b5998' : '#7ea6e0',
      strokeWidth: 2.3,
      arrow: 'single',
    },
    causal: {
      color: isLight ? '#8f4b23' : '#e58a6c',
      strokeWidth: 1.8,
      dash: '7 4',
      arrow: 'single',
    },
    contrast: {
      color: isLight ? '#9d2b48' : '#e27894',
      strokeWidth: 1.7,
      dash: '5 4',
      arrow: 'double',
    },
    association: {
      color: isLight ? '#78716c' : '#9c968e',
      strokeWidth: 1.4,
      dash: '2 4',
      arrow: 'none',
    },
    explains: {
      color: isLight ? '#2f6b55' : '#7cc4a5',
      strokeWidth: 2.1,
      arrow: 'single',
    },
    mentions: {
      color: isLight ? '#2f6b55' : '#7cc4a5',
      strokeWidth: 1.3,
      dash: '2 4',
      arrow: 'none',
    },
    doc_link: {
      color: isLight ? '#8a5a12' : '#e2b45e',
      strokeWidth: 1.7,
      arrow: 'single',
    },
  };
}

/** Merge symmetric pairs (e.g. mutual contrasts_with, relates_to, links_to) into clean bidirectional edges. */
export function mergeVisualEdges(edges: GraphEdge[]): VisualEdge[] {
  const out: VisualEdge[] = [];
  const seenUndirected = new Map<string, VisualEdge>();

  for (const edge of edges) {
    const family = getEdgeFamily(edge.type);
    const isSymmetricType =
      edge.type === 'contrasts_with' ||
      edge.type === 'relates_to' ||
      edge.type === 'links_to';

    if (isSymmetricType) {
      const pairKey = [edge.source, edge.target].sort().join('||') + `|${edge.type}`;
      const existing = seenUndirected.get(pairKey);
      if (existing) {
        existing.bidirectional = true;
        existing.redundant = Boolean(existing.redundant && edge.redundant);
        if (edge.weight !== undefined) {
          existing.weight = Math.max(existing.weight ?? 0, edge.weight);
        }
        continue;
      }
      const ve: VisualEdge = {
        ...edge,
        family,
        bidirectional: edge.type === 'contrasts_with',
      };
      seenUndirected.set(pairKey, ve);
      out.push(ve);
    } else {
      out.push({ ...edge, family, bidirectional: false });
    }
  }

  return out;
}
