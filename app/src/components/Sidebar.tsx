import {
  BookOpen,
  GraduationCap,
  Inbox,
  Library,
  Lock,
  Network,
  NotebookPen,
  Search,
  Settings,
} from 'lucide-react';
import { UI_COPY, type UiLang } from '../i18n';
import type { IndexedDocument, MentorionCapability } from '../../server/types';

export type MainView = 'home' | 'library' | 'reader' | 'graph' | 'ontology' | 'raw' | 'mentorion';

interface SidebarProps {
  recentDocs: IndexedDocument[];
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

export function Sidebar({
  recentDocs,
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
          className={`nav-item ${activeView === 'library' ? 'active' : ''}`}
          onClick={() => onChangeView('library')}
        >
          <span className="nav-item-left">
            <Library size={16} />
            <span>{t.library}</span>
          </span>
          <span className="nav-shortcut">{docCount}</span>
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
          <span className="sidebar-section-label">{t.recentDocs}</span>
        </div>
        {recentDocs.length === 0 && <div className="sidebar-empty-hint">{t.recentDocsEmpty}</div>}
        {recentDocs.map((d) => (
          <button
            key={d.id}
            className={`tree-row ${activeView === 'reader' && d.id === activeDocId ? 'active' : ''}`}
            title={d.title}
            onClick={() => onSelectDoc(d.id)}
          >
            <span className="tree-row-label">{d.title}</span>
            <span
              className={`tree-review-dot ${d.review === 'reviewed' ? 'reviewed' : ''}`}
              role="img"
              title={d.review === 'reviewed' ? t.reviewReviewed : t.reviewFresh}
              aria-label={d.review === 'reviewed' ? t.reviewReviewed : t.reviewFresh}
            />
          </button>
        ))}
      </div>

      <div className="sidebar-footer">
        <span>{t.docsCount(docCount)}</span>
        <span>·</span>
        <span>{t.termsCount(conceptCount)}</span>
      </div>
    </aside>
  );
}
