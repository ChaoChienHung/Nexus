import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import {
  formatRelationLabel,
  getConceptContext,
  getConceptLabel,
  UI_COPY,
  type UiLang,
} from '../i18n';
import type {
  ConceptRankedDoc,
  GraphEdge,
  GraphNode,
  IndexedDocument,
  OntologyConcept,
} from '../../server/types';
import {
  EDGE_FAMILIES,
  getEdgePalette,
  mergeVisualEdges,
  type EdgeFamily,
  type VisualEdge,
} from './graphVisuals';
import {
  computeClusterBoxes,
  computeClusteredLayout,
  computeFitTransform,
  computeUngroupedLayout,
  type SimNode,
} from './graphLayout';

export type GraphMode = 'full' | 'concepts' | 'local';

interface KnowledgeGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  activeDocId: string | null;
  modeRequest?: { mode: GraphMode; seq: number } | null;
  theme: 'light' | 'dark';
  lang: UiLang;
  conceptsMap: Map<string, OntologyConcept>;
  conceptTopDocs: Record<string, ConceptRankedDoc[]>;
  docsMap: Map<string, IndexedDocument>;
  onOpenDoc: (docId: string) => void;
}

const NODE_RADIUS: Record<GraphNode['type'], number> = {
  concept: 15,
  document: 18,
};

export function KnowledgeGraph({
  nodes,
  edges,
  activeDocId,
  modeRequest,
  theme,
  lang,
  conceptsMap,
  conceptTopDocs,
  docsMap,
  onOpenDoc,
}: KnowledgeGraphProps) {
  const t = UI_COPY[lang];
  const [mode, setMode] = useState<GraphMode>(modeRequest?.mode ?? 'full');
  const [legendOpen, setLegendOpen] = useState(
    () => !window.matchMedia('(max-width: 720px)').matches,
  );
  const [showRedundantEdges, setShowRedundantEdges] = useState(false);
  const [hideDrafts, setHideDrafts] = useState(true);
  const [groupByCategory, setGroupByCategory] = useState(true);
  const [documentTypeFilter, setDocumentTypeFilter] = useState('all');
  const [docTypeMenuOpen, setDocTypeMenuOpen] = useState(false);
  const docTypeDropdownRef = useRef<HTMLDivElement>(null);
  const [categoryScope, setCategoryScope] = useState<string>('all');
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [draggingNode, setDraggingNode] = useState<string | null>(null);
  const [panning, setPanning] = useState<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    if (modeRequest) {
      setMode(modeRequest.mode);
    }
  }, [modeRequest]);

  // Press Escape to deselect active node
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const svgRef = useRef<SVGSVGElement>(null);

  const nodeColors: Record<GraphNode['type'], string> =
    theme === 'light'
      ? { concept: '#8f4b23', document: '#3d6b52' }
      : { concept: '#e58a6c', document: '#7cc4a5' };
  const synthesisColor = theme === 'light' ? '#7650a5' : '#ba94e8';
  const hasUnclassifiedDocuments = nodes.some((node) => node.type === 'document' && !node.documentType);
  const labelColor = theme === 'light' ? '#3b2a1e' : '#d9d6cf';
  const edgePalette = useMemo(() => getEdgePalette(theme), [theme]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const d of docsMap.values()) {
      if (d.categoryPath[0]) set.add(d.categoryPath[0]);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [docsMap]);

  useEffect(() => {
    if (!categoryMenuOpen && !docTypeMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (categoryMenuOpen && !categoryDropdownRef.current?.contains(target)) {
        setCategoryMenuOpen(false);
      }
      if (docTypeMenuOpen && !docTypeDropdownRef.current?.contains(target)) {
        setDocTypeMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCategoryMenuOpen(false);
        setDocTypeMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [categoryMenuOpen, docTypeMenuOpen]);

  const documentTypeOptions: Array<{ value: string; label: string }> = [
    { value: 'all', label: t.allDocumentTypes },
    { value: 'source', label: t.sourceNode },
    { value: 'synthesis', label: t.synthesisNode },
    ...(hasUnclassifiedDocuments ? [{ value: 'unclassified', label: t.unclassifiedNode }] : []),
  ];
  const activeDocTypeLabel =
    documentTypeOptions.find((opt) => opt.value === documentTypeFilter)?.label ?? t.allDocumentTypes;

  const draftDocCount = useMemo(
    () => nodes.filter((n) => n.type === 'document' && n.status === 'draft').length,
    [nodes],
  );

  const filtered = useMemo(() => {
    let baseNodes = nodes;
    let baseEdges = edges;

    if (categoryScope !== 'all') {
      const scopedDocIds = new Set<string>();
      const scopedConceptIds = new Set<string>();
      for (const d of docsMap.values()) {
        if (d.categoryPath[0] === categoryScope) {
          scopedDocIds.add(d.id);
          for (const cid of d.concepts) scopedConceptIds.add(cid);
          for (const cid of d.mentionedConcepts) scopedConceptIds.add(cid);
        }
      }
      baseNodes = nodes.filter((n) =>
        n.type === 'document' ? scopedDocIds.has(n.id) : scopedConceptIds.has(n.id),
      );
      const allowedIds = new Set(baseNodes.map((n) => n.id));
      baseEdges = edges.filter((e) => allowedIds.has(e.source) && allowedIds.has(e.target));
    }

    if (documentTypeFilter !== 'all') {
      baseNodes = baseNodes.filter((n) => n.type === 'concept' || (n.documentType ?? 'unclassified') === documentTypeFilter);
      const allowedIds = new Set(baseNodes.map((n) => n.id));
      baseEdges = baseEdges.filter((e) => allowedIds.has(e.source) && allowedIds.has(e.target));
    }

    if (hideDrafts && mode !== 'concepts') {
      baseNodes = baseNodes.filter((n) => {
        if (n.type !== 'document' || n.status !== 'draft') return true;
        return mode === 'local' && n.id === activeDocId;
      });
      const allowedAfterDrafts = new Set(baseNodes.map((n) => n.id));
      baseEdges = baseEdges.filter(
        (e) => allowedAfterDrafts.has(e.source) && allowedAfterDrafts.has(e.target),
      );
      if (mode === 'full') {
        const connectedToVisibleDoc = new Set<string>();
        for (const e of baseEdges) {
          connectedToVisibleDoc.add(e.source);
          connectedToVisibleDoc.add(e.target);
        }
        baseNodes = baseNodes.filter(
          (n) => n.type === 'document' || connectedToVisibleDoc.has(n.id),
        );
        const finalIds = new Set(baseNodes.map((n) => n.id));
        baseEdges = baseEdges.filter((e) => finalIds.has(e.source) && finalIds.has(e.target));
      }
    }

    if (mode === 'concepts') {
      const cNodes = baseNodes.filter((n) => n.type === 'concept');
      const ids = new Set(cNodes.map((n) => n.id));
      const cEdges = baseEdges.filter((e) => ids.has(e.source) && ids.has(e.target));
      return { nodes: cNodes, edges: cEdges };
    }

    if (mode === 'local' && activeDocId) {
      const neighborIds = new Set<string>([activeDocId]);
      for (const e of baseEdges) {
        if (e.source === activeDocId) neighborIds.add(e.target);
        if (e.target === activeDocId) neighborIds.add(e.source);
      }
      const lNodes = baseNodes.filter((n) => neighborIds.has(n.id));
      const lEdges = baseEdges.filter(
        (e) => neighborIds.has(e.source) && neighborIds.has(e.target),
      );
      return { nodes: lNodes, edges: lEdges };
    }

    return { nodes: baseNodes, edges: baseEdges };
  }, [nodes, edges, mode, activeDocId, categoryScope, docsMap, documentTypeFilter, hideDrafts]);

  const redundantEdgeCount = useMemo(() => {
    if (mode === 'concepts') return 0;
    return filtered.edges.filter((e) => e.redundant).length;
  }, [filtered.edges, mode]);

  // Merge symmetric pairs (e.g., mutual contrasts_with, relates_to, links_to) into clean single bidirectional edges
  const visualEdges = useMemo<VisualEdge[]>(
    () => mergeVisualEdges(filtered.edges),
    [filtered.edges],
  );

  const [simNodes, setSimNodes] = useState<SimNode[]>([]);
  const [nodeClusterMap, setNodeClusterMap] = useState<Map<string, string>>(() => new Map());
  const [clusterColorMap, setClusterColorMap] = useState<Map<string, number>>(() => new Map());

  // Category-clustered or degree-aware force layout + automatic fit-to-view
  useEffect(() => {
    const rect = svgRef.current?.getBoundingClientRect();
    const viewW = rect?.width ?? 1040;
    const viewH = rect?.height ?? 700;

    if (groupByCategory && mode !== 'local') {
      const { simNodes: clustered, nodeClusterMap: nMap, clusterColorMap: cMap } =
        computeClusteredLayout(filtered.nodes, filtered.edges, docsMap, categoryScope);
      const boxes = computeClusterBoxes(clustered, nMap, cMap, theme);
      const fit = computeFitTransform(clustered, boxes, viewW, viewH);
      setSimNodes(clustered);
      setNodeClusterMap(nMap);
      setClusterColorMap(cMap);
      setSelectedId(null);
      setZoom(fit.zoom);
      setPan(fit.pan);
    } else {
      const ungrouped = computeUngroupedLayout(filtered.nodes, filtered.edges);
      const fit = computeFitTransform(ungrouped, [], viewW, viewH);
      setSimNodes(ungrouped);
      setNodeClusterMap(new Map());
      setClusterColorMap(new Map());
      setSelectedId(null);
      setZoom(fit.zoom);
      setPan(fit.pan);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, groupByCategory, mode, docsMap, categoryScope]);

  const clusterBoxes = useMemo(
    () =>
      groupByCategory && mode !== 'local'
        ? computeClusterBoxes(simNodes, nodeClusterMap, clusterColorMap, theme)
        : [],
    [groupByCategory, mode, simNodes, nodeClusterMap, clusterColorMap, theme],
  );

  const nodeMap = useMemo(() => new Map(simNodes.map((n) => [n.id, n])), [simNodes]);

  const focusId = hoveredId ?? selectedId;
  const connectedIds = useMemo(() => {
    if (!focusId) return null;
    const set = new Set<string>([focusId]);
    for (const e of visualEdges) {
      if (e.source === focusId) set.add(e.target);
      if (e.target === focusId) set.add(e.source);
    }
    return set;
  }, [focusId, visualEdges]);

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (draggingNode && svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left - pan.x) / zoom;
      const y = (e.clientY - rect.top - pan.y) / zoom;
      setSimNodes((prev) =>
        prev.map((n) => (n.id === draggingNode ? { ...n, x, y } : n)),
      );
      return;
    }

    if (panning) {
      const dx = e.clientX - panning.startX;
      const dy = e.clientY - panning.startY;
      if (!panning.moved && Math.hypot(dx, dy) > 4) {
        setPanning({ ...panning, moved: true });
      }
      setPan({
        x: panning.origX + dx,
        y: panning.origY + dy,
      });
    }
  }

  function handlePointerUp() {
    if (panning && !panning.moved) {
      setSelectedId(null);
    }
    setDraggingNode(null);
    setPanning(null);
  }

  const selectedNode = selectedId ? nodeMap.get(selectedId) : null;

  const relatedDocuments = useMemo<IndexedDocument[]>(() => {
    if (!selectedNode) return [];

    if (selectedNode.type === 'concept') {
      return (conceptTopDocs[selectedNode.id] ?? [])
        .map((r) => docsMap.get(r.docId))
        .filter((d): d is IndexedDocument => !!d);
    }

    if (selectedNode.type === 'document') {
      const doc = docsMap.get(selectedNode.id);
      if (!doc) return [];
      const ids = Array.from(new Set([...doc.relatedDocs, ...doc.backlinks]));
      return ids
        .map((id) => docsMap.get(id))
        .filter((d): d is IndexedDocument => !!d);
    }

    return [];
  }, [selectedNode, conceptTopDocs, docsMap]);

  const edgeFamilies: EdgeFamily[] = EDGE_FAMILIES;

  return (
    <div className="graph-view">
      <div className="graph-toolbar">
        <div className="graph-modes">
          <button
            className={`graph-mode-btn ${mode === 'full' ? 'active' : ''}`}
            onClick={() => setMode('full')}
          >
            {t.fullNexus}
          </button>
          <button
            className={`graph-mode-btn ${mode === 'concepts' ? 'active' : ''}`}
            onClick={() => setMode('concepts')}
          >
            {t.conceptsOnly}
          </button>
          <button
            className={`graph-mode-btn ${mode === 'local' ? 'active' : ''}`}
            disabled={!activeDocId}
            onClick={() => setMode('local')}
          >
            {t.localGraph}
          </button>
          <div className="custom-dropdown graph-scope-dropdown" ref={docTypeDropdownRef}>
            <button
              type="button"
              className={`custom-dropdown-trigger graph-scope-trigger ${docTypeMenuOpen ? 'open' : ''}`}
              aria-label={t.documentTypeFilter}
              aria-haspopup="listbox"
              aria-expanded={docTypeMenuOpen}
              onClick={() => {
                setCategoryMenuOpen(false);
                setDocTypeMenuOpen((open) => !open);
              }}
            >
              <span className="graph-scope-label">{activeDocTypeLabel}</span>
              <ChevronDown
                size={15}
                className={`custom-dropdown-chevron ${docTypeMenuOpen ? 'rotated' : ''}`}
              />
            </button>
            {docTypeMenuOpen && (
              <div
                className="custom-dropdown-menu graph-scope-menu"
                role="listbox"
                aria-label={t.documentTypeFilter}
              >
                {documentTypeOptions.map((opt) => {
                  const selected = documentTypeFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`custom-dropdown-option ${selected ? 'selected' : ''}`}
                      onClick={() => {
                        setDocumentTypeFilter(opt.value);
                        setDocTypeMenuOpen(false);
                      }}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check size={14} className="graph-scope-check" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          {categories.length > 1 && (
            <div className="custom-dropdown graph-scope-dropdown" ref={categoryDropdownRef}>
              <button
                type="button"
                className={`custom-dropdown-trigger graph-scope-trigger ${categoryMenuOpen ? 'open' : ''}`}
                aria-label="Category scope"
                aria-haspopup="listbox"
                aria-expanded={categoryMenuOpen}
                onClick={() => {
                  setDocTypeMenuOpen(false);
                  setCategoryMenuOpen((open) => !open);
                }}
              >
                <span className="graph-scope-label">
                  {categoryScope === 'all' ? t.scopeAllCategories : categoryScope}
                </span>
                <ChevronDown
                  size={15}
                  className={`custom-dropdown-chevron ${categoryMenuOpen ? 'rotated' : ''}`}
                />
              </button>
              {categoryMenuOpen && (
                <div className="custom-dropdown-menu graph-scope-menu" role="listbox" aria-label="Category scope">
                  {['all', ...categories].map((category) => {
                    const selected = categoryScope === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className={`custom-dropdown-option ${selected ? 'selected' : ''}`}
                        onClick={() => {
                          setCategoryScope(category);
                          setCategoryMenuOpen(false);
                        }}
                      >
                        <span>{category === 'all' ? t.scopeAllCategories : category}</span>
                        {selected && <Check size={14} className="graph-scope-check" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {mode !== 'concepts' && redundantEdgeCount > 0 && (
            <button
              type="button"
              className={`graph-mode-btn ${!showRedundantEdges ? 'active' : ''}`}
              title={t.graphPrunedTooltip}
              onClick={() => setShowRedundantEdges((prev) => !prev)}
            >
              {showRedundantEdges ? t.graphAllEdges : t.graphPrunedEdges}
            </button>
          )}

          {mode !== 'concepts' && draftDocCount > 0 && (
            <button
              type="button"
              className={`graph-mode-btn ${hideDrafts ? 'active' : ''}`}
              onClick={() => setHideDrafts((prev) => !prev)}
            >
              {hideDrafts ? t.hideDrafts(draftDocCount) : t.showDrafts(draftDocCount)}
            </button>
          )}

          {mode !== 'local' && (
            <button
              type="button"
              className={`graph-mode-btn ${groupByCategory ? 'active' : ''}`}
              title={t.groupByCategoryTooltip}
              onClick={() => setGroupByCategory((prev) => !prev)}
            >
              {t.groupByCategory}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
          <button
            className="graph-zoom-btn"
            onClick={() => setZoom((z) => Math.min(2.4, z + 0.15))}
            title="Zoom in"
          >
            <ZoomIn size={19} />
          </button>
          <button
            className="graph-zoom-btn"
            onClick={() => setZoom((z) => Math.max(0.22, z - 0.15))}
            title="Zoom out"
          >
            <ZoomOut size={19} />
          </button>
          <button
            className="graph-zoom-btn"
            onClick={() => {
              const rect = svgRef.current?.getBoundingClientRect();
              const fit = computeFitTransform(
                simNodes,
                clusterBoxes,
                rect?.width ?? 1040,
                rect?.height ?? 700,
              );
              setZoom(fit.zoom);
              setPan(fit.pan);
            }}
            title="Reset view"
          >
            <Maximize2 size={19} />
          </button>
        </div>
      </div>

      <div className="graph-canvas-wrap">
        <svg
          ref={svgRef}
          width="100%"
          height="100%"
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
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onWheel={(e) => {
            e.preventDefault();
            const delta = e.deltaY > 0 ? -0.08 : 0.08;
            setZoom((z) => Math.min(2.4, Math.max(0.22, z + delta)));
          }}
        >
          <defs>
            {edgeFamilies.map((fam) => {
              const color = edgePalette[fam].color;
              return (
                <marker
                  key={fam}
                  id={`arrow-${fam}`}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.2 L 10 5 L 0 8.8 z" fill={color} />
                </marker>
              );
            })}
          </defs>

          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
            {clusterBoxes.length > 0 && (
              <g className="graph-cluster-layer">
                {clusterBoxes.map((box) => (
                  <g key={box.key}>
                    <ellipse
                      cx={box.cx}
                      cy={box.cy}
                      rx={box.rx}
                      ry={box.ry}
                      fill={box.color}
                      fillOpacity={theme === 'light' ? 0.045 : 0.065}
                      stroke={box.color}
                      strokeWidth={1.6}
                      strokeOpacity={0.55}
                      strokeDasharray="7 5"
                      style={{ pointerEvents: 'none' }}
                    />
                    <text
                      x={box.cx}
                      y={box.cy - box.ry + 24}
                      textAnchor="middle"
                      fill={box.color}
                      stroke="var(--bg-page)"
                      strokeWidth={4}
                      paintOrder="stroke"
                      fontSize="13.5"
                      fontWeight={650}
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    >
                      {`${box.label} (${box.count})`}
                    </text>
                  </g>
                ))}
              </g>
            )}

            {visualEdges.map((edge) => {
              const s = nodeMap.get(edge.source);
              const targetNode = nodeMap.get(edge.target);
              if (!s || !targetNode) return null;

              const dx = targetNode.x - s.x;
              const dy = targetNode.y - s.y;
              const dist = Math.hypot(dx, dy) || 1;
              const ux = dx / dist;
              const uy = dy / dist;

              const rSource = NODE_RADIUS[s.type] + 4;
              const rTarget = NODE_RADIUS[targetNode.type] + 4;
              const x1 = s.x + ux * rSource;
              const y1 = s.y + uy * rSource;
              const x2 = targetNode.x - ux * rTarget;
              const y2 = targetNode.y - uy * rTarget;

              const spec = edgePalette[edge.family];
              const isHighlighted =
                !focusId || edge.source === focusId || edge.target === focusId;
              const useDoubleArrow =
                spec.arrow !== 'none' && (spec.arrow === 'double' || edge.bidirectional);
              const useSingleArrow = spec.arrow === 'single' && !useDoubleArrow;

              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;

              const w = Math.min(1, Math.max(0, edge.weight ?? 0.75));
              const isDimmedRedundant = Boolean(edge.redundant) && !showRedundantEdges;
              const edgeOpacity = isDimmedRedundant
                ? focusId
                  ? isHighlighted
                    ? 0.22 + 0.23 * w
                    : 0.04
                  : 0.06 + 0.12 * w
                : isHighlighted
                  ? focusId
                    ? 0.55 + 0.43 * w
                    : 0.36 + 0.52 * w
                  : 0.08 + 0.06 * w;

              return (
                <g key={edge.id} opacity={edgeOpacity}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={spec.color}
                    strokeWidth={isHighlighted && focusId ? spec.strokeWidth + 0.5 : spec.strokeWidth}
                    strokeDasharray={spec.dash}
                    strokeLinecap="round"
                    markerEnd={
                      useSingleArrow || useDoubleArrow ? `url(#arrow-${edge.family})` : undefined
                    }
                    markerStart={
                      useDoubleArrow ? `url(#arrow-${edge.family})` : undefined
                    }
                  />
                  {focusId && isHighlighted && (
                    <text
                      x={mx}
                      y={my - 4}
                      textAnchor="middle"
                      fill={spec.color}
                      stroke="var(--bg-page)"
                      strokeWidth={4}
                      paintOrder="stroke"
                      fontSize="12"
                      fontWeight={550}
                    >
                      {formatRelationLabel(edge.type, lang)}
                    </text>
                  )}
                </g>
              );
            })}

            {simNodes.map((node) => {
              const r = NODE_RADIUS[node.type];
              const color = node.type === 'document' && node.documentType === 'synthesis' ? synthesisColor : nodeColors[node.type];
              const dimmed = connectedIds && !connectedIds.has(node.id);
              const isSelected = node.id === selectedId;
              const isHovered = node.id === hoveredId;
              const showAllLabels = zoom >= 1.05 || simNodes.length <= 24;
              const showLabel =
                showAllLabels ||
                node.type === 'concept' ||
                node.documentType === 'synthesis' ||
                isSelected ||
                isHovered ||
                (connectedIds ? connectedIds.has(node.id) : false);
              const displayLabel =
                node.type === 'concept' && conceptsMap.get(node.id)
                  ? getConceptLabel(conceptsMap.get(node.id)!, lang)
                  : node.label;
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  opacity={dimmed ? 0.2 : 1}
                  style={{ cursor: 'pointer' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setDraggingNode(node.id);
                    setSelectedId(node.id);
                  }}
                  onPointerEnter={() => setHoveredId(node.id)}
                  onPointerLeave={() => setHoveredId(null)}
                >
                  {node.type === 'document' && node.documentType === 'synthesis' ? (
                    <rect x={-r} y={-r} width={r * 2} height={r * 2} fill={color} fillOpacity={0.14} stroke={color} strokeWidth={isSelected ? 2.4 : 1.5} />
                  ) : (
                    <circle r={r + (isSelected ? 4 : 0)} fill={color} fillOpacity={0.14} stroke={color} strokeWidth={isSelected ? 2.4 : 1.5} />
                  )}
                  <circle r={3.8} fill={color} />
                  {showLabel && (
                    <text
                      y={r + 18}
                      textAnchor="middle"
                      fill={labelColor}
                      stroke="var(--bg-page)"
                      strokeWidth={3.5}
                      paintOrder="stroke"
                      fontSize="13"
                      fontWeight={isSelected || isHovered ? 600 : 500}
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    >
                      {displayLabel.length > 26 ? `${displayLabel.slice(0, 24)}…` : displayLabel}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        <div className="graph-right-overlay">
          <div className="graph-legend-floating">
            <button
              type="button"
              className="graph-legend-toggle"
              aria-expanded={legendOpen}
              onClick={() => setLegendOpen((open) => !open)}
            >
              <span>{t.legend}</span>
              {legendOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>

            {legendOpen && (
              <div className="graph-legend-body">
                <span className="legend-title">{t.legendNodes}</span>
                <span className="legend-item">
                  <span className="legend-dot" style={{ background: nodeColors.concept }} />
                  {t.conceptNode}
                </span>
                <span className="legend-item"><span className="legend-dot" style={{ background: nodeColors.document, width: 14, height: 14 }} />{t.sourceNode}</span>
                <span className="legend-item"><span className="legend-dot" style={{ background: synthesisColor, width: 14, height: 14, borderRadius: 0 }} />{t.synthesisNode}</span>
                {hasUnclassifiedDocuments && <span className="legend-item"><span className="legend-dot" style={{ background: nodeColors.document, opacity: 0.45 }} />{t.unclassifiedNode}</span>}

                <div className="legend-divider" />
                <span className="legend-title">{t.legendRelations}</span>

                <span className="legend-edge-row">
                  <svg width="28" height="10" viewBox="0 0 28 10">
                    <line x1="1" y1="5" x2="21" y2="5" stroke={edgePalette.hierarchy.color} strokeWidth="2.3" />
                    <polygon points="20,2 27,5 20,8" fill={edgePalette.hierarchy.color} />
                  </svg>
                  <span>{t.edgeHierarchy}</span>
                </span>

                <span className="legend-edge-row">
                  <svg width="28" height="10" viewBox="0 0 28 10">
                    <line x1="1" y1="5" x2="21" y2="5" stroke={edgePalette.causal.color} strokeWidth="1.8" strokeDasharray="5 3" />
                    <polygon points="20,2 27,5 20,8" fill={edgePalette.causal.color} />
                  </svg>
                  <span>{t.edgeCausal}</span>
                </span>

                <span className="legend-edge-row">
                  <svg width="28" height="10" viewBox="0 0 28 10">
                    <polygon points="8,2 1,5 8,8" fill={edgePalette.contrast.color} />
                    <line x1="7" y1="5" x2="21" y2="5" stroke={edgePalette.contrast.color} strokeWidth="1.7" strokeDasharray="4 3" />
                    <polygon points="20,2 27,5 20,8" fill={edgePalette.contrast.color} />
                  </svg>
                  <span>{t.edgeContrast}</span>
                </span>

                <span className="legend-edge-row">
                  <svg width="28" height="10" viewBox="0 0 28 10">
                    <line x1="1" y1="5" x2="27" y2="5" stroke={edgePalette.association.color} strokeWidth="1.5" strokeDasharray="2 4" />
                  </svg>
                  <span>{t.edgeAssociation}</span>
                </span>

                <span className="legend-edge-row">
                  <svg width="28" height="10" viewBox="0 0 28 10">
                    <line x1="1" y1="5" x2="21" y2="5" stroke={edgePalette.explains.color} strokeWidth="2.1" />
                    <polygon points="20,2 27,5 20,8" fill={edgePalette.explains.color} />
                  </svg>
                  <span>{t.edgeExplains}</span>
                </span>

                <span className="legend-edge-row">
                  <svg width="28" height="10" viewBox="0 0 28 10">
                    <polygon points="8,2 1,5 8,8" fill={edgePalette.doc_link.color} />
                    <line x1="7" y1="5" x2="21" y2="5" stroke={edgePalette.doc_link.color} strokeWidth="1.7" />
                    <polygon points="20,2 27,5 20,8" fill={edgePalette.doc_link.color} />
                  </svg>
                  <span>{t.edgeDocLink}</span>
                </span>
              </div>
            )}
          </div>

          {selectedNode && (
            <div className="graph-detail-card">
              <span className="detail-type">
                {selectedNode.type === 'concept' ? t.conceptNode : selectedNode.documentType === 'source' ? t.sourceNode : selectedNode.documentType === 'synthesis' ? t.synthesisNode : t.unclassifiedNode}
              </span>
              <div className="detail-title">
                {selectedNode.type === 'concept' && conceptsMap.get(selectedNode.id)
                  ? getConceptLabel(conceptsMap.get(selectedNode.id)!, lang)
                  : selectedNode.label}
              </div>

              {selectedNode.type === 'concept' && conceptsMap.get(selectedNode.id) && (
                <div className="detail-body">
                  {getConceptContext(conceptsMap.get(selectedNode.id)!, lang)}
                </div>
              )}

              {selectedNode.type === 'document' && docsMap.get(selectedNode.id) && (
                <>
                  <div className="detail-body">{docsMap.get(selectedNode.id)?.summary}</div>
                  <button
                    className="btn btn-primary"
                    style={{ alignSelf: 'flex-start', marginTop: 12 }}
                    onClick={() => onOpenDoc(selectedNode.id)}
                  >
                    {t.readDoc(selectedNode.label)}
                  </button>
                </>
              )}

              <div className="panel-section" style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
                <div className="panel-heading">
                  {selectedNode.type === 'concept' ? t.topRelatedDocuments : t.relatedDocuments}
                </div>
                {relatedDocuments.length === 0 ? (
                  <div className="detail-body" style={{ color: 'var(--text-muted)' }}>{t.noLinkedDocs}</div>
                ) : (
                  relatedDocuments.map((d) => (
                    <button key={d.id} className="list-row" onClick={() => onOpenDoc(d.id)}>
                      <span className="list-row-label">{d.title}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
