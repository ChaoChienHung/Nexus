import { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Inbox,
  Lock,
  Network,
  NotebookPen,
  Search,
  Settings,
} from 'lucide-react';
import { UI_COPY, type UiLang } from '../i18n';
import type { CategoryTreeNode, MentorionCapability } from '../../server/types';

export type MainView = 'home' | 'reader' | 'graph' | 'ontology' | 'raw' | 'mentorion';
type ReviewFilter = 'all' | 'fresh';

function filterFreshTree(nodes: CategoryTreeNode[]): CategoryTreeNode[] {
  const result: CategoryTreeNode[] = [];
  for (const node of nodes) {
    if (node.type === 'document') {
      if (node.review === 'fresh') result.push(node);
    } else if (node.children) {
      const filteredChildren = filterFreshTree(node.children);
      if (filteredChildren.length > 0) {
        result.push({ ...node, children: filteredChildren });
      }
    }
  }
  return result;
}

function countFreshDocs(nodes: CategoryTreeNode[]): number {
  let count = 0;
  for (const node of nodes) {
    if (node.type === 'document') {
      if (node.review === 'fresh') count += 1;
    } else if (node.children) {
      count += countFreshDocs(node.children);
    }
  }
  return count;
}

interface SidebarProps {
  tree: CategoryTreeNode[];
  activeView: MainView;
  activeDocId: string | null;
  docCount: number;
  conceptCount: number;
  pendingRawCount: number;
  lang: UiLang;
  mentorion: MentorionCapability;
  onChangeView: (view: MainView) => void;
  onSelectDoc: (docId: string) => void;
  onOpenSearch: () => void;
  onOpenQuickNotes: () => void;
  onOpenSettings: () => void;
  onRetryMentorion: () => void;
}

function TreeBranch({
  nodes,
  depth,
  activeDocId,
  freshLabel,
  reviewedLabel,
  onSelectDoc,
}: {
  nodes: CategoryTreeNode[];
  depth: number;
  activeDocId: string | null;
  freshLabel: string;
  reviewedLabel: string;
  onSelectDoc: (docId: string) => void;
}) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  return (
    <>
      {nodes.map((node) => {
        if (node.type === 'category') {
          const isCollapsed = !!collapsed[node.path];
          return (
            <div key={node.path}>
              <button
                className="tree-row tree-row-category"
                style={{ paddingLeft: 10 + depth * 14 }}
                onClick={() =>
                  setCollapsed((prev) => ({ ...prev, [node.path]: !prev[node.path] }))
                }
              >
                {isCollapsed ? (
                  <ChevronRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                ) : (
                  <ChevronDown size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                )}
                <span className="tree-row-label">{node.name}</span>
              </button>
              {!isCollapsed && node.children && (
                <TreeBranch
                  nodes={node.children}
                  depth={depth + 1}
                  activeDocId={activeDocId}
                  freshLabel={freshLabel}
                  reviewedLabel={reviewedLabel}
                  onSelectDoc={onSelectDoc}
                />
              )}
            </div>
          );
        }

        const isActive = node.docId === activeDocId;
        return (
          <button
            key={node.path}
            className={`tree-row ${isActive ? 'active' : ''}`}
            style={{ paddingLeft: 24 + depth * 14 }}
            onClick={() => node.docId && onSelectDoc(node.docId)}
          >
            <span className="tree-row-label">{node.title || node.name}</span>
            <span
              className={`tree-review-dot ${node.review === 'reviewed' ? 'reviewed' : ''}`}
              title={node.review === 'reviewed' ? reviewedLabel : freshLabel}
              aria-label={node.review === 'reviewed' ? reviewedLabel : freshLabel}
            />
          </button>
        );
      })}
    </>
  );
}

export function Sidebar({
  tree,
  activeView,
  activeDocId,
  docCount,
  conceptCount,
  pendingRawCount,
  lang,
  mentorion,
  onChangeView,
  onSelectDoc,
  onOpenSearch,
  onOpenQuickNotes,
  onOpenSettings,
  onRetryMentorion,
}: SidebarProps) {
  const t = UI_COPY[lang];
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  const freshCount = useMemo(() => countFreshDocs(tree), [tree]);
  const visibleTree = useMemo(
    () => (reviewFilter === 'fresh' ? filterFreshTree(tree) : tree),
    [reviewFilter, tree],
  );

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <button
          className="brand-title-btn"
          onClick={() => onChangeView('home')}
          title="Nexus Home"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
        >
          <img
            src="/favicon.svg"
            alt=""
            width={22}
            height={22}
            style={{ borderRadius: 5, flexShrink: 0 }}
          />
          <span>Nexus</span>
        </button>
        <div className="sidebar-top-actions">
          <button className="icon-btn" onClick={onOpenSettings} title={t.settings}>
            <Settings size={17} />
          </button>
        </div>
      </div>

      <nav className="sidebar-nav-list">
        <button className="nav-item" onClick={onOpenSearch}>
          <span className="nav-item-left">
            <Search size={16} />
            <span>{t.search}</span>
          </span>
          <span className="nav-shortcut">⌘K</span>
        </button>
        <button className="nav-item" onClick={onOpenQuickNotes}>
          <span className="nav-item-left">
            <NotebookPen size={16} />
            <span>{t.quickNotes}</span>
          </span>
          <span className="nav-shortcut">⌘.</span>
        </button>
        <button
          className={`nav-item ${activeView === 'graph' ? 'active' : ''}`}
          onClick={() => onChangeView('graph')}
        >
          <span className="nav-item-left">
            <Network size={16} />
            <span>{t.knowledgeGraph}</span>
          </span>
        </button>
        <button
          className={`nav-item ${activeView === 'ontology' ? 'active' : ''}`}
          onClick={() => onChangeView('ontology')}
        >
          <span className="nav-item-left">
            <BookOpen size={16} />
            <span>{t.terminology}</span>
          </span>
          <span className="nav-shortcut">{conceptCount}</span>
        </button>
        <button
          className={`nav-item ${activeView === 'raw' ? 'active' : ''}`}
          onClick={() => onChangeView('raw')}
        >
          <span className="nav-item-left">
            <Inbox size={16} />
            <span>{t.rawInbox}</span>
          </span>
          {pendingRawCount > 0 && <span className="nav-shortcut">{pendingRawCount}</span>}
        </button>
        {mentorion.configured && (
          <button
            className={`nav-item ${
              mentorion.online
                ? activeView === 'mentorion'
                  ? 'active'
                  : ''
                : 'locked'
            }`}
            title={mentorion.online ? t.mentorionNav : t.mentorionLockedHint}
            onClick={() => {
              if (mentorion.online) {
                onChangeView('mentorion');
              } else {
                onRetryMentorion();
              }
            }}
          >
            <span className="nav-item-left">
              <GraduationCap size={16} />
              <span>{t.mentorionNav}</span>
            </span>
            {mentorion.online ? (
              <span className="nav-live-dot" aria-label={t.statusOnline} />
            ) : (
              <Lock size={13} className="nav-lock-icon" aria-label={t.statusOfflineLocked} />
            )}
          </button>
        )}
      </nav>

      <div className="sidebar-tree">
        <div className="sidebar-section-header">
          <span className="sidebar-section-label">{t.documents}</span>
          <div className="sidebar-filter-pills">
            <button
              className={`sidebar-filter-btn ${reviewFilter === 'all' ? 'active' : ''}`}
              onClick={() => setReviewFilter('all')}
            >
              {t.filterAll}
            </button>
            <button
              className={`sidebar-filter-btn ${reviewFilter === 'fresh' ? 'active' : ''}`}
              onClick={() => setReviewFilter('fresh')}
            >
              {t.filterFresh}
              {freshCount > 0 ? ` (${freshCount})` : ''}
            </button>
          </div>
        </div>
        {visibleTree.length === 0 ? (
          <div className="sidebar-empty-hint">{t.noFreshDocs}</div>
        ) : (
          <TreeBranch
            nodes={visibleTree}
            depth={0}
            activeDocId={activeView === 'reader' ? activeDocId : null}
            freshLabel={t.reviewFresh}
            reviewedLabel={t.reviewReviewed}
            onSelectDoc={(docId) => {
              onSelectDoc(docId);
              onChangeView('reader');
            }}
          />
        )}
      </div>

      <div className="sidebar-footer">
        <span>{t.docsCount(docCount)}</span>
        <span>·</span>
        <span>{t.termsCount(conceptCount)}</span>
      </div>
    </aside>
  );
}
