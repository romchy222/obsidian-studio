import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  BookMarked,
  BookOpen,
  Columns2,
  ExternalLink,
  Eye,
  FilePlus,
  FileText,
  Film,
  FolderOpen,
  GitFork,
  Languages,
  LayoutDashboard,
  Pencil,
  Plus,
  Quote,
  RotateCcw,
  Trash2,
  Video,
} from 'lucide-react';
import type { VaultFile } from '../../types';
import type {
  DictWord,
  KairosState,
  KnowledgeQuote,
  KnowledgeResource,
  ResourceType,
} from '../types';
import { computeResourceRating, getResourceCriteria } from '../catalog';
import { applySm2, uid } from '../engine';
import { buildVaultIndex, resolveNotePath } from '../../lib/parser';
import { CodeMirrorEditor } from '../../components/CodeMirrorEditor';
import { MarkdownPreview } from '../../components/MarkdownPreview';
import { CanvasView } from '../../components/CanvasView';

const SCORE_STEPS: Array<{ label: string; value: number | null }> = [
  { label: '1', value: 1 },
  { label: '3.25', value: 3.25 },
  { label: '5.5', value: 5.5 },
  { label: '7.75', value: 7.75 },
  { label: '10', value: 10 },
  { label: 'Н/П', value: null },
];

const RES_TYPE_LABEL: Record<ResourceType, string> = {
  book: 'Книга',
  video: 'Видео',
  movie: 'Кино / Сериал',
  article: 'Статья',
};

export type KnowledgeSubTab = 'notes' | 'canvas' | 'resources' | 'quotes';

/* ================= KNOWLEDGE SECTION (100% Native Kairos OS UI) ================= */

interface KnowledgeProps {
  state: KairosState;
  today: string;
  vaultFiles: VaultFile[];
  activeSubTab: KnowledgeSubTab;
  onChangeSubTab: (tab: KnowledgeSubTab) => void;
  activeNotePath: string | null;
  onSelectNotePath: (path: string) => void;
  onUpdateFileContent: (path: string, content: string) => void;
  onCreateNote: (title?: string) => void;
  onCreateCanvas: () => void;
  onRenameFile: (oldPath: string, newBaseName: string) => void;
  onDeleteFile: (path: string) => void;
  onOpenLocalFolder: () => void;
  onOpenGraph: () => void;
  onAddResource: (r: KnowledgeResource) => void;
  onUpdateResource: (r: KnowledgeResource) => void;
  onDeleteResource: (id: string) => void;
  onAddQuote: (q: KnowledgeQuote) => void;
  onDeleteQuote: (id: string) => void;
}

export const KnowledgeSection: React.FC<KnowledgeProps> = ({
  state,
  today,
  vaultFiles,
  activeSubTab,
  onChangeSubTab,
  activeNotePath,
  onSelectNotePath,
  onUpdateFileContent,
  onCreateNote,
  onCreateCanvas,
  onRenameFile,
  onDeleteFile,
  onOpenLocalFolder,
  onOpenGraph,
  onAddResource,
  onUpdateResource,
  onDeleteResource,
  onAddQuote,
  onDeleteQuote,
}) => {
  const [noteSearch, setNoteSearch] = useState('');
  const [noteViewMode, setNoteViewMode] = useState<'reading' | 'source' | 'split'>('reading');

  const [showAddRes, setShowAddRes] = useState(false);
  const [resForm, setResForm] = useState({
    type: 'book' as ResourceType,
    subType: 'nonfiction' as 'nonfiction' | 'fiction' | 'series',
    title: '',
    author: '',
    year: '',
    url: '',
    status: 'done' as KnowledgeResource['status'],
    scores: [7.75, 7.75, 7.75, 7.75, 7.75, 7.75] as Array<number | null>,
    notes: '',
  });
  const [quoteText, setQuoteText] = useState('');
  const [quoteSource, setQuoteSource] = useState('');

  const mdFiles = useMemo(() => vaultFiles.filter((f) => f.type === 'md'), [vaultFiles]);
  const canvasFiles = useMemo(() => vaultFiles.filter((f) => f.type === 'canvas'), [vaultFiles]);
  const vaultIndex = useMemo(() => buildVaultIndex(vaultFiles), [vaultFiles]);
  const allTags = useMemo(() => Array.from(vaultIndex.tagCounts.keys()), [vaultIndex.tagCounts]);

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return mdFiles;
    return mdFiles.filter(
      (f) =>
        f.basename.toLowerCase().includes(q) ||
        f.folder.toLowerCase().includes(q) ||
        f.content.toLowerCase().includes(q)
    );
  }, [mdFiles, noteSearch]);

  const activeNote =
    mdFiles.find((f) => f.path === activeNotePath) ?? filteredNotes[0] ?? mdFiles[0] ?? null;

  const activeCanvas =
    canvasFiles.find((f) => f.path === activeNotePath) ?? canvasFiles[0] ?? null;

  const backlinks = activeNote ? vaultIndex.backlinks.get(activeNote.path) ?? [] : [];

  const handleOpenWikiLink = (target: string) => {
    const found = resolveNotePath(target, vaultFiles);
    if (found) {
      onSelectNotePath(found.path);
      onChangeSubTab(found.type === 'canvas' ? 'canvas' : 'notes');
    } else {
      onCreateNote(target);
      onChangeSubTab('notes');
    }
  };

  const handleToggleTask = (filePath: string, taskIndex: number) => {
    const file = vaultFiles.find((f) => f.path === filePath);
    if (!file) return;
    let count = 0;
    const next = file.content.replace(/^(\s*[-*+]\s+\[)([ xX])(\])/gm, (m, pre, mark, post) => {
      if (count++ === taskIndex) return `${pre}${mark === ' ' ? 'x' : ' '}${post}`;
      return m;
    });
    onUpdateFileContent(filePath, next);
  };

  const criteria = getResourceCriteria(
    resForm.type,
    resForm.type === 'book' || resForm.type === 'movie' ? resForm.subType : undefined
  );

  const saveResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resForm.title.trim()) return;
    const trimmedScores = criteria.map((_, i) => (resForm.scores[i] !== undefined ? resForm.scores[i] : 7.75));
    onAddResource({
      id: uid('res'),
      type: resForm.type,
      subType: resForm.type === 'book' || resForm.type === 'movie' ? resForm.subType : undefined,
      title: resForm.title.trim(),
      author: resForm.author.trim() || undefined,
      year: resForm.year.trim() || undefined,
      url: resForm.url.trim() || undefined,
      status: resForm.status,
      scores: trimmedScores,
      seasons: resForm.type === 'movie' && resForm.subType === 'series' ? [{ season: 1, episodes: 10, watched: 0 }] : undefined,
      notes: resForm.notes.trim() || undefined,
      created: today,
    });
    setResForm((f) => ({ ...f, title: '', author: '', year: '', url: '', notes: '' }));
    setShowAddRes(false);
  };

  return (
    <div className="pg-stack">
      {/* Unified Kairos OS Sub-Navigation */}
      <div className="pg-card" style={{ padding: '12px 16px' }}>
        <div className="pg-between">
          <div className="pg-seg">
            <button className={`pg-seg-btn ${activeSubTab === 'notes' ? 'is-active' : ''}`} onClick={() => onChangeSubTab('notes')}>
              Заметки ({mdFiles.length})
            </button>
            <button className={`pg-seg-btn ${activeSubTab === 'canvas' ? 'is-active' : ''}`} onClick={() => onChangeSubTab('canvas')}>
              Доски Canvas ({canvasFiles.length})
            </button>
            <button className={`pg-seg-btn ${activeSubTab === 'resources' ? 'is-active' : ''}`} onClick={() => onChangeSubTab('resources')}>
              Ресурсы ({state.resources.length})
            </button>
            <button className={`pg-seg-btn ${activeSubTab === 'quotes' ? 'is-active' : ''}`} onClick={() => onChangeSubTab('quotes')}>
              Цитаты ({state.quotes.length})
            </button>
          </div>

          <div className="pg-row" style={{ gap: 6 }}>
            <button className="pg-btn pg-btn-sm" onClick={onOpenGraph}>
              <GitFork size={14} /> Открыть в Графе
            </button>
            {activeSubTab === 'notes' && (
              <>
                <button className="pg-btn pg-btn-sm" onClick={onOpenLocalFolder} title="Подключить локальную папку .md с диска">
                  <FolderOpen size={14} /> Папка .md
                </button>
                <button className="pg-btn pg-btn-primary pg-btn-sm" onClick={() => onCreateNote()}>
                  <FilePlus size={14} /> Новая заметка
                </button>
              </>
            )}
            {activeSubTab === 'canvas' && (
              <button className="pg-btn pg-btn-primary pg-btn-sm" onClick={onCreateCanvas}>
                <LayoutDashboard size={14} /> Новая доска
              </button>
            )}
            {activeSubTab === 'resources' && (
              <button className="pg-btn pg-btn-primary pg-btn-sm" onClick={() => setShowAddRes(true)}>
                <Plus size={14} /> Добавить ресурс
              </button>
            )}
          </div>
        </div>
      </div>

      {/* TAB 1: NATIVE KAIROS NOTES (Markdown + CodeMirror 6 + KaTeX + Mermaid + Backlinks) */}
      {activeSubTab === 'notes' && (
        <div className="pg-notes-layout">
          <div className="pg-card pg-stack" style={{ maxHeight: 'calc(100vh - 230px)', overflowY: 'auto', padding: 14 }}>
            <input
              className="pg-input"
              placeholder="Поиск заметок…"
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
            />
            <div className="pg-stack" style={{ gap: 6 }}>
              {filteredNotes.map((f) => {
                const isSel = activeNote?.path === f.path;
                return (
                  <div
                    key={f.path}
                    className="pg-list-row"
                    style={{
                      cursor: 'pointer',
                      padding: '8px 10px',
                      borderColor: isSel ? 'var(--pg-accent)' : undefined,
                      background: isSel ? 'var(--pg-accent-soft)' : undefined,
                    }}
                    onClick={() => onSelectNotePath(f.path)}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <FileText size={13} style={{ marginRight: 6, verticalAlign: -2, opacity: 0.7 }} />
                        {f.basename}
                      </div>
                      {f.folder && <div className="pg-hint" style={{ fontSize: 11 }}>{f.folder}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ minWidth: 0 }}>
            {!activeNote ? (
              <div className="pg-card">
                <div className="pg-hint">Создайте первую заметку или откройте локальную папку .md.</div>
              </div>
            ) : (
              <div className="pg-stack">
                <div className="pg-card pg-stack">
                  <div className="pg-between" style={{ borderBottom: '1px solid var(--pg-line-1)', paddingBottom: 12 }}>
                    <input
                      key={activeNote.path}
                      className="pg-input"
                      style={{
                        flex: 1,
                        minWidth: 180,
                        fontSize: 18,
                        fontWeight: 700,
                        background: 'transparent',
                        borderColor: 'transparent',
                        paddingLeft: 0,
                      }}
                      defaultValue={activeNote.basename}
                      onBlur={(e) => onRenameFile(activeNote.path, e.target.value)}
                    />
                    <div className="pg-row" style={{ gap: 6 }}>
                      <div className="pg-seg">
                        <button className={`pg-seg-btn ${noteViewMode === 'reading' ? 'is-active' : ''}`} onClick={() => setNoteViewMode('reading')}>
                          <Eye size={13} /> Чтение
                        </button>
                        <button className={`pg-seg-btn ${noteViewMode === 'source' ? 'is-active' : ''}`} onClick={() => setNoteViewMode('source')}>
                          <Pencil size={13} /> Редактировать
                        </button>
                        <button className={`pg-seg-btn ${noteViewMode === 'split' ? 'is-active' : ''}`} onClick={() => setNoteViewMode('split')}>
                          <Columns2 size={13} /> Сплит
                        </button>
                      </div>
                      <button
                        className="pg-btn pg-btn-ghost pg-btn-sm"
                        title="Удалить заметку"
                        onClick={() => onDeleteFile(activeNote.path)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {noteViewMode === 'reading' && (
                    <MarkdownPreview
                      content={activeNote.content}
                      files={vaultFiles}
                      fontSize={15}
                      readableLineLength={false}
                      theme={state.profile.theme}
                      onOpenWikiLink={handleOpenWikiLink}
                      onClickTag={(tag) => setNoteSearch(tag)}
                      onToggleTask={(idx) => handleToggleTask(activeNote.path, idx)}
                    />
                  )}

                  {noteViewMode === 'source' && (
                    <CodeMirrorEditor
                      value={activeNote.content}
                      onChange={(next) => onUpdateFileContent(activeNote.path, next)}
                      files={vaultFiles}
                      allTags={allTags}
                      fontSize={14.5}
                      readableLineLength={false}
                      showLineNumbers={false}
                      theme={state.profile.theme}
                      onOpenWikiLink={handleOpenWikiLink}
                    />
                  )}

                  {noteViewMode === 'split' && (
                    <div className="pg-grid">
                      <div className="pg-col-6">
                        <CodeMirrorEditor
                          value={activeNote.content}
                          onChange={(next) => onUpdateFileContent(activeNote.path, next)}
                          files={vaultFiles}
                          allTags={allTags}
                          fontSize={14}
                          readableLineLength={false}
                          showLineNumbers={false}
                          theme={state.profile.theme}
                          onOpenWikiLink={handleOpenWikiLink}
                        />
                      </div>
                      <div className="pg-col-6" style={{ maxHeight: 540, overflowY: 'auto' }}>
                        <MarkdownPreview
                          content={activeNote.content}
                          files={vaultFiles}
                          fontSize={14}
                          readableLineLength={false}
                          theme={state.profile.theme}
                          onOpenWikiLink={handleOpenWikiLink}
                          onClickTag={(tag) => setNoteSearch(tag)}
                          onToggleTask={(idx) => handleToggleTask(activeNote.path, idx)}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Native Backlinks Card */}
                <div className="pg-card">
                  <div className="pg-between" style={{ marginBottom: 8 }}>
                    <div className="pg-row" style={{ gap: 6 }}>
                      <ArrowDownLeft size={15} style={{ color: 'var(--pg-accent)' }} />
                      <strong style={{ fontSize: 13.5 }}>Обратные ссылки ({backlinks.length})</strong>
                    </div>
                    <span className="pg-hint" style={{ fontSize: 12 }}>Путь: {activeNote.path}</span>
                  </div>
                  {backlinks.length === 0 ? (
                    <div className="pg-hint">На эту заметку пока нет ссылок.</div>
                  ) : (
                    <div className="pg-row">
                      {backlinks.map((b, i) => (
                        <button
                          key={`${b.sourcePath}-${i}`}
                          className="pg-chip pg-tone-info"
                          style={{ cursor: 'pointer' }}
                          onClick={() => onSelectNotePath(b.sourcePath)}
                        >
                          {b.sourceName}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: NATIVE KAIROS CANVAS */}
      {activeSubTab === 'canvas' && (
        <div className="pg-stack">
          <div className="pg-row">
            {canvasFiles.map((cf) => (
              <button
                key={cf.path}
                className={`pg-btn pg-btn-sm ${activeCanvas?.path === cf.path ? 'pg-btn-primary' : ''}`}
                onClick={() => onSelectNotePath(cf.path)}
              >
                <LayoutDashboard size={13} /> {cf.basename}
              </button>
            ))}
          </div>
          {activeCanvas ? (
            <div style={{ height: 'calc(100vh - 250px)', minHeight: 520, display: 'flex' }}>
              <CanvasView
                content={activeCanvas.content}
                files={vaultFiles}
                onChange={(nextJson) => onUpdateFileContent(activeCanvas.path, nextJson)}
                onOpenNote={(path) => {
                  onSelectNotePath(path);
                  onChangeSubTab('notes');
                }}
              />
            </div>
          ) : (
            <div className="pg-card">
              <div className="pg-hint">Досок Canvas пока нет. Нажмите «Новая доска» сверху.</div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RESOURCES */}
      {activeSubTab === 'resources' && (
        <div className="pg-grid">
          {state.resources.map((r) => {
            const rating = r.status === 'dropped' ? null : computeResourceRating(r.scores);
            return (
              <div key={r.id} className="pg-col-6">
                <div className="pg-card pg-stack">
                  <div className="pg-between">
                    <div className="pg-row" style={{ gap: 8 }}>
                      <span className="pg-chip pg-tone-info">
                        {r.type === 'book' ? <BookOpen size={12} /> : r.type === 'movie' ? <Film size={12} /> : r.type === 'video' ? <Video size={12} /> : <BookMarked size={12} />}
                        {RES_TYPE_LABEL[r.type]}
                      </span>
                      {rating !== null && (
                        <span className="pg-chip pg-tone-ok">Оценка: {rating} / 10</span>
                      )}
                    </div>
                    <div className="pg-row" style={{ gap: 4 }}>
                      {r.url && (
                        <a href={r.url} target="_blank" rel="noreferrer" className="pg-btn pg-btn-ghost pg-btn-sm">
                          <ExternalLink size={13} />
                        </a>
                      )}
                      <button className="pg-btn pg-btn-ghost pg-btn-sm" onClick={() => onDeleteResource(r.id)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700 }}>{r.title}</div>
                    <div className="pg-hint">{[r.author, r.year].filter(Boolean).join(' · ')}</div>
                  </div>
                  {r.notes && <div className="pg-hint">{r.notes}</div>}

                  {r.seasons && r.seasons.length > 0 && (
                    <div className="pg-stack" style={{ gap: 6 }}>
                      {r.seasons.map((s, si) => (
                        <div key={s.season} className="pg-between" style={{ fontSize: 12.5 }}>
                          <span>Сезон {s.season}: {s.watched}/{s.episodes}</span>
                          <div className="pg-row" style={{ gap: 4 }}>
                            {Array.from({ length: s.episodes }, (_, ei) => (
                              <button
                                key={ei}
                                className="pg-btn pg-btn-sm"
                                style={{
                                  width: 24,
                                  height: 24,
                                  padding: 0,
                                  background: ei < s.watched ? 'var(--pg-accent)' : undefined,
                                  color: ei < s.watched ? 'var(--pg-on-accent)' : undefined,
                                }}
                                onClick={() =>
                                  onUpdateResource({
                                    ...r,
                                    seasons: r.seasons!.map((item, idx) =>
                                      idx === si ? { ...item, watched: ei + 1 } : item
                                    ),
                                  })
                                }
                              >
                                {ei + 1}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: QUOTES */}
      {activeSubTab === 'quotes' && (
        <div className="pg-grid">
          <div className="pg-col-5">
            <form
              className="pg-card pg-stack"
              onSubmit={(e) => {
                e.preventDefault();
                if (!quoteText.trim()) return;
                onAddQuote({ id: uid('qt'), text: quoteText.trim(), source: quoteSource.trim() || 'Источник не указан', created: today });
                setQuoteText('');
                setQuoteSource('');
              }}
            >
              <div className="pg-card-name">Добавить цитату</div>
              <textarea className="pg-textarea" required placeholder="Текст цитаты…" value={quoteText} onChange={(e) => setQuoteText(e.target.value)} />
              <input className="pg-input" placeholder="Автор / книга / источник" value={quoteSource} onChange={(e) => setQuoteSource(e.target.value)} />
              <button type="submit" className="pg-btn pg-btn-primary">Сохранить цитату</button>
            </form>
          </div>
          <div className="pg-col-7">
            <div className="pg-stack">
              {state.quotes.map((q) => (
                <div key={q.id} className="pg-card">
                  <div className="pg-between" style={{ alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontSize: 15, fontStyle: 'italic', lineHeight: 1.55 }}>«{q.text}»</div>
                      <div className="pg-hint" style={{ marginTop: 8 }}>
                        <Quote size={12} /> {q.source} · {q.created}
                      </div>
                    </div>
                    <button className="pg-btn pg-btn-ghost pg-btn-sm" onClick={() => onDeleteQuote(q.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showAddRes && (
        <div className="pg-modal-overlay" onClick={() => setShowAddRes(false)}>
          <form className="pg-modal" style={{ width: 640 }} onClick={(e) => e.stopPropagation()} onSubmit={saveResource}>
            <div className="pg-modal-head"><div className="pg-modal-title">Новый ресурс + анкета оценки</div></div>
            <div className="pg-modal-body pg-stack">
              <div className="pg-form-grid">
                <select className="pg-select" value={resForm.type} onChange={(e) => setResForm({ ...resForm, type: e.target.value as ResourceType })}>
                  <option value="book">Книга</option>
                  <option value="video">Видео</option>
                  <option value="movie">Кино / Сериал</option>
                  <option value="article">Статья</option>
                </select>
                {(resForm.type === 'book' || resForm.type === 'movie') && (
                  <select className="pg-select" value={resForm.subType} onChange={(e) => setResForm({ ...resForm, subType: e.target.value as typeof resForm.subType })}>
                    {resForm.type === 'book' ? (
                      <>
                        <option value="nonfiction">Познавательная</option>
                        <option value="fiction">Художественная</option>
                      </>
                    ) : (
                      <>
                        <option value="nonfiction">Фильм</option>
                        <option value="series">Сериал</option>
                      </>
                    )}
                  </select>
                )}
                <input className="pg-input pg-span-2" required placeholder="Название" value={resForm.title} onChange={(e) => setResForm({ ...resForm, title: e.target.value })} />
                <input className="pg-input" placeholder="Автор / режиссёр / канал" value={resForm.author} onChange={(e) => setResForm({ ...resForm, author: e.target.value })} />
                <input className="pg-input" placeholder="Год" value={resForm.year} onChange={(e) => setResForm({ ...resForm, year: e.target.value })} />
                <input className="pg-input pg-span-2" placeholder="Ссылка (необяз.)" value={resForm.url} onChange={(e) => setResForm({ ...resForm, url: e.target.value })} />
              </div>

              <div className="pg-stack" style={{ gap: 8 }}>
                <div className="pg-field-label">Анкета оценки (итог: {computeResourceRating(criteria.map((_, i) => resForm.scores[i] ?? 7.75)) ?? '—'} / 10)</div>
                {criteria.map((crit, idx) => (
                  <div key={crit} className="pg-between" style={{ fontSize: 12.5 }}>
                    <span>{crit}</span>
                    <div className="pg-seg">
                      {SCORE_STEPS.map((st) => (
                        <button
                          key={st.label}
                          type="button"
                          className={`pg-seg-btn ${(resForm.scores[idx] ?? 7.75) === st.value ? 'is-active' : ''}`}
                          onClick={() => {
                            const next = [...resForm.scores];
                            next[idx] = st.value;
                            setResForm({ ...resForm, scores: next });
                          }}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <textarea className="pg-textarea" placeholder="Выводы и заметки…" value={resForm.notes} onChange={(e) => setResForm({ ...resForm, notes: e.target.value })} />
            </div>
            <div className="pg-modal-foot">
              <button type="button" className="pg-btn" onClick={() => setShowAddRes(false)}>Отмена</button>
              <button type="submit" className="pg-btn pg-btn-primary">Сохранить</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ================= DICTIONARIES & SM-2 SECTION ================= */

interface DictProps {
  state: KairosState;
  today: string;
  onAddWord: (w: DictWord) => void;
  onUpdateWord: (w: DictWord) => void;
  onDeleteWord: (id: string) => void;
}

export const DictionariesSection: React.FC<DictProps> = ({
  state,
  today,
  onAddWord,
  onUpdateWord,
  onDeleteWord,
}) => {
  const langs = useMemo(
    () => Array.from(new Set(['Русский', 'Английский', ...state.words.map((w) => w.lang)])),
    [state.words]
  );
  const [lang, setLang] = useState(langs[1] ?? 'Английский');
  const [form, setForm] = useState({ word: '', translation: '', example: '' });
  const [reviewing, setReviewing] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const langWords = useMemo(() => state.words.filter((w) => w.lang === lang), [lang, state.words]);
  const dueWords = useMemo(
    () => (lang === 'Русский' ? [] : langWords.filter((w) => w.nextReview <= today)),
    [lang, langWords, today]
  );
  const currentCard = dueWords[0] ?? null;

  const gradeCard = (grade: 'again' | 'hard' | 'good' | 'easy') => {
    if (!currentCard) return;
    onUpdateWord(applySm2(currentCard, grade, today));
    setRevealed(false);
  };

  return (
    <div className="pg-stack">
      <div className="pg-card">
        <div className="pg-between">
          <div className="pg-row">
            {langs.map((l) => (
              <button
                key={l}
                className={`pg-btn pg-btn-sm ${lang === l ? 'pg-btn-primary' : ''}`}
                onClick={() => {
                  setLang(l);
                  setReviewing(false);
                  setRevealed(false);
                }}
              >
                <Languages size={14} /> {l} ({state.words.filter((w) => w.lang === l).length})
              </button>
            ))}
          </div>
          {lang !== 'Русский' && (
            <button
              className="pg-btn pg-btn-primary pg-btn-sm"
              disabled={dueWords.length === 0}
              onClick={() => {
                setReviewing((v) => !v);
                setRevealed(false);
              }}
            >
              <RotateCcw size={14} /> {reviewing ? 'К списку' : `Повторение SM-2 (${dueWords.length})`}
            </button>
          )}
        </div>
      </div>

      {reviewing && currentCard ? (
        <div className="pg-hero" style={{ textAlign: 'center', padding: '44px 28px' }}>
          <div className="pg-hint">Осталось карточек на сегодня: {dueWords.length} · EF {currentCard.ef}</div>
          <div style={{ fontSize: 32, fontWeight: 700, margin: '18px 0' }}>{currentCard.word}</div>
          {revealed ? (
            <>
              <div style={{ fontSize: 20, color: 'var(--pg-accent)', fontWeight: 600 }}>{currentCard.translation}</div>
              {currentCard.example && <div className="pg-hint pg-mt">{currentCard.example}</div>}
              <div className="pg-row" style={{ justifyContent: 'center', marginTop: 24 }}>
                <button className="pg-btn pg-btn-danger" onClick={() => gradeCard('again')}>Снова (1 дн.)</button>
                <button className="pg-btn" onClick={() => gradeCard('hard')}>Трудно</button>
                <button className="pg-btn pg-btn-primary" onClick={() => gradeCard('good')}>Хорошо</button>
                <button className="pg-btn" style={{ borderColor: 'var(--pg-ok)', color: 'var(--pg-ok)' }} onClick={() => gradeCard('easy')}>Легко</button>
              </div>
            </>
          ) : (
            <button className="pg-btn pg-btn-primary" onClick={() => setRevealed(true)}>
              Показать перевод
            </button>
          )}
        </div>
      ) : (
        <div className="pg-grid">
          <div className="pg-col-5">
            <form
              className="pg-card pg-stack"
              onSubmit={(e) => {
                e.preventDefault();
                if (!form.word.trim() || !form.translation.trim()) return;
                onAddWord({
                  id: uid('wd'),
                  lang,
                  word: form.word.trim(),
                  translation: form.translation.trim(),
                  example: form.example.trim() || undefined,
                  created: today,
                  ef: 2.5,
                  interval: 1,
                  reps: 0,
                  nextReview: today,
                });
                setForm({ word: '', translation: '', example: '' });
              }}
            >
              <div className="pg-card-name">Добавить слово ({lang})</div>
              <input className="pg-input" required placeholder="Слово / термин" value={form.word} onChange={(e) => setForm({ ...form, word: e.target.value })} />
              <input className="pg-input" required placeholder={lang === 'Русский' ? 'Значение / определение' : 'Перевод'} value={form.translation} onChange={(e) => setForm({ ...form, translation: e.target.value })} />
              <input className="pg-input" placeholder="Пример использования (необяз.)" value={form.example} onChange={(e) => setForm({ ...form, example: e.target.value })} />
              <button type="submit" className="pg-btn pg-btn-primary">Добавить в словарь</button>
            </form>
          </div>
          <div className="pg-col-7">
            <div className="pg-card">
              <div className="pg-card-head"><div className="pg-card-name">Словарь · {lang}</div></div>
              <table className="pg-table">
                <thead>
                  <tr><th>Слово</th><th>Значение / перевод</th>{lang !== 'Русский' && <th>След. повтор</th>}<th /></tr>
                </thead>
                <tbody>
                  {langWords.map((w) => (
                    <tr key={w.id}>
                      <td><strong>{w.word}</strong></td>
                      <td>
                        <div>{w.translation}</div>
                        {w.example && <div className="pg-hint" style={{ fontSize: 11.5 }}>{w.example}</div>}
                      </td>
                      {lang !== 'Русский' && <td><span className="pg-chip">{w.nextReview}</span></td>}
                      <td>
                        <button className="pg-btn pg-btn-ghost pg-btn-sm" onClick={() => onDeleteWord(w.id)}>
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
