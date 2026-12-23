import type { GraphEdge, GraphNode } from '../../server/types';

export interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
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

export function computeLayout(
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

export function computeFitTransform(
  simNodes: SimNode[],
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

  for (const n of simNodes) {
    if (n.x - 60 < minX) minX = n.x - 60;
    if (n.x + 60 > maxX) maxX = n.x + 60;
    if (n.y - 50 < minY) minY = n.y - 50;
    if (n.y + 50 > maxY) maxY = n.y + 50;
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
