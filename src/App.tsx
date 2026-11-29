import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  Calendar,
  Columns2,
  Eye,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  GitFork,
  Hash,
  LayoutDashboard,
  Moon,
  PanelLeft,
  PanelRight,
  Pencil,
  Plus,
  Search,
  Settings,
  SplitSquareHorizontal,
  Star,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  CommandItem,
  GraphSettings,
  HeadingItem,
  LeftSidebarTab,
  PaneState,
  RightSidebarTab,
  TabItem,
  VaultFile,
  ViewMode,
} from './types';
import {
  buildVaultIndex,
  countWordsAndChars,
  createVaultFile,
  extractHeadings,
  resolveNotePath,
} from './lib/parser';
import { createDemoVault } from './lib/demoVault';
import {
  deleteFileFromLocalVault,
  exportVaultAsJson,
  loadBookmarks,
  loadGraphSettings,
  loadSettings,
  loadStoredFiles,
  pickLocalVault,
  saveBookmarks,
  saveGraphSettings,
  saveSettings,
  saveStoredFiles,
  supportsLocalDirectoryPicker,
  writeFileToLocalVault,
  type LocalVaultHandle,
} from './lib/fileSystem';
import { FileTree } from './components/FileTree';
import { CodeMirrorEditor } from './components/CodeMirrorEditor';
import { MarkdownPreview } from './components/MarkdownPreview';
import { GraphView } from './components/GraphView';
import { CanvasView } from './components/CanvasView';
import { RightSidebar } from './components/RightSidebar';
import {
  CommandPaletteModal,
  QuickSwitcherModal,
  SettingsModal,
} from './components/Modals';

function hexToRgbString(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '127, 109, 242';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

export const App: React.FC<{ embedded?: boolean; externalTheme?: 'dark' | 'light' }> = ({
  embedded = false,
  externalTheme,
}) => {
  const [files, setFiles] = useState<VaultFile[]>(() => loadStoredFiles() ?? createDemoVault());
  const [extraFolders, setExtraFolders] = useState<string[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const base = loadSettings();
    return embedded ? { ...base, defaultViewMode: 'reading' } : base;
  });
  const [graphSettings, setGraphSettings] = useState<GraphSettings>(() => loadGraphSettings());
  const [bookmarks, setBookmarks] = useState<string[]>(() => loadBookmarks());
  const [localVaultHandle, setLocalVaultHandle] = useState<LocalVaultHandle | null>(null);

  // Sidebars
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(!embedded);
  const [leftWidth, setLeftWidth] = useState(embedded ? 220 : 258);
  const [rightWidth, setRightWidth] = useState(260);
  const [leftTab, setLeftTab] = useState<LeftSidebarTab>('files');
  const [rightTab, setRightTab] = useState<RightSidebarTab>('backlinks');
  const [searchQuery, setSearchQuery] = useState('');

  // Multi-pane workspace (supports side-by-side split like Obsidian!)
  const [panes, setPanes] = useState<PaneState[]>(() => {
    const initialFiles = loadStoredFiles() ?? createDemoVault();
    const first = initialFiles.find((f) => f.path === '00 - Начало работы.md') ?? initialFiles[0];
    const tab1: TabItem = {
      id: 'tab-welcome',
      kind: 'file',
      filePath: first?.path,
      title: first?.basename ?? 'Заметка',
      viewMode: embedded ? 'reading' : 'split',
    };
    return [
      {
        id: 'pane-main',
        tabs: first ? [tab1] : [],
        activeTabId: first ? tab1.id : null,
      },
    ];
  });
  const [focusedPaneId, setFocusedPaneId] = useState('pane-main');

  // History for back/forward
  const [history, setHistory] = useState<string[]>(['00 - Начало работы.md']);
  const [historyIdx, setHistoryIdx] = useState(0);

  // Modals & notifications
  const [showCommands, setShowCommands] = useState(false);
  const [showSwitcher, setShowSwitcher] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Scroll jump signals
  const [scrollLineSignal, setScrollLineSignal] = useState<{ line: number; nonce: number } | null>(null);
  const [scrollSlugSignal, setScrollSlugSignal] = useState<{ slug: string; nonce: number } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Sync external theme when embedded inside Kairos OS
  useEffect(() => {
    if (embedded && externalTheme && settings.theme !== externalTheme) {
      setSettings((s) => ({ ...s, theme: externalTheme }));
    }
  }, [embedded, externalTheme, settings.theme]);

  // Apply theme & accent color to document only when running standalone
  useEffect(() => {
    if (!embedded) {
      document.documentElement.setAttribute('data-theme', settings.theme);
      document.documentElement.style.setProperty('--interactive-accent', settings.accentColor);
      document.documentElement.style.setProperty('--text-accent', settings.accentColor);
      document.documentElement.style.setProperty(
        '--interactive-accent-rgb',
        hexToRgbString(settings.accentColor)
      );
    }
    saveSettings(settings);
  }, [embedded, settings]);

  useEffect(() => {
    if (!localVaultHandle) {
      saveStoredFiles(files);
    }
  }, [files, localVaultHandle]);

  useEffect(() => {
    saveBookmarks(bookmarks);
  }, [bookmarks]);

  useEffect(() => {
    saveGraphSettings(graphSettings);
  }, [graphSettings]);

  // Vault index (backlinks, outgoing, tags)
  const vaultIndex = useMemo(() => buildVaultIndex(files), [files]);
  const allTags = useMemo(
    () =>
      Array.from(vaultIndex.tagCounts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru')),
    [vaultIndex.tagCounts]
  );

  const focusedPane = panes.find((p) => p.id === focusedPaneId) ?? panes[0];
  const activeTab = focusedPane?.tabs.find((t) => t.id === focusedPane.activeTabId) ?? null;
  const activeFile =
    activeTab?.kind === 'file' && activeTab.filePath
      ? files.find((f) => f.path === activeTab.filePath) ?? null
      : null;

  const activeHeadings = useMemo(
    () => (activeFile && activeFile.type === 'md' ? extractHeadings(activeFile.content) : []),
    [activeFile]
  );
  const activeBacklinks = activeFile ? vaultIndex.backlinks.get(activeFile.path) ?? [] : [];
  const activeOutgoing = activeFile ? vaultIndex.outgoing.get(activeFile.path) ?? [] : [];
  const activeStats = useMemo(
    () => (activeFile ? countWordsAndChars(activeFile.content) : { words: 0, chars: 0 }),
    [activeFile]
  );

  // Write helper that also syncs to local disk folder if connected
  const persistLocalWrite = useCallback(
    (path: string, content: string) => {
      if (localVaultHandle) {
        writeFileToLocalVault(localVaultHandle, path, content).catch((err) => {
          console.error(err);
          showToast('Ошибка записи файла на диск');
        });
      }
    },
    [localVaultHandle, showToast]
  );

  // Open a file in a pane
  const openFile = useCallback(
    (filePath: string, opts?: { paneId?: string; pushHistory?: boolean; line?: number }) => {
      const file = files.find((f) => f.path === filePath);
      if (!file) return;
      const targetPaneId = opts?.paneId ?? focusedPaneId;

      setPanes((prev) =>
        prev.map((p) => {
          if (p.id !== targetPaneId) return p;
          const existing = p.tabs.find((t) => t.kind === 'file' && t.filePath === filePath);
          if (existing) {
            return { ...p, activeTabId: existing.id };
          }
          const newTab: TabItem = {
            id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'file',
            filePath: file.path,
            title: file.basename,
            viewMode: settings.defaultViewMode,
          };
          return {
            ...p,
            tabs: [...p.tabs, newTab],
            activeTabId: newTab.id,
          };
        })
      );
      setFocusedPaneId(targetPaneId);

      if (opts?.pushHistory !== false) {
        setHistory((h) => {
          const sliced = h.slice(0, historyIdx + 1);
          if (sliced[sliced.length - 1] === filePath) return sliced;
          return [...sliced, filePath];
        });
        setHistoryIdx((i) => i + 1);
      }

      if (opts?.line) {
        setTimeout(() => {
          setScrollLineSignal({ line: opts.line!, nonce: Date.now() });
        }, 60);
      }
    },
    [files, focusedPaneId, historyIdx, settings.defaultViewMode]
  );

  const openGraphTab = useCallback(
    (inNewSplit = false) => {
      const graphTab: TabItem = {
        id: `tab-graph-${Date.now()}`,
        kind: 'graph',
        title: 'Graph view',
        viewMode: 'reading',
      };

      if (inNewSplit && panes.length < 2) {
        const newPaneId = `pane-${Date.now()}`;
        setPanes((prev) => [
          { id: newPaneId, tabs: [graphTab], activeTabId: graphTab.id },
          ...prev,
        ]);
        setFocusedPaneId(newPaneId);
        return;
      }

      setPanes((prev) =>
        prev.map((p) => {
          if (p.id !== focusedPaneId) return p;
          const existing = p.tabs.find((t) => t.kind === 'graph');
          if (existing) return { ...p, activeTabId: existing.id };
          return { ...p, tabs: [...p.tabs, graphTab], activeTabId: graphTab.id };
        })
      );
    },
    [focusedPaneId, panes.length]
  );

  const createNote = useCallback(
    (folder = '', customName?: string, initialContent?: string) => {
      let base = (customName ?? 'Без названия').trim().replace(/[\\/:*?"<>|]/g, '');
      if (!base) base = 'Без названия';
      let candidate = folder ? `${folder}/${base}.md` : `${base}.md`;
      let n = 2;
      while (files.some((f) => f.path.toLowerCase() === candidate.toLowerCase())) {
        candidate = folder ? `${folder}/${base} ${n}.md` : `${base} ${n}.md`;
        n++;
      }
      const content = initialContent ?? `# ${base}\n\n`;
      const newFile = createVaultFile(candidate, content);
      setFiles((prev) => [...prev, newFile]);
      persistLocalWrite(newFile.path, newFile.content);

      const newTab: TabItem = {
        id: `tab-${Date.now()}`,
        kind: 'file',
        filePath: newFile.path,
        title: newFile.basename,
        viewMode: settings.defaultViewMode,
      };
      setPanes((prev) =>
        prev.map((p) =>
          p.id === focusedPaneId
            ? { ...p, tabs: [...p.tabs, newTab], activeTabId: newTab.id }
            : p
        )
      );
      showToast(`Создана заметка «${newFile.basename}»`);
    },
    [files, focusedPaneId, persistLocalWrite, settings.defaultViewMode, showToast]
  );

  const createCanvas = useCallback(
    (folder = '') => {
      const base = 'Новая доска';
      let candidate = folder ? `${folder}/${base}.canvas` : `${base}.canvas`;
      let n = 2;
      while (files.some((f) => f.path.toLowerCase() === candidate.toLowerCase())) {
        candidate = folder ? `${folder}/${base} ${n}.canvas` : `${base} ${n}.canvas`;
        n++;
      }
      const initial = JSON.stringify(
        {
          nodes: [
            {
              id: `card-${Date.now()}`,
              type: 'text',
              x: -130,
              y: -70,
              width: 260,
              height: 140,
              color: '6',
              text: '### Новая доска Canvas\n\nДвойной клик по фону добавит карточку.',
            },
          ],
          edges: [],
        },
        null,
        2
      );
      const newFile = createVaultFile(candidate, initial);
      setFiles((prev) => [...prev, newFile]);
      persistLocalWrite(newFile.path, newFile.content);

      const newTab: TabItem = {
        id: `tab-${Date.now()}`,
        kind: 'file',
        filePath: newFile.path,
        title: newFile.basename,
        viewMode: 'reading',
      };
      setPanes((prev) =>
        prev.map((p) =>
          p.id === focusedPaneId
            ? { ...p, tabs: [...p.tabs, newTab], activeTabId: newTab.id }
            : p
        )
      );
      showToast(`Создана доска «${newFile.basename}»`);
    },
    [files, focusedPaneId, persistLocalWrite, showToast]
  );

  const createFolder = useCallback(
    (parent = '') => {
      const name = window.prompt('Название новой папки:');
      if (!name || !name.trim()) return;
      const clean = name.trim().replace(/[\\/:*?"<>|]/g, '');
      const full = parent ? `${parent}/${clean}` : clean;
      setExtraFolders((prev) => (prev.includes(full) ? prev : [...prev, full]));
      showToast(`Создана папка «${clean}»`);
    },
    [showToast]
  );

  const openDailyNote = useCallback(() => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const existing = resolveNotePath(dateStr, files);
    if (existing) {
      openFile(existing.path);
    } else {
      createNote(
        '03 - Ежедневные заметки',
        dateStr,
        `# Ежедневная заметка — ${dateStr}\n\n## Задачи\n\n- [ ] \n\n## Мысли дня\n\n\n#ежедневник\n`
      );
    }
  }, [createNote, files, openFile]);

  const openOrCreateWikiLink = useCallback(
    (target: string) => {
      const found = resolveNotePath(target, files);
      if (found) {
        openFile(found.path);
      } else {
        createNote('', target);
      }
    },
    [createNote, files, openFile]
  );

  const updateFileContent = useCallback(
    (path: string, nextContent: string) => {
      setFiles((prev) =>
        prev.map((f) => (f.path === path ? { ...f, content: nextContent, updatedAt: Date.now() } : f))
      );
      persistLocalWrite(path, nextContent);
    },
    [persistLocalWrite]
  );

  const renameFile = useCallback(
    (oldPath: string, newBaseName: string) => {
      const file = files.find((f) => f.path === oldPath);
      if (!file) return;
      const clean = newBaseName.trim().replace(/[\\/:*?"<>|]/g, '');
      if (!clean || clean === file.basename) return;
      const ext = file.type === 'canvas' ? '.canvas' : '.md';
      const newPath = file.folder ? `${file.folder}/${clean}${ext}` : `${clean}${ext}`;
      if (files.some((f) => f.path.toLowerCase() === newPath.toLowerCase())) {
        showToast('Файл с таким именем уже существует');
        return;
      }

      const updated = createVaultFile(newPath, file.content);
      setFiles((prev) => prev.map((f) => (f.path === oldPath ? updated : f)));
      setPanes((prev) =>
        prev.map((p) => ({
          ...p,
          tabs: p.tabs.map((t) =>
            t.filePath === oldPath ? { ...t, filePath: newPath, title: updated.basename } : t
          ),
        }))
      );
      setBookmarks((prev) => prev.map((b) => (b === oldPath ? newPath : b)));

      if (localVaultHandle) {
        writeFileToLocalVault(localVaultHandle, newPath, file.content)
          .then(() => deleteFileFromLocalVault(localVaultHandle, oldPath))
          .catch(() => showToast('Не удалось переименовать файл на диске'));
      }
    },
    [files, localVaultHandle, showToast]
  );

  const moveFile = useCallback(
    (sourcePath: string, targetFolder: string) => {
      const file = files.find((f) => f.path === sourcePath);
      if (!file || file.folder === targetFolder) return;
      const newPath = targetFolder ? `${targetFolder}/${file.name}` : file.name;
      if (files.some((f) => f.path.toLowerCase() === newPath.toLowerCase())) return;
      const updated = createVaultFile(newPath, file.content);
      setFiles((prev) => prev.map((f) => (f.path === sourcePath ? updated : f)));
      setPanes((prev) =>
        prev.map((p) => ({
          ...p,
          tabs: p.tabs.map((t) => (t.filePath === sourcePath ? { ...t, filePath: newPath } : t)),
        }))
      );
      setBookmarks((prev) => prev.map((b) => (b === sourcePath ? newPath : b)));
      if (localVaultHandle) {
        writeFileToLocalVault(localVaultHandle, newPath, file.content)
          .then(() => deleteFileFromLocalVault(localVaultHandle, sourcePath))
          .catch(() => {});
      }
      showToast(`Перемещено в ${targetFolder || 'корень'}`);
    },
    [files, localVaultHandle, showToast]
  );

  const deleteFile = useCallback(
    (path: string) => {
      const file = files.find((f) => f.path === path);
      if (!file) return;
      if (!window.confirm(`Удалить «${file.name}»?`)) return;
      setFiles((prev) => prev.filter((f) => f.path !== path));
      setBookmarks((prev) => prev.filter((b) => b !== path));
      setPanes((prev) =>
        prev.map((p) => {
          const remaining = p.tabs.filter((t) => t.filePath !== path);
          const nextActive =
            p.activeTabId && remaining.some((t) => t.id === p.activeTabId)
              ? p.activeTabId
              : remaining[remaining.length - 1]?.id ?? null;
          return { ...p, tabs: remaining, activeTabId: nextActive };
        })
      );
      if (localVaultHandle) {
        deleteFileFromLocalVault(localVaultHandle, path).catch(() => {});
      }
    },
    [files, localVaultHandle]
  );

  // Split pane management
  const splitActivePane = useCallback(() => {
    if (panes.length >= 2) {
      // Collapse back to single pane if already split (keep the note pane if present)
      const notePane = panes.find((p) => p.tabs.some((t) => t.kind === 'file')) ?? panes[0];
      setPanes([notePane]);
      setFocusedPaneId(notePane.id);
      return;
    }
    const newPaneId = `pane-${Date.now()}`;
    const graphTab: TabItem = {
      id: `tab-graph-${Date.now()}`,
      kind: 'graph',
      title: 'Graph view',
      viewMode: 'reading',
    };
    setPanes((prev) => [
      { id: newPaneId, tabs: [graphTab], activeTabId: graphTab.id },
      ...prev.map((p) => ({
        ...p,
        tabs: p.tabs.map((t) => (t.viewMode === 'split' ? { ...t, viewMode: 'reading' as ViewMode } : t)),
      })),
    ]);
    setFocusedPaneId(newPaneId);
  }, [panes]);

  const closeTab = (paneId: string, tabId: string) => {
    setPanes((prev) =>
      prev.map((p) => {
        if (p.id !== paneId) return p;
        const idx = p.tabs.findIndex((t) => t.id === tabId);
        const nextTabs = p.tabs.filter((t) => t.id !== tabId);
        let nextActive = p.activeTabId;
        if (p.activeTabId === tabId) {
          nextActive = nextTabs[Math.min(idx, nextTabs.length - 1)]?.id ?? null;
        }
        return { ...p, tabs: nextTabs, activeTabId: nextActive };
      })
    );
  };

  const setTabViewMode = (paneId: string, tabId: string, mode: ViewMode) => {
    setPanes((prev) =>
      prev.map((p) =>
        p.id === paneId
          ? { ...p, tabs: p.tabs.map((t) => (t.id === tabId ? { ...t, viewMode: mode } : t)) }
          : p
      )
    );
  };

  // Toggle task checkbox inside Markdown source
  const handleToggleTask = (filePath: string, taskIndex: number) => {
    const file = files.find((f) => f.path === filePath);
    if (!file) return;
    let count = 0;
    const next = file.content.replace(/^(\s*[-*+]\s+\[)([ xX])(\])/gm, (m, pre, mark, post) => {
      if (count++ === taskIndex) {
        return `${pre}${mark === ' ' ? 'x' : ' '}${post}`;
      }
      return m;
    });
    updateFileContent(filePath, next);
  };

  // Open local disk folder via File System Access API
  const handleOpenLocalFolder = useCallback(async () => {
    if (!supportsLocalDirectoryPicker()) {
      showToast('Ваш браузер не поддерживает File System Access API (используйте Chrome / Edge)');
      return;
    }
    try {
      const res = await pickLocalVault();
      if (!res) return;
      setLocalVaultHandle(res.handle);
      setSettings((s) => ({ ...s, vaultName: res.name }));
      setFiles(res.files);
      setExtraFolders([]);
      const first = res.files[0];
      const tab: TabItem | null = first
        ? {
            id: `tab-${Date.now()}`,
            kind: 'file',
            filePath: first.path,
            title: first.basename,
            viewMode: settings.defaultViewMode,
          }
        : null;
      setPanes([{ id: 'pane-main', tabs: tab ? [tab] : [], activeTabId: tab?.id ?? null }]);
      setFocusedPaneId('pane-main');
      showToast(`Открыта локальная папка «${res.name}» (${res.files.length} файлов)`);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        showToast('Не удалось открыть локальную папку');
      }
    }
  }, [settings.defaultViewMode, showToast]);

  const handleResetDemo = useCallback(() => {
    const demo = createDemoVault();
    setLocalVaultHandle(null);
    setFiles(demo);
    setExtraFolders([]);
    setSettings((s) => ({ ...s, vaultName: 'Obsidian Studio' }));
    const first = demo[0];
    const tab: TabItem = {
      id: `tab-${Date.now()}`,
      kind: 'file',
      filePath: first.path,
      title: first.basename,
      viewMode: 'split',
    };
    setPanes([{ id: 'pane-main', tabs: [tab], activeTabId: tab.id }]);
    setFocusedPaneId('pane-main');
    showToast('Восстановлена демонстрационная база знаний');
  }, [showToast]);

  // History navigation
  const canGoBack = historyIdx > 0;
  const canGoForward = historyIdx < history.length - 1;
  const goBack = () => {
    if (!canGoBack) return;
    const nextIdx = historyIdx - 1;
    setHistoryIdx(nextIdx);
    openFile(history[nextIdx], { pushHistory: false });
  };
  const goForward = () => {
    if (!canGoForward) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    openFile(history[nextIdx], { pushHistory: false });
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setShowSwitcher(false);
        setShowSettings(false);
        setShowCommands((v) => !v);
      } else if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setShowCommands(false);
        setShowSettings(false);
        setShowSwitcher((v) => !v);
      } else if (mod && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        if (focusedPane && activeTab && activeTab.kind === 'file') {
          const nextMode: ViewMode =
            activeTab.viewMode === 'reading'
              ? 'source'
              : activeTab.viewMode === 'source'
              ? 'split'
              : 'reading';
          setTabViewMode(focusedPane.id, activeTab.id, nextMode);
        }
      } else if (mod && e.key === '\\') {
        e.preventDefault();
        setLeftOpen((v) => !v);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setLeftOpen(true);
        setLeftTab('search');
      } else if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        openGraphTab();
      } else if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createNote('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, createNote, focusedPane, openGraphTab]);

  // Resizable sidebars
  const resizingRef = useRef<'left' | 'right' | null>(null);
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (resizingRef.current === 'left') {
        setLeftWidth(Math.max(180, Math.min(440, e.clientX - 42)));
      } else if (resizingRef.current === 'right') {
        setRightWidth(Math.max(200, Math.min(460, window.innerWidth - e.clientX)));
      }
    };
    const onUp = () => {
      resizingRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  // Full-text search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ file: VaultFile; matches: Array<{ line: number; text: string }> }> = [];
    for (const f of files) {
      if (f.type !== 'md') continue;
      const matches: Array<{ line: number; text: string }> = [];
      const lines = f.content.split('\n');
      lines.forEach((line, idx) => {
        if (line.toLowerCase().includes(q)) {
          matches.push({ line: idx + 1, text: line.trim() });
        }
      });
      if (matches.length > 0 || f.basename.toLowerCase().includes(q)) {
        results.push({ file: f, matches: matches.slice(0, 6) });
      }
    }
    return results;
  }, [files, searchQuery]);

  // Command palette entries
  const commands: CommandItem[] = useMemo(
    () => [
      {
        id: 'new-note',
        category: 'Файлы',
        name: 'Создать новую заметку',
        shortcut: 'Alt+N',
        action: () => createNote(''),
      },
      {
        id: 'new-canvas',
        category: 'Canvas',
        name: 'Создать бесконечную доску Canvas',
        action: () => createCanvas(''),
      },
      {
        id: 'new-folder',
        category: 'Файлы',
        name: 'Создать новую папку',
        action: () => createFolder(''),
      },
      {
        id: 'daily-note',
        category: 'Ежедневник',
        name: 'Открыть сегодняшнюю ежедневную заметку',
        action: openDailyNote,
      },
      {
        id: 'open-graph',
        category: 'Граф',
        name: 'Открыть глобальный граф связей',
        shortcut: 'Ctrl+G',
        action: () => openGraphTab(false),
      },
      {
        id: 'split-graph',
        category: 'Граф',
        name: 'Открыть граф рядом с заметкой (Split)',
        action: () => openGraphTab(true),
      },
      {
        id: 'quick-switcher',
        category: 'Навигация',
        name: 'Быстрое переключение заметок',
        shortcut: 'Ctrl+O',
        action: () => setShowSwitcher(true),
      },
      {
        id: 'toggle-theme',
        category: 'Интерфейс',
        name: settings.theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему',
        action: () =>
          setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' })),
      },
      {
        id: 'toggle-left',
        category: 'Интерфейс',
        name: 'Скрыть / показать левую панель',
        shortcut: 'Ctrl+\\',
        action: () => setLeftOpen((v) => !v),
      },
      {
        id: 'toggle-right',
        category: 'Интерфейс',
        name: 'Скрыть / показать правую панель',
        action: () => setRightOpen((v) => !v),
      },
      {
        id: 'search',
        category: 'Поиск',
        name: 'Поиск по всему хранилищу',
        shortcut: 'Ctrl+Shift+F',
        action: () => {
          setLeftOpen(true);
          setLeftTab('search');
        },
      },
      {
        id: 'open-local',
        category: 'Хранилище',
        name: 'Открыть локальную папку (.md) с диска',
        action: handleOpenLocalFolder,
      },
      {
        id: 'export-vault',
        category: 'Хранилище',
        name: 'Экспортировать хранилище в JSON',
        action: () => exportVaultAsJson(files, settings.vaultName),
      },
      {
        id: 'settings',
        category: 'Приложение',
        name: 'Открыть настройки',
        action: () => setShowSettings(true),
      },
    ],
    [
      createCanvas,
      createFolder,
      createNote,
      files,
      handleOpenLocalFolder,
      openDailyNote,
      openGraphTab,
      settings.theme,
      settings.vaultName,
    ]
  );

  const toggleBookmark = (path: string) => {
    setBookmarks((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  };

  const handleClickTag = (tag: string) => {
    setLeftOpen(true);
    setLeftTab('search');
    setSearchQuery(tag);
  };

  const handleScrollToHeading = (heading: HeadingItem) => {
    setScrollLineSignal({ line: heading.line, nonce: Date.now() });
    setScrollSlugSignal({ slug: heading.slug, nonce: Date.now() });
  };

  const highlightSearchText = (text: string, q: string) => {
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark>{text.slice(idx, idx + q.length)}</mark>
        {text.slice(idx + q.length)}
      </>
    );
  };

  return (
    <div className="obs-app">
      {/* Top Bar: Back/Forward + Active Pane Tabs + Vault pill + Right Controls */}
      <header className="obs-topbar">
        <div className="obs-topbar-nav">
          <button
            className="obs-icon-btn"
            title="Левая панель (Ctrl+\)"
            onClick={() => setLeftOpen((v) => !v)}
          >
            <PanelLeft size={16} />
          </button>
          <button className="obs-icon-btn" title="Назад" disabled={!canGoBack} onClick={goBack}>
            <ArrowLeft size={15} />
          </button>
          <button className="obs-icon-btn" title="Вперёд" disabled={!canGoForward} onClick={goForward}>
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="obs-topbar-tabs">
          {focusedPane?.tabs.map((tab) => {
            const isActive = tab.id === focusedPane.activeTabId;
            return (
              <div
                key={tab.id}
                className={`obs-tab ${isActive ? 'is-active' : ''}`}
                onClick={() =>
                  setPanes((prev) =>
                    prev.map((p) => (p.id === focusedPane.id ? { ...p, activeTabId: tab.id } : p))
                  )
                }
              >
                {tab.kind === 'graph' ? (
                  <GitFork size={13} style={{ flexShrink: 0, color: 'var(--text-accent)' }} />
                ) : tab.filePath?.endsWith('.canvas') ? (
                  <LayoutDashboard size={13} style={{ flexShrink: 0, color: 'var(--text-accent)' }} />
                ) : (
                  <FileText size={13} style={{ flexShrink: 0, opacity: 0.7 }} />
                )}
                <span className="obs-tab-title">{tab.title}</span>
                <button
                  className="obs-tab-close"
                  title="Закрыть вкладку"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(focusedPane.id, tab.id);
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            );
          })}
          <button
            className="obs-icon-btn"
            style={{ alignSelf: 'center', marginLeft: 2 }}
            title="Новая заметка (Alt+N)"
            onClick={() => createNote('')}
          >
            <Plus size={15} />
          </button>
        </div>

        <div className="obs-topbar-actions">
          <button
            className="obs-vault-pill"
            title="Нажмите, чтобы подключить локальную папку с диска"
            onClick={handleOpenLocalFolder}
          >
            <span className={`obs-vault-dot ${localVaultHandle ? '' : 'is-browser'}`} />
            <span>{localVaultHandle ? `Диск: ${settings.vaultName}` : settings.vaultName}</span>
          </button>
          <button
            className={`obs-icon-btn ${panes.length > 1 ? 'is-active' : ''}`}
            title={panes.length > 1 ? 'Закрыть разделённую панель' : 'Открыть граф рядом с заметкой'}
            onClick={splitActivePane}
          >
            <SplitSquareHorizontal size={16} />
          </button>
          <button
            className="obs-icon-btn"
            title={settings.theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
            onClick={() =>
              setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))
            }
          >
            {settings.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <button
            className="obs-icon-btn"
            title="Правая панель"
            onClick={() => setRightOpen((v) => !v)}
          >
            <PanelRight size={16} />
          </button>
        </div>
      </header>

      {/* Main Body */}
      <div className="obs-body">
        {/* Far-Left Ribbon */}
        <aside className="obs-ribbon">
          <div className="obs-ribbon-group">
            <button
              className="obs-icon-btn"
              title="Быстрое переключение (Ctrl+O)"
              onClick={() => setShowSwitcher(true)}
            >
              <Search size={17} />
            </button>
            <button
              className="obs-icon-btn"
              title="Граф связей (Ctrl+G)"
              onClick={() => openGraphTab(false)}
            >
              <GitFork size={17} />
            </button>
            <button
              className="obs-icon-btn"
              title="Новая доска Canvas"
              onClick={() => createCanvas('')}
            >
              <LayoutDashboard size={17} />
            </button>
            <button
              className="obs-icon-btn"
              title="Ежедневная заметка"
              onClick={openDailyNote}
            >
              <Calendar size={17} />
            </button>
            <button
              className="obs-icon-btn"
              title="Палитра команд (Ctrl+P)"
              onClick={() => setShowCommands(true)}
            >
              <Terminal size={17} />
            </button>
            <button
              className="obs-icon-btn"
              title="Новая заметка (Alt+N)"
              onClick={() => createNote('')}
            >
              <FilePlus size={17} />
            </button>
          </div>

          <div className="obs-ribbon-group">
            <button
              className="obs-icon-btn"
              title="Открыть локальную папку (.md)"
              onClick={handleOpenLocalFolder}
            >
              <FolderOpen size={17} />
            </button>
            <button
              className="obs-icon-btn"
              title="Настройки"
              onClick={() => setShowSettings(true)}
            >
              <Settings size={17} />
            </button>
          </div>
        </aside>

        {/* Left Collapsible Sidebar */}
        {leftOpen && (
          <>
            <aside className="obs-sidebar obs-sidebar-left" style={{ width: leftWidth }}>
              <div className="obs-sidebar-tabs">
                <button
                  className={`obs-icon-btn ${leftTab === 'files' ? 'is-active' : ''}`}
                  title="Файлы"
                  onClick={() => setLeftTab('files')}
                >
                  <Folder size={16} />
                </button>
                <button
                  className={`obs-icon-btn ${leftTab === 'search' ? 'is-active' : ''}`}
                  title="Поиск (Ctrl+Shift+F)"
                  onClick={() => setLeftTab('search')}
                >
                  <Search size={16} />
                </button>
                <button
                  className={`obs-icon-btn ${leftTab === 'tags' ? 'is-active' : ''}`}
                  title="Теги"
                  onClick={() => setLeftTab('tags')}
                >
                  <Hash size={16} />
                </button>
                <button
                  className={`obs-icon-btn ${leftTab === 'bookmarks' ? 'is-active' : ''}`}
                  title="Закладки"
                  onClick={() => setLeftTab('bookmarks')}
                >
                  <Bookmark size={16} />
                </button>
              </div>

              <div className="obs-sidebar-content">
                {leftTab === 'files' && (
                  <FileTree
                    vaultName={settings.vaultName}
                    files={files}
                    activeFilePath={activeFile?.path ?? null}
                    extraFolders={extraFolders}
                    onSelectFile={(path) => openFile(path)}
                    onCreateNote={(folder) => createNote(folder)}
                    onCreateCanvas={(folder) => createCanvas(folder)}
                    onCreateFolder={(parent) => createFolder(parent)}
                    onRenameFile={renameFile}
                    onDeleteFile={deleteFile}
                    onMoveFile={moveFile}
                  />
                )}

                {leftTab === 'search' && (
                  <div className="obs-panel-pad">
                    <div className="obs-search-input-wrap">
                      <input
                        className="obs-search-input"
                        autoFocus
                        placeholder="Поиск по заметкам и #тегам…"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                      {searchQuery && (
                        <button className="obs-search-clear" onClick={() => setSearchQuery('')}>
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    {searchQuery.trim() === '' ? (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Введите слово, фразу или #тег для мгновенного поиска по всему хранилищу.
                      </div>
                    ) : searchResults.length === 0 ? (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Совпадений не найдено.
                      </div>
                    ) : (
                      searchResults.map(({ file, matches }) => (
                        <div key={file.path} className="obs-search-group">
                          <div
                            className="obs-search-group-header"
                            onClick={() => openFile(file.path)}
                          >
                            <span>{file.basename}</span>
                            <span className="obs-count-pill">{matches.length || 1}</span>
                          </div>
                          {matches.map((m, idx) => (
                            <div
                              key={idx}
                              className="obs-search-match"
                              onClick={() => openFile(file.path, { line: m.line })}
                            >
                              {highlightSearchText(m.text, searchQuery.trim())}
                            </div>
                          ))}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {leftTab === 'tags' && (
                  <div className="obs-panel-pad">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12.5 }}>Все теги</strong>
                      <span className="obs-count-pill">{allTags.length}</span>
                    </div>
                    {allTags.map(([tag, count]) => (
                      <div
                        key={tag}
                        className="obs-tree-item"
                        onClick={() => handleClickTag(tag)}
                      >
                        <Hash size={13} style={{ color: 'var(--text-accent)', flexShrink: 0 }} />
                        <span className="obs-tree-label">{tag.slice(1)}</span>
                        <span className="obs-count-pill">{count}</span>
                      </div>
                    ))}
                  </div>
                )}

                {leftTab === 'bookmarks' && (
                  <div className="obs-panel-pad">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12.5 }}>Закладки</strong>
                      <span className="obs-count-pill">{bookmarks.length}</span>
                    </div>
                    {bookmarks.length === 0 ? (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Нажмите на звёздочку в шапке заметки, чтобы добавить её сюда.
                      </div>
                    ) : (
                      bookmarks.map((bPath) => {
                        const file = files.find((f) => f.path === bPath);
                        if (!file) return null;
                        return (
                          <div
                            key={bPath}
                            className={`obs-tree-item ${activeFile?.path === bPath ? 'is-active' : ''}`}
                            onClick={() => openFile(bPath)}
                          >
                            <Star size={13} style={{ color: '#e0c14c', flexShrink: 0 }} />
                            <span className="obs-tree-label">{file.basename}</span>
                            <button
                              className="obs-tree-mini-btn"
                              title="Убрать из закладок"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleBookmark(bPath);
                              }}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </aside>
            <div
              className="obs-resizer"
              onMouseDown={() => {
                resizingRef.current = 'left';
              }}
            />
          </>
        )}

        {/* Main Workspace (1 or 2 Panes) */}
        <main className="obs-workspace">
          {panes.map((pane) => {
            const tab = pane.tabs.find((t) => t.id === pane.activeTabId) ?? null;
            const file =
              tab?.kind === 'file' && tab.filePath
                ? files.find((f) => f.path === tab.filePath) ?? null
                : null;
            const isFocused = pane.id === focusedPaneId;
            const isBookmarked = file ? bookmarks.includes(file.path) : false;

            return (
              <section
                key={pane.id}
                className={`obs-pane ${isFocused ? 'is-focused' : ''}`}
                onMouseDown={() => setFocusedPaneId(pane.id)}
              >
                {/* Pane Header with Obsidian's signature active purple underline */}
                <div className="obs-pane-header">
                  {tab?.kind === 'graph' ? (
                    <>
                      <GitFork size={15} style={{ color: 'var(--text-accent)', flexShrink: 0 }} />
                      <div className="obs-pane-title-static">Graph view</div>
                    </>
                  ) : file ? (
                    <>
                      {file.type === 'canvas' ? (
                        <LayoutDashboard
                          size={15}
                          style={{ color: 'var(--text-accent)', flexShrink: 0 }}
                        />
                      ) : (
                        <FileText size={15} style={{ opacity: 0.7, flexShrink: 0 }} />
                      )}
                      <input
                        className="obs-pane-title-input"
                        key={file.path}
                        defaultValue={file.basename}
                        onBlur={(e) => renameFile(file.path, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                        }}
                      />
                    </>
                  ) : (
                    <div className="obs-pane-title-static">Нет открытой заметки</div>
                  )}

                  <div className="obs-pane-controls">
                    {file && file.type === 'md' && tab && (
                      <>
                        <div className="obs-mode-segmented">
                          <button
                            className={`obs-mode-btn ${tab.viewMode === 'source' ? 'is-active' : ''}`}
                            title="Режим редактирования (CodeMirror 6)"
                            onClick={() => setTabViewMode(pane.id, tab.id, 'source')}
                          >
                            <Pencil size={12} />
                            <span>Код</span>
                          </button>
                          <button
                            className={`obs-mode-btn ${tab.viewMode === 'split' ? 'is-active' : ''}`}
                            title="Разделённый экран (Редактор + Превью)"
                            onClick={() => setTabViewMode(pane.id, tab.id, 'split')}
                          >
                            <Columns2 size={12} />
                            <span>Сплит</span>
                          </button>
                          <button
                            className={`obs-mode-btn ${tab.viewMode === 'reading' ? 'is-active' : ''}`}
                            title="Режим чтения (Ctrl+E)"
                            onClick={() => setTabViewMode(pane.id, tab.id, 'reading')}
                          >
                            <Eye size={12} />
                            <span>Чтение</span>
                          </button>
                        </div>

                        <button
                          className={`obs-icon-btn ${isBookmarked ? 'is-active' : ''}`}
                          title={isBookmarked ? 'Убрать из закладок' : 'Добавить в закладки'}
                          onClick={() => toggleBookmark(file.path)}
                        >
                          <Star size={15} fill={isBookmarked ? 'currentColor' : 'none'} />
                        </button>
                      </>
                    )}

                    {panes.length > 1 && (
                      <button
                        className="obs-icon-btn"
                        title="Закрыть панель"
                        onClick={() => {
                          const remaining = panes.filter((p) => p.id !== pane.id);
                          setPanes(remaining);
                          setFocusedPaneId(remaining[0].id);
                        }}
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Pane Body */}
                <div className="obs-pane-body">
                  {tab?.kind === 'graph' ? (
                    <GraphView
                      files={files}
                      settings={graphSettings}
                      onUpdateSettings={setGraphSettings}
                      onOpenNote={(path) => {
                        // If split, open note in the OTHER pane just like Obsidian!
                        const otherPane = panes.find((p) => p.id !== pane.id);
                        openFile(path, { paneId: otherPane?.id ?? pane.id });
                      }}
                      onCreateAndOpen={(name) => openOrCreateWikiLink(name)}
                      theme={settings.theme}
                    />
                  ) : file ? (
                    file.type === 'canvas' ? (
                      <CanvasView
                        content={file.content}
                        files={files}
                        onChange={(nextJson) => updateFileContent(file.path, nextJson)}
                        onOpenNote={(path) => openFile(path)}
                      />
                    ) : tab?.viewMode === 'source' ? (
                      <CodeMirrorEditor
                        value={file.content}
                        onChange={(next) => updateFileContent(file.path, next)}
                        files={files}
                        allTags={allTags.map(([tag]) => tag)}
                        fontSize={settings.fontSize}
                        readableLineLength={settings.readableLineLength}
                        showLineNumbers={settings.showLineNumbers}
                        theme={settings.theme}
                        scrollToLine={isFocused ? scrollLineSignal : null}
                        onOpenWikiLink={openOrCreateWikiLink}
                      />
                    ) : tab?.viewMode === 'reading' ? (
                      <MarkdownPreview
                        content={file.content}
                        files={files}
                        fontSize={settings.fontSize}
                        readableLineLength={settings.readableLineLength}
                        theme={settings.theme}
                        scrollToSlug={isFocused ? scrollSlugSignal : null}
                        onOpenWikiLink={openOrCreateWikiLink}
                        onClickTag={handleClickTag}
                        onToggleTask={(idx) => handleToggleTask(file.path, idx)}
                      />
                    ) : (
                      <div className="obs-note-split">
                        <div className="obs-note-half">
                          <CodeMirrorEditor
                            value={file.content}
                            onChange={(next) => updateFileContent(file.path, next)}
                            files={files}
                            allTags={allTags.map(([tag]) => tag)}
                            fontSize={settings.fontSize}
                            readableLineLength={false}
                            showLineNumbers={settings.showLineNumbers}
                            theme={settings.theme}
                            scrollToLine={isFocused ? scrollLineSignal : null}
                            onOpenWikiLink={openOrCreateWikiLink}
                          />
                        </div>
                        <div className="obs-note-half">
                          <MarkdownPreview
                            content={file.content}
                            files={files}
                            fontSize={settings.fontSize}
                            readableLineLength={false}
                            theme={settings.theme}
                            scrollToSlug={isFocused ? scrollSlugSignal : null}
                            onOpenWikiLink={openOrCreateWikiLink}
                            onClickTag={handleClickTag}
                            onToggleTask={(idx) => handleToggleTask(file.path, idx)}
                          />
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="obs-empty-state">
                      <BookOpen size={36} style={{ opacity: 0.4 }} />
                      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-normal)' }}>
                        Нет открытых заметок
                      </div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                        <button className="obs-btn-primary" onClick={() => createNote('')}>
                          Новая заметка
                        </button>
                        <button className="obs-btn-secondary" onClick={() => setShowSwitcher(true)}>
                          Быстрый переход (Ctrl+O)
                        </button>
                        <button className="obs-btn-secondary" onClick={() => openGraphTab(false)}>
                          Граф связей
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </main>

        {/* Right Collapsible Sidebar */}
        {rightOpen && (
          <>
            <div
              className="obs-resizer"
              onMouseDown={() => {
                resizingRef.current = 'right';
              }}
            />
            <aside className="obs-sidebar obs-sidebar-right" style={{ width: rightWidth }}>
              <RightSidebar
                activeTab={rightTab}
                onSelectTab={setRightTab}
                activeFile={activeFile}
                files={files}
                backlinks={activeBacklinks}
                outgoing={activeOutgoing}
                headings={activeHeadings}
                graphSettings={graphSettings}
                onUpdateGraphSettings={setGraphSettings}
                onOpenNoteByPath={(path, line) => openFile(path, { line })}
                onOpenOrCreateNote={openOrCreateWikiLink}
                onScrollToHeading={handleScrollToHeading}
                theme={settings.theme}
              />
            </aside>
          </>
        )}
      </div>

      {/* Bottom Status Bar (matching Obsidian dark.png / light.png) */}
      <footer className="obs-statusbar">
        <div className="obs-statusbar-group">
          <span>{localVaultHandle ? 'Локальная папка подключена' : 'Автосохранение в браузере'}</span>
          {activeFile && <span>{activeFile.path}</span>}
        </div>
        <div className="obs-statusbar-group">
          <span>{activeBacklinks.length} backlinks</span>
          <span>{activeStats.words} words</span>
          <span>{activeStats.chars} characters</span>
        </div>
      </footer>

      {/* Modals */}
      {showCommands && (
        <CommandPaletteModal commands={commands} onClose={() => setShowCommands(false)} />
      )}
      {showSwitcher && (
        <QuickSwitcherModal
          files={files}
          onOpenFile={(path) => openFile(path)}
          onCreateNote={(name) => createNote('', name)}
          onClose={() => setShowSwitcher(false)}
        />
      )}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onUpdate={setSettings}
          isLocalVault={!!localVaultHandle}
          onOpenLocalFolder={handleOpenLocalFolder}
          onExportVault={() => exportVaultAsJson(files, settings.vaultName)}
          onResetDemo={handleResetDemo}
          onClose={() => setShowSettings(false)}
        />
      )}

      {toast && <div className="obs-toast">{toast}</div>}
    </div>
  );
};

export default App;
