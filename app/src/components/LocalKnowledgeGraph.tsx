import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Maximize2, Network, RotateCcw } from 'lucide-react';
import { extractLocalSubgraph } from '../../server/localGraph';
import type {
  GraphEdge,
  GraphNode,
  IndexedDocument,
  OntologyConcept,
} from '../../server/types';
import {
  formatConceptKind,
  formatRelationLabel,
  getConceptLabel,
  UI_COPY,
  type UiLang,
} from '../i18n';
import { EDGE_FAMILIES, getEdgePalette, mergeVisualEdges, type VisualEdge } from './graphVisuals';

interface LocalKnowledgeGraphProps {
  doc: IndexedDocument;
  nodes: GraphNode[];
  edges: GraphEdge[];
  theme: 'light' | 'dark';
  lang: UiLang;
  activeConceptId: string | null;
  conceptsMap: Map<string, OntologyConcept>;
  docsMap: Map<string, IndexedDocument>;
  onInspectConcept: (conceptId: string | null) => void;
  onSelectDoc: (docId: string) => void;
  onOpenFullLocalGraph: () => void;
}

interface MiniSimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const VIEW_W = 300;
const VIEW_H = 216;
const CENTER_X = VIEW_W / 2;
const CENTER_Y = VIEW_H / 2;
const PAD_X = 22;
const PAD_Y = 22;

function shortenLabel(label: string, max = 10): string {
  const clean = label.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

export function LocalKnowledgeGraph({
  doc,
  nodes,
  edges,
  theme,
  lang,
  activeConceptId,
  conceptsMap,
  docsMap,
  onInspectConcept,
  onSelectDoc,
  onOpenFullLocalGraph,
}: LocalKnowledgeGraphProps) {
  const t = UI_COPY[lang];
  const [collapsed, setCollapsed] = useState(false);
  const [includeMentions, setIncludeMentions] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const subgraph = useMemo(
    () => extractLocalSubgraph(nodes, edges, doc.id, { includeMentions }),
    [nodes, edges, doc.id, includeMentions],
  );

  const visualEdges = useMemo<VisualEdge[]>(
    () => mergeVisualEdges(subgraph.edges),
    [subgraph.edges],
  );

  const coreConceptSet = useMemo(
    () => new Set(subgraph.coreConceptIds),
    [subgraph.coreConceptIds],
  );

  const mentionedConceptSet = useMemo(
    () => new Set(subgraph.mentionedConceptIds),
    [subgraph.mentionedConceptIds],
  );

  useEffect(() => {
    setHoveredId(null);
    setHoveredEdgeId(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [doc.id, includeMentions]);

  const simNodes = useMemo<MiniSimNode[]>(() => {
    if (subgraph.nodes.length === 0) return [];

    const neighborNodes = subgraph.nodes.filter((n) => n.id !== doc.id);
    const totalNeighbors = Math.max(1, neighborNodes.length);
    let neighborIndex = 0;

    const placed: MiniSimNode[] = subgraph.nodes.map((n) => {
      if (n.id === doc.id) {
        return { ...n, x: CENTER_X, y: CENTER_Y, vx: 0, vy: 0 };
      }
      const angle = (neighborIndex / totalNeighbors) * Math.PI * 2 - Math.PI / 2;
      neighborIndex += 1;
      const ring = n.type === 'document' ? 86 : 74;
      return {
        ...n,
        x: CENTER_X + Math.cos(angle) * ring,
        y: CENTER_Y + Math.sin(angle) * ring,
        vx: 0,
        vy: 0,
      };
    });

    const map = new Map(placed.map((n) => [n.id, n]));
    const minSep = 42;

    for (let step = 0; step < 120; step++) {
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i];
          const b = placed[j];
          const dx = b.x - a.x || 0.1;
          const dy = b.y - a.y || 0.1;
          const distSq = dx * dx + dy * dy + 64;
          const dist = Math.sqrt(distSq);

          let force = 1100 / distSq;
          if (dist < minSep) {
            force += (minSep - dist) * 0.14;
          }

          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          if (a.id !== doc.id) {
            a.vx -= fx;
            a.vy -= fy;
          }
          if (b.id !== doc.id) {
            b.vx += fx;
            b.vy += fy;
          }
        }
      }

      for (const e of visualEdges) {
        const a = map.get(e.source);
        const b = map.get(e.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const isCenterEdge = a.id === doc.id || b.id === doc.id;
        const targetDist = isCenterEdge ? 76 : 58;
        const force = (dist - targetDist) * 0.04;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        if (a.id !== doc.id) {
          a.vx += fx;
          a.vy += fy;
        }
        if (b.id !== doc.id) {
          b.vx -= fx;
          b.vy -= fy;
        }
      }

      for (const n of placed) {
        if (n.id === doc.id) {
          n.x = CENTER_X;
          n.y = CENTER_Y;
          continue;
        }
        n.vx = (n.vx + (CENTER_X - n.x) * 0.006) * 0.74;
        n.vy = (n.vy + (CENTER_Y - n.y) * 0.006) * 0.74;
        n.x = Math.min(VIEW_W - PAD_X, Math.max(PAD_X, n.x + n.vx));
        n.y = Math.min(VIEW_H - PAD_Y, Math.max(PAD_Y, n.y + n.vy));
      }
    }

    return placed;
  }, [subgraph.nodes, visualEdges, doc.id]);

  const nodeMap = useMemo(() => new Map(simNodes.map((n) => [n.id, n])), [simNodes]);
  const edgePalette = useMemo(() => getEdgePalette(theme), [theme]);

  const nodeColors: Record<GraphNode['type'], string> =
    theme === 'light'
      ? { concept: '#8f4b23', document: '#3d6b52' }
      : { concept: '#e58a6c', document: '#7cc4a5' };
  const synthesisColor = theme === 'light' ? '#7650a5' : '#ba94e8';
  const labelColor = theme === 'light' ? '#3b2a1e' : '#d9d6cf';

  const focusNodeId = hoveredId ?? activeConceptId;
  const connectedIds = useMemo(() => {
    if (!focusNodeId) return null;
    const set = new Set<string>([focusNodeId]);
    for (const e of visualEdges) {
      if (e.source === focusNodeId) set.add(e.target);
      if (e.target === focusNodeId) set.add(e.source);
    }
    return set;
  }, [focusNodeId, visualEdges]);

  const hoveredEdge = useMemo(
    () => (hoveredEdgeId ? visualEdges.find((e) => e.id === hoveredEdgeId) ?? null : null),
    [hoveredEdgeId, visualEdges],
  );

  function resolveNodeLabel(node: GraphNode): string {
    if (node.type === 'concept') {
      const c = conceptsMap.get(node.id);
      if (c) return getConceptLabel(c, lang);
    } else {
      const d = docsMap.get(node.id);
      if (d) return d.title;
    }
    return node.label;
  }

  function resolveIdLabel(id: string): string {
    const node = nodeMap.get(id);
    if (node) return resolveNodeLabel(node);
    const c = conceptsMap.get(id);
    if (c) return getConceptLabel(c, lang);
    const d = docsMap.get(id);
    if (d) return d.title;
    return id;
  }

  const hoveredNode = hoveredId ? nodeMap.get(hoveredId) ?? null : null;
  const hasViewportOffset = zoom !== 1 || pan.x !== 0 || pan.y !== 0;

  let statusTitle = '';
  let statusHint = '';
  if (hoveredNode) {
    statusTitle = resolveNodeLabel(hoveredNode);
    if (hoveredNode.id === doc.id) {
      statusHint = t.localGraphCurrentNote;
    } else if (hoveredNode.type === 'concept') {
      const kind = formatConceptKind(conceptsMap.get(hoveredNode.id)?.kind ?? hoveredNode.kind, lang);
      statusHint = `${kind} · ${t.localGraphClickConcept}`;
    } else {
      statusHint = `${t.documentNode} · ${t.localGraphClickDoc}`;
    }
  } else if (hoveredEdge) {
    statusTitle = `${resolveIdLabel(hoveredEdge.source)} → ${resolveIdLabel(hoveredEdge.target)}`;
    statusHint = formatRelationLabel(hoveredEdge.type, lang);
  } else if (activeConceptId && nodeMap.has(activeConceptId)) {
    const activeNode = nodeMap.get(activeConceptId)!;
    statusTitle = resolveNodeLabel(activeNode);
    statusHint = formatConceptKind(
      conceptsMap.get(activeConceptId)?.kind ?? activeNode.kind,
      lang,
    );
  }

  const showAllLabels = subgraph.nodes.length <= 10;

  return (
    <section className={`local-graph-card ${collapsed ? 'collapsed' : ''}`} aria-label={t.localGraphTitle}>
      <div className="local-graph-header">
        <button
          type="button"
          className="local-graph-title-btn"
          title={collapsed ? t.localGraphExpand : t.localGraphCollapse}
          onClick={() => setCollapsed((c) => !c)}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
          <Network size={13} />
          <span>{t.localGraphTitle}</span>
          {subgraph.nodes.length > 1 && (
            <span className="local-graph-count">
              {subgraph.nodes.length} · {visualEdges.length}
            </span>
          )}
        </button>

        <div className="local-graph-actions">
          {subgraph.totalMentionedCount > 0 && (
            <button
              type="button"
              className={`local-graph-pill ${includeMentions ? 'active' : ''}`}
              aria-pressed={includeMentions}
              onClick={() => setIncludeMentions((v) => !v)}
            >
              {t.localGraphMentions(subgraph.totalMentionedCount)}
            </button>
          )}
          <button
            type="button"
            className="icon-btn local-graph-expand-btn"
            title={t.localGraphOpenFull}
            onClick={onOpenFullLocalGraph}
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {subgraph.nodes.length <= 1 && subgraph.totalMentionedCount === 0 ? (
            <div className="local-graph-empty">{t.localGraphEmpty}</div>
          ) : subgraph.nodes.length <= 1 && subgraph.totalMentionedCount > 0 ? (
            <div className="local-graph-empty">
              <button
                type="button"
                className="local-graph-inline-btn"
                onClick={() => setIncludeMentions(true)}
              >
                {t.localGraphMentionsOnlyHint} ({subgraph.totalMentionedCount})
              </button>
            </div>
          ) : (
            <div className="local-graph-canvas-wrap">
              {hasViewportOffset && (
                <button
                  type="button"
                  className="local-graph-reset-btn"
                  title={t.localGraphResetView}
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                >
                  <RotateCcw size={11} />
                </button>
              )}

              <svg
                className="local-graph-svg"
                ref={svgRef}
                viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
                width="100%"
                height={VIEW_H}
                style={{ cursor: panning ? 'grabbing' : 'grab', display: 'block' }}
                onPointerDown={(e) => {
                  if ((e.target as Element).tagName === 'svg') {
                    setPanning({
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: pan.x,
                      origY: pan.y,
                      moved: false,
                    });
                  }
                }}
                onPointerMove={(e) => {
                  if (!panning) return;
                  const dx = e.clientX - panning.startX;
                  const dy = e.clientY - panning.startY;
                  const rect = svgRef.current?.getBoundingClientRect();
                  // The viewBox is fitted whole, so both axes share the tighter scale
                  const scale =
                    rect && rect.width > 0 && rect.height > 0
                      ? Math.max(VIEW_W / rect.width, VIEW_H / rect.height)
                      : 1;
                  if (!panning.moved && Math.hypot(dx, dy) > 4) {
                    setPanning({ ...panning, moved: true });
                  }
                  setPan({
                    x: panning.origX + dx * scale,
                    y: panning.origY + dy * scale,
                  });
                }}
                onPointerUp={() => setPanning(null)}
                onPointerLeave={() => {
                  setPanning(null);
                  setHoveredId(null);
                  setHoveredEdgeId(null);
                }}
                onWheel={(e) => {
                  e.preventDefault();
                  const delta = e.deltaY > 0 ? -0.1 : 0.1;
                  setZoom((z) => Math.min(2.2, Math.max(0.65, Number((z + delta).toFixed(2)))));
                }}
              >
                <defs>
                  {EDGE_FAMILIES.map((fam) => {
                    const color = edgePalette[fam].color;
                    return (
                      <marker
                        key={fam}
                        id={`local-arrow-${fam}`}
                        viewBox="0 0 10 10"
                        refX="8.5"
                        refY="5"
                        markerWidth="5"
                        markerHeight="5"
                        orient="auto-start-reverse"
                      >
                        <path d="M 0 1.4 L 9.5 5 L 0 8.6 z" fill={color} />
                      </marker>
                    );
                  })}
                </defs>

                <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                  {visualEdges.map((edge) => {
                    const s = nodeMap.get(edge.source);
                    const tgt = nodeMap.get(edge.target);
                    if (!s || !tgt) return null;

                    const dx = tgt.x - s.x;
                    const dy = tgt.y - s.y;
                    const dist = Math.hypot(dx, dy) || 1;
                    const ux = dx / dist;
                    const uy = dy / dist;

                    const rS = (s.id === doc.id ? 10 : s.type === 'document' ? 7.5 : 6.5) + 2;
                    const rT = (tgt.id === doc.id ? 10 : tgt.type === 'document' ? 7.5 : 6.5) + 2;
                    if (dist <= rS + rT + 2) return null;

                    const x1 = s.x + ux * rS;
                    const y1 = s.y + uy * rS;
                    const x2 = tgt.x - ux * rT;
                    const y2 = tgt.y - uy * rT;

                    const spec = edgePalette[edge.family];
                    const isIncident =
                      !focusNodeId || edge.source === focusNodeId || edge.target === focusNodeId;
                    const isHoveredEdge = hoveredEdgeId === edge.id;
                    const useDoubleArrow =
                      spec.arrow !== 'none' && (spec.arrow === 'double' || edge.bidirectional);
                    const useSingleArrow = spec.arrow === 'single' && !useDoubleArrow;

                    const opacity = isHoveredEdge
                      ? 0.95
                      : focusNodeId
                        ? isIncident
                          ? 0.85
                          : 0.14
                        : edge.family === 'mentions'
                          ? 0.45
                          : 0.65;

                    return (
                      <g
                        key={edge.id}
                        opacity={opacity}
                        onPointerEnter={() => setHoveredEdgeId(edge.id)}
                        onPointerLeave={() =>
                          setHoveredEdgeId((curr) => (curr === edge.id ? null : curr))
                        }
                      >
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="transparent"
                          strokeWidth={10}
                        />
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={spec.color}
                          strokeWidth={isHoveredEdge || (focusNodeId && isIncident) ? 1.8 : 1.25}
                          strokeDasharray={spec.dash}
                          strokeLinecap="round"
                          markerEnd={
                            useSingleArrow || useDoubleArrow
                              ? `url(#local-arrow-${edge.family})`
                              : undefined
                          }
                          markerStart={
                            useDoubleArrow ? `url(#local-arrow-${edge.family})` : undefined
                          }
                        />
                      </g>
                    );
                  })}

                  {simNodes.map((node) => {
                    const isCenter = node.id === doc.id;
                    const isSelectedConcept = node.id === activeConceptId;
                    const isHovered = node.id === hoveredId;
                    const isMentionOnly =
                      node.type === 'concept' &&
                      mentionedConceptSet.has(node.id) &&
                      !coreConceptSet.has(node.id);
                    const r = isCenter ? 10 : node.type === 'document' ? 7.5 : 6.5;
                    const color =
                      node.type === 'document' && node.documentType === 'synthesis'
                        ? synthesisColor
                        : nodeColors[node.type];
                    const dimmed =
                      connectedIds && !connectedIds.has(node.id) && !isCenter;
                    const baseOpacity = dimmed ? 0.22 : isMentionOnly && !isHovered && !isSelectedConcept ? 0.68 : 1;
                    const displayLabel = resolveNodeLabel(node);

                    const showLabel =
                      showAllLabels ||
                      isCenter ||
                      isHovered ||
                      isSelectedConcept ||
                      (connectedIds ? connectedIds.has(node.id) : false);

                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        opacity={baseOpacity}
                        style={{ cursor: 'pointer' }}
                        onPointerDown={(e) => e.stopPropagation()}
                        onPointerEnter={() => setHoveredId(node.id)}
                        onPointerLeave={() =>
                          setHoveredId((curr) => (curr === node.id ? null : curr))
                        }
                        onClick={() => {
                          if (isCenter) {
                            onInspectConcept(null);
                          } else if (node.type === 'concept') {
                            onInspectConcept(node.id);
                          } else {
                            onSelectDoc(node.id);
                          }
                        }}
                      >
                        {isCenter && (
                          <circle
                            r={r + 4}
                            fill="none"
                            stroke={color}
                            strokeWidth={1}
                            strokeOpacity={0.35}
                          />
                        )}
                        {node.type === 'document' && node.documentType === 'synthesis' ? (
                          <rect
                            x={-r}
                            y={-r}
                            width={r * 2}
                            height={r * 2}
                            rx={2}
                            fill={color}
                            fillOpacity={isCenter ? 0.24 : 0.16}
                            stroke={color}
                            strokeWidth={isSelectedConcept || isHovered || isCenter ? 2 : 1.3}
                          />
                        ) : (
                          <circle
                            r={r}
                            fill={color}
                            fillOpacity={isCenter ? 0.24 : 0.16}
                            stroke={color}
                            strokeWidth={isSelectedConcept || isHovered || isCenter ? 2 : 1.3}
                          />
                        )}
                        <circle r={isCenter ? 3.2 : 2.3} fill={color} />
                        {showLabel && (
                          <text
                            y={r + 11}
                            textAnchor="middle"
                            fill={labelColor}
                            stroke="var(--bg-page)"
                            strokeWidth={3}
                            paintOrder="stroke"
                            fontSize={isCenter ? '10' : '9.2'}
                            fontWeight={isCenter || isSelectedConcept || isHovered ? 650 : 500}
                            style={{ pointerEvents: 'none', userSelect: 'none' }}
                          >
                            {shortenLabel(displayLabel, isCenter ? 14 : 10)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              </svg>

              {statusTitle && (
                <div className="local-graph-status">
                  <span className="local-graph-status-title">{statusTitle}</span>
                  {statusHint && <span className="local-graph-status-hint">{statusHint}</span>}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
