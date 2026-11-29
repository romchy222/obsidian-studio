import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  GitFork,
  ListTree,
  Link2,
} from 'lucide-react';
import type {
  BacklinkEntry,
  GraphSettings,
  HeadingItem,
  RightSidebarTab,
  VaultFile,
  WikiLinkMatch,
} from '../types';
import { resolveNotePath } from '../lib/parser';
import { GraphView } from './GraphView';

interface RightSidebarProps {
  activeTab: RightSidebarTab;
  onSelectTab: (tab: RightSidebarTab) => void;
  activeFile: VaultFile | null;
  files: VaultFile[];
  backlinks: BacklinkEntry[];
  outgoing: WikiLinkMatch[];
  headings: HeadingItem[];
  graphSettings: GraphSettings;
  onUpdateGraphSettings: (next: GraphSettings) => void;
  onOpenNoteByPath: (path: string, line?: number) => void;
  onOpenOrCreateNote: (target: string) => void;
  onScrollToHeading: (heading: HeadingItem) => void;
  theme: 'dark' | 'light';
}

export const RightSidebar: React.FC<RightSidebarProps> = ({
  activeTab,
  onSelectTab,
  activeFile,
  files,
  backlinks,
  outgoing,
  headings,
  graphSettings,
  onUpdateGraphSettings,
  onOpenNoteByPath,
  onOpenOrCreateNote,
  onScrollToHeading,
  theme,
}) => {
  return (
    <>
      <div className="obs-sidebar-tabs">
        <button
          className={`obs-icon-btn ${activeTab === 'backlinks' ? 'is-active' : ''}`}
          title="Обратные ссылки (Backlinks)"
          onClick={() => onSelectTab('backlinks')}
        >
          <ArrowDownLeft size={16} />
        </button>
        <button
          className={`obs-icon-btn ${activeTab === 'outgoing' ? 'is-active' : ''}`}
          title="Исходящие ссылки"
          onClick={() => onSelectTab('outgoing')}
        >
          <ArrowUpRight size={16} />
        </button>
        <button
          className={`obs-icon-btn ${activeTab === 'outline' ? 'is-active' : ''}`}
          title="Оглавление (Outline)"
          onClick={() => onSelectTab('outline')}
        >
          <ListTree size={16} />
        </button>
        <button
          className={`obs-icon-btn ${activeTab === 'local-graph' ? 'is-active' : ''}`}
          title="Локальный граф"
          onClick={() => onSelectTab('local-graph')}
        >
          <GitFork size={16} />
        </button>
      </div>

      <div className="obs-sidebar-content" style={{ display: 'flex', flexDirection: 'column' }}>
        {activeTab === 'backlinks' && (
          <div className="obs-panel-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 12.5 }}>Обратные ссылки</strong>
              <span className="obs-count-pill">{backlinks.length}</span>
            </div>
            {!activeFile ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Откройте заметку</div>
            ) : backlinks.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                На «{activeFile.basename}» пока нет ссылок.
              </div>
            ) : (
              backlinks.map((b, idx) => (
                <div key={`${b.sourcePath}-${b.line}-${idx}`} className="obs-search-group">
                  <div
                    className="obs-search-group-header"
                    onClick={() => onOpenNoteByPath(b.sourcePath, b.line)}
                  >
                    <span>{b.sourceName}</span>
                    <span className="obs-count-pill">стр. {b.line}</span>
                  </div>
                  <div
                    className="obs-search-match"
                    onClick={() => onOpenNoteByPath(b.sourcePath, b.line)}
                  >
                    {b.context}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'outgoing' && (
          <div className="obs-panel-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 12.5 }}>Исходящие ссылки</strong>
              <span className="obs-count-pill">{outgoing.length}</span>
            </div>
            {!activeFile ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Откройте заметку</div>
            ) : outgoing.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                В заметке пока нет [[вики-ссылок]].
              </div>
            ) : (
              outgoing.map((link, idx) => {
                const resolved = resolveNotePath(link.target, files);
                return (
                  <div
                    key={`${link.target}-${idx}`}
                    className="obs-tree-item"
                    onClick={() => onOpenOrCreateNote(link.target)}
                  >
                    <Link2 size={13} style={{ flexShrink: 0, opacity: resolved ? 0.85 : 0.4 }} />
                    <span
                      className="obs-tree-label"
                      style={{
                        opacity: resolved ? 1 : 0.65,
                        fontStyle: resolved ? 'normal' : 'italic',
                      }}
                    >
                      {link.target}
                    </span>
                    {!resolved && <span className="obs-tree-badge">создать</span>}
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'outline' && (
          <div className="obs-panel-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 12.5 }}>Оглавление</strong>
              <span className="obs-count-pill">{headings.length}</span>
            </div>
            {headings.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Заголовки (# H1, ## H2) появятся здесь.
              </div>
            ) : (
              <div>
                {headings.map((h, i) => (
                  <div
                    key={`${h.slug}-${i}`}
                    className="obs-tree-item"
                    style={{ paddingLeft: `${8 + (h.level - 1) * 12}px` }}
                    onClick={() => onScrollToHeading(h)}
                  >
                    <span className="obs-tree-label">{h.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'local-graph' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 280 }}>
            <div
              style={{
                padding: '8px 10px',
                fontSize: 12.5,
                fontWeight: 600,
                borderBottom: '1px solid var(--bg-modifier-border)',
              }}
            >
              Локальный граф {activeFile ? `— ${activeFile.basename}` : ''}
            </div>
            <GraphView
              files={files}
              settings={graphSettings}
              onUpdateSettings={onUpdateGraphSettings}
              onOpenNote={(path) => onOpenNoteByPath(path)}
              onCreateAndOpen={(name) => onOpenOrCreateNote(name)}
              theme={theme}
              localCenterPath={activeFile?.path ?? null}
              compact
            />
          </div>
        )}
      </div>
    </>
  );
};
