import type { GraphEdge, GraphNode, IndexedDocument } from '../../server/types';

export interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface CategoryClusterBox {
  key: string;
  label: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  count: number;
}

const LIGHT_PALETTE = [
  '#3b5998', // indigo
  '#2f6b55', // forest teal
  '#8f4b23', // terracotta
  '#7650a5', // plum
  '#9d2b48', // crimson
  '#1f6f8b', // cerulean
  '#6a6b24', // olive
  '#9c6514', // ochre
];

const DARK_PALETTE = [
  '#7ea6e0',
  '#7cc4a5',
  '#e58a6c',
  '#ba94e8',
  '#e27894',
  '#6cc4df',
  '#b5b867',
  '#e2b45e',
];

const CLUSTER_GAP = 72;

function computeEnclosingEllipse(nodes: SimNode[]): {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.y > maxY) maxY = n.y;
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2 - 12;
  const rx0 = Math.max(42, (maxX - minX) / 2) + 54;
  const ry0 = Math.max(44, (maxY - minY) / 2) + 56;

  let maxNorm = 1;
  for (const n of nodes) {
    const yClearance = n.y < cy ? 56 : 36;
    const norm = Math.hypot((Math.abs(n.x - cx) + 44) / rx0, (Math.abs(n.y - cy) + yClearance) / ry0);
    if (norm > maxNorm) maxNorm = norm;
  }

  let rx = rx0 * maxNorm;
  let ry = ry0 * maxNorm;
  rx = Math.max(rx, ry * 0.68, 94);
  ry = Math.max(ry, rx * 0.56, 84);

  return { cx, cy, rx, ry };
}

export function getCategoryColor(index: number, theme: 'light' | 'dark'): string {
  const palette = theme === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
  return palette[((index % palette.length) + palette.length) % palette.length];
}

export function assignCategoryGroups(
  nodes: GraphNode[],
  docsMap: Map<string, IndexedDocument>,
  categoryScope: string,
): Map<string, string> {
  const visibleDocIds = new Set<string>();
  const topVisibleCounts = new Map<string, number>();
  const subVisibleCounts = new Map<string, number>();

  for (const n of nodes) {
    if (n.type !== 'document') continue;
    visibleDocIds.add(n.id);
    const d = docsMap.get(n.id);
    if (!d) continue;
    const top = d.categoryPath[0] || 'General';
    topVisibleCounts.set(top, (topVisibleCounts.get(top) ?? 0) + 1);
    if (d.categoryPath.length >= 2) {
      const pair = `${top}\0${d.categoryPath[1]}`;
      subVisibleCounts.set(pair, (subVisibleCounts.get(pair) ?? 0) + 1);
    }
  }

  const getDocGroup = (d: IndexedDocument): string => {
    const top = d.categoryPath[0] || 'General';
    if (d.categoryPath.length >= 2) {
      const sub = d.categoryPath[1];
      const pair = `${top}\0${sub}`;
      const topCount = topVisibleCounts.get(top) ?? 0;
      const subCount = subVisibleCounts.get(pair) ?? 0;
      if ((topCount >= 8 || categoryScope !== 'all') && subCount >= 4) {
        return sub;
      }
    }
    return top;
  };

  const result = new Map<string, string>();
  for (const n of nodes) {
    if (n.type === 'document') {
      const doc = docsMap.get(n.id);
      result.set(n.id, doc ? getDocGroup(doc) : 'General');
    }
  }

  const visibleScores = new Map<string, Map<string, number>>();
  const allScores = new Map<string, Map<string, number>>();

  const addVote = (
    target: Map<string, Map<string, number>>,
    conceptId: string,
    group: string,
    weight: number,
  ) => {
    let map = target.get(conceptId);
    if (!map) {
      map = new Map();
      target.set(conceptId, map);
    }
    map.set(group, (map.get(group) ?? 0) + weight);
  };

  for (const d of docsMap.values()) {
    const group = getDocGroup(d);
    const isVisible = visibleDocIds.has(d.id);
    for (const cid of d.concepts) {
      addVote(allScores, cid, group, 2);
      if (isVisible) addVote(visibleScores, cid, group, 2);
    }
    for (const cid of d.mentionedConcepts) {
      addVote(allScores, cid, group, 1);
      if (isVisible) addVote(visibleScores, cid, group, 1);
    }
  }

  const pickTopGroup = (scores: Map<string, number> | undefined): string | null => {
    if (!scores || scores.size === 0) return null;
    const sorted = Array.from(scores.entries()).sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0]);
    });
    return sorted[0][0];
  };

  for (const n of nodes) {
    if (n.type === 'concept') {
      const group =
        pickTopGroup(visibleScores.get(n.id)) ??
        pickTopGroup(allScores.get(n.id)) ??
        'Ontology';
      result.set(n.id, group);
    }
  }

  return result;
}

function buildDegreeMap(nodes: GraphNode[], edges: GraphEdge[]): Map<string, number> {
  const deg = new Map<string, number>();
  for (const n of nodes) deg.set(n.id, 0);
  for (const e of edges) {
    if (e.redundant) continue;
    if (deg.has(e.source)) deg.set(e.source, (deg.get(e.source) ?? 0) + 1);
    if (deg.has(e.target)) deg.set(e.target, (deg.get(e.target) ?? 0) + 1);
  }
  return deg;
}

export function computeUngroupedLayout(
  nodes: GraphNode[],
  edges: GraphEdge[],
): SimNode[] {
  const cx = 520;
  const cy = 350;
  const degMap = buildDegreeMap(nodes, edges);
  const initial: SimNode[] = nodes.map((n, i) => {
    const angle = (i / Math.max(1, nodes.length)) * Math.PI * 2;
    const baseRing = Math.max(160, nodes.length * 4.5);
    const ring = n.type === 'document' ? baseRing * 0.72 : baseRing;
    return {
      ...n,
      x: cx + Math.cos(angle) * ring,
      y: cy + Math.sin(angle) * ring,
      vx: 0,
      vy: 0,
    };
  });

  const map = new Map(initial.map((n) => [n.id, n]));
  const minSeparation = 136 + Math.min(48, Math.floor(nodes.length * 0.4));

  for (let step = 0; step < 180; step++) {
    for (let i = 0; i < initial.length; i++) {
      for (let j = i + 1; j < initial.length; j++) {
        const a = initial[i];
        const b = initial[j];
        const dx = b.x - a.x || 0.1;
        const dy = b.y - a.y || 0.1;
        const distSq = dx * dx + dy * dy + 250;
        const dist = Math.sqrt(distSq);

        let force = 21000 / distSq;
        if (dist < minSeparation) {
          force += (minSeparation - dist) * 0.18;
        }

        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx -= fx;
        a.vy -= fy;
        b.vx += fx;
        b.vy += fy;
      }
    }

    for (const e of edges) {
      if (e.redundant) continue;
      const a = map.get(e.source);
      const b = map.get(e.target);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const maxDeg = Math.max(degMap.get(a.id) ?? 1, degMap.get(b.id) ?? 1);
      const targetDist = 210 + Math.min(110, maxDeg * 8);
      const force = (dist - targetDist) * 0.028;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }

    for (const n of initial) {
      n.vx = (n.vx + (cx - n.x) * 0.004) * 0.76;
      n.vy = (n.vy + (cy - n.y) * 0.004) * 0.76;
      n.x += n.vx;
      n.y += n.vy;
    }
  }

  return initial;
}

export function computeClusteredLayout(
  nodes: GraphNode[],
  edges: GraphEdge[],
  docsMap: Map<string, IndexedDocument>,
  categoryScope: string,
): {
  simNodes: SimNode[];
  nodeClusterMap: Map<string, string>;
  clusterColorMap: Map<string, number>;
} {
  const nodeClusterMap = assignCategoryGroups(nodes, docsMap, categoryScope);
  const groups = new Map<string, GraphNode[]>();
  for (const n of nodes) {
    const key = nodeClusterMap.get(n.id) ?? 'General';
    let list = groups.get(key);
    if (!list) {
      list = [];
      groups.set(key, list);
    }
    list.push(n);
  }

  const orderedGroups = Array.from(groups.entries()).sort((a, b) => {
    if (b[1].length !== a[1].length) return b[1].length - a[1].length;
    return a[0].localeCompare(b[0]);
  });

  const clusterColorMap = new Map<string, number>();

  interface LocalCluster {
    key: string;
    nodes: SimNode[];
    rx: number;
    ry: number;
    width: number;
    height: number;
  }

  const localClusters: LocalCluster[] = orderedGroups.map(([key, clusterNodes], idx) => {
    clusterColorMap.set(key, idx);
    const idSet = new Set(clusterNodes.map((n) => n.id));
    const intraEdges = edges.filter(
      (e) => !e.redundant && idSet.has(e.source) && idSet.has(e.target),
    );
    const degMap = buildDegreeMap(clusterNodes, intraEdges);

    const sim: SimNode[] = clusterNodes.map((n, i) => {
      if (clusterNodes.length === 1) {
        return { ...n, x: 0, y: 0, vx: 0, vy: 0 };
      }
      const angle = (i / clusterNodes.length) * Math.PI * 2;
      const ring = Math.max(55, clusterNodes.length * 16);
      return {
        ...n,
        x: Math.cos(angle) * ring,
        y: Math.sin(angle) * ring,
        vx: 0,
        vy: 0,
      };
    });

    if (sim.length > 1) {
      const map = new Map(sim.map((n) => [n.id, n]));
      const minSep = 96 + Math.min(36, clusterNodes.length * 1.5);

      for (let step = 0; step < 140; step++) {
        for (let i = 0; i < sim.length; i++) {
          for (let j = i + 1; j < sim.length; j++) {
            const a = sim[i];
            const b = sim[j];
            const dx = b.x - a.x || 0.1;
            const dy = b.y - a.y || 0.1;
            const distSq = dx * dx + dy * dy + 160;
            const dist = Math.sqrt(distSq);

            let force = 11500 / distSq;
            if (dist < minSep) {
              force += (minSep - dist) * 0.2;
            }

            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            a.vx -= fx;
            a.vy -= fy;
            b.vx += fx;
            b.vy += fy;
          }
        }

        for (const e of intraEdges) {
          const a = map.get(e.source);
          const b = map.get(e.target);
          if (!a || !b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const maxDeg = Math.max(degMap.get(a.id) ?? 1, degMap.get(b.id) ?? 1);
          const targetDist = 130 + Math.min(80, maxDeg * 9);
          const force = (dist - targetDist) * 0.036;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx += fx;
          a.vy += fy;
          b.vx -= fx;
          b.vy -= fy;
        }

        for (const n of sim) {
          n.vx = (n.vx - n.x * 0.008) * 0.75;
          n.vy = (n.vy - n.y * 0.008) * 0.75;
          n.x += n.vx;
          n.y += n.vy;
        }
      }
    }

    const ell = computeEnclosingEllipse(sim);
    for (const n of sim) {
      n.x = n.x - ell.cx + ell.rx;
      n.y = n.y - ell.cy + ell.ry;
    }

    return { key, nodes: sim, rx: ell.rx, ry: ell.ry, width: ell.rx * 2, height: ell.ry * 2 };
  });

  // Stage 2: Organic constellation macro-body simulation + elliptical non-overlap separation
  const crossWeights = new Map<string, number>();
  for (const e of edges) {
    if (e.redundant) continue;
    const ga = nodeClusterMap.get(e.source);
    const gb = nodeClusterMap.get(e.target);
    if (!ga || !gb || ga === gb) continue;
    const key = ga < gb ? `${ga}\0${gb}` : `${gb}\0${ga}`;
    crossWeights.set(key, (crossWeights.get(key) ?? 0) + 1);
  }

  interface MacroBody {
    cluster: LocalCluster;
    cx: number;
    cy: number;
    vx: number;
    vy: number;
  }

  const GOLDEN_ANGLE = 2.399963229728653;
  const bodies: MacroBody[] = localClusters.map((cluster, i) => {
    if (i === 0) {
      return { cluster, cx: 0, cy: 0, vx: 0, vy: 0 };
    }
    const baseR =
      (Math.max(localClusters[0].width, localClusters[0].height) +
        Math.max(cluster.width, cluster.height)) *
        0.48 +
      i * 110;
    const angle = i * GOLDEN_ANGLE;
    return {
      cluster,
      cx: Math.cos(angle) * baseR,
      cy: Math.sin(angle) * baseR,
      vx: 0,
      vy: 0,
    };
  });

  const resolveEllipseCollision = (a: MacroBody, b: MacroBody, gap: number, stiffness: number) => {
    const sumRx = a.cluster.rx + b.cluster.rx + gap;
    const sumRy = a.cluster.ry + b.cluster.ry + gap;
    let dx = b.cx - a.cx;
    let dy = b.cy - a.cy;
    if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) {
      dx = 1;
      dy = 0.5;
    }
    const norm = Math.hypot(dx / sumRx, dy / sumRy);
    if (norm >= 1) return;

    const scale = 1 / Math.max(norm, 1e-3) - 1;
    const pushX = dx * scale * 0.5 * stiffness;
    const pushY = dy * scale * 0.5 * stiffness;
    a.cx -= pushX;
    a.cy -= pushY;
    b.cx += pushX;
    b.cy += pushY;
  };

  for (let step = 0; step < 120; step++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        const dx = b.cx - a.cx;
        const dy = b.cy - a.cy;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;

        const key =
          a.cluster.key < b.cluster.key
            ? `${a.cluster.key}\0${b.cluster.key}`
            : `${b.cluster.key}\0${a.cluster.key}`;
        const cw = crossWeights.get(key) ?? 0;

        if (cw > 0) {
          const idealDist =
            (Math.max(a.cluster.width, a.cluster.height) +
              Math.max(b.cluster.width, b.cluster.height)) *
              0.52 +
            CLUSTER_GAP;
          const pull = (dist - idealDist) * 0.024 * Math.log1p(cw);
          a.vx += ux * pull;
          a.vy += uy * pull;
          b.vx -= ux * pull;
          b.vy -= uy * pull;
        }
      }
    }

    for (const body of bodies) {
      body.vx = (body.vx - body.cx * 0.012) * 0.72;
      body.vy = (body.vy - body.cy * 0.012) * 0.72;
      body.cx += body.vx;
      body.cy += body.vy;
    }

    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        resolveEllipseCollision(bodies[i], bodies[j], CLUSTER_GAP, 0.85);
      }
    }
  }

  // Final pure elliptical separation pass to guarantee zero overlapping dashed ellipses
  for (let pass = 0; pass < 40; pass++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        resolveEllipseCollision(bodies[i], bodies[j], CLUSTER_GAP, 1.0);
      }
    }
  }

  const simNodes: SimNode[] = [];
  for (const body of bodies) {
    const boxX = body.cx - body.cluster.rx;
    const boxY = body.cy - body.cluster.ry;
    for (const n of body.cluster.nodes) {
      simNodes.push({
        ...n,
        x: n.x + boxX,
        y: n.y + boxY,
      });
    }
  }

  return { simNodes, nodeClusterMap, clusterColorMap };
}

export function computeClusterBoxes(
  simNodes: SimNode[],
  nodeClusterMap: Map<string, string>,
  clusterColorMap: Map<string, number>,
  theme: 'light' | 'dark',
): CategoryClusterBox[] {
  const buckets = new Map<string, SimNode[]>();
  for (const n of simNodes) {
    const key = nodeClusterMap.get(n.id);
    if (!key) continue;
    let list = buckets.get(key);
    if (!list) {
      list = [];
      buckets.set(key, list);
    }
    list.push(n);
  }

  const boxes: CategoryClusterBox[] = [];
  for (const [key, list] of buckets.entries()) {
    const { cx, cy, rx, ry } = computeEnclosingEllipse(list);
    const colorIdx = clusterColorMap.get(key) ?? 0;

    boxes.push({
      key,
      label: key,
      cx,
      cy,
      rx,
      ry,
      x: cx - rx,
      y: cy - ry,
      width: rx * 2,
      height: ry * 2,
      color: getCategoryColor(colorIdx, theme),
      count: list.length,
    });
  }

  return boxes;
}

export function computeFitTransform(
  simNodes: SimNode[],
  clusterBoxes: CategoryClusterBox[],
  viewWidth: number,
  viewHeight: number,
): { zoom: number; pan: { x: number; y: number } } {
  const w = viewWidth > 100 ? viewWidth : 1040;
  const h = viewHeight > 100 ? viewHeight : 700;

  if (simNodes.length === 0) {
    return { zoom: 0.92, pan: { x: 0, y: 0 } };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  if (clusterBoxes.length > 0) {
    for (const b of clusterBoxes) {
      if (b.x < minX) minX = b.x;
      if (b.x + b.width > maxX) maxX = b.x + b.width;
      if (b.y < minY) minY = b.y;
      if (b.y + b.height > maxY) maxY = b.y + b.height;
    }
  } else {
    for (const n of simNodes) {
      if (n.x - 60 < minX) minX = n.x - 60;
      if (n.x + 60 > maxX) maxX = n.x + 60;
      if (n.y - 50 < minY) minY = n.y - 50;
      if (n.y + 50 > maxY) maxY = n.y + 50;
    }
  }

  const contentW = Math.max(120, maxX - minX);
  const contentH = Math.max(120, maxY - minY);
  const margin = 48;
  const availW = Math.max(120, w - margin * 2);
  const availH = Math.max(120, h - margin * 2);
  const zoom = Math.min(1.15, Math.max(0.25, Math.min(availW / contentW, availH / contentH)));

  const contentCx = (minX + maxX) / 2;
  const contentCy = (minY + maxY) / 2;
  const pan = {
    x: w / 2 - contentCx * zoom,
    y: h / 2 - contentCy * zoom,
  };

  return { zoom, pan };
}
