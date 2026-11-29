import type { AppSettings, GraphSettings, VaultFile } from '../types';
import { createVaultFile } from './parser';

const STORAGE_FILES_KEY = 'obsidian_studio_files_v1';
const STORAGE_SETTINGS_KEY = 'obsidian_studio_settings_v1';
const STORAGE_BOOKMARKS_KEY = 'obsidian_studio_bookmarks_v1';
const STORAGE_GRAPH_KEY = 'obsidian_studio_graph_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  accentColor: '#7f6df2',
  fontSize: 15,
  readableLineLength: true,
  showLineNumbers: false,
  defaultViewMode: 'split',
  vaultName: 'Obsidian Studio',
};

export const DEFAULT_GRAPH_SETTINGS: GraphSettings = {
  search: '',
  showTags: false,
  showOrphans: true,
  showUnresolved: true,
  showArrows: false,
  nodeSize: 1,
  linkThickness: 1,
  textFadeThreshold: 0.75,
  centerForce: 0.08,
  repelForce: 220,
  linkForce: 0.08,
  linkDistance: 105,
  groups: [
    { id: 'g-1', query: '#проект', color: '#7f6df2' },
    { id: 'g-2', query: '#знания', color: '#e0c14c' },
    { id: 'g-3', query: '#ежедневник', color: '#38bdf8' },
  ],
};

export function loadStoredFiles(): VaultFile[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_FILES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VaultFile[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveStoredFiles(files: VaultFile[]): void {
  try {
    localStorage.setItem(STORAGE_FILES_KEY, JSON.stringify(files));
  } catch (err) {
    console.warn('Could not persist files to localStorage:', err);
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_BOOKMARKS_KEY);
    if (!raw) return ['00 - Начало работы.md', '01 - Проекты/Карта знаний.canvas'];
    return JSON.parse(raw) as string[];
  } catch {
    return ['00 - Начало работы.md'];
  }
}

export function saveBookmarks(bookmarks: string[]): void {
  try {
    localStorage.setItem(STORAGE_BOOKMARKS_KEY, JSON.stringify(bookmarks));
  } catch {
    // ignore
  }
}

export function loadGraphSettings(): GraphSettings {
  try {
    const raw = localStorage.getItem(STORAGE_GRAPH_KEY);
    if (!raw) return DEFAULT_GRAPH_SETTINGS;
    return { ...DEFAULT_GRAPH_SETTINGS, ...(JSON.parse(raw) as Partial<GraphSettings>) };
  } catch {
    return DEFAULT_GRAPH_SETTINGS;
  }
}

export function saveGraphSettings(settings: GraphSettings): void {
  try {
    localStorage.setItem(STORAGE_GRAPH_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

// --- File System Access API (Local Folder Vault) ---

interface FileSystemDirectoryHandleLike {
  name: string;
  entries(): AsyncIterableIterator<[string, FileSystemHandleLike]>;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<FileSystemDirectoryHandleLike>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileSystemFileHandleLike>;
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
}

interface FileSystemFileHandleLike {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
}

type FileSystemHandleLike =
  | (FileSystemDirectoryHandleLike & { kind: 'directory' })
  | FileSystemFileHandleLike;

export type LocalVaultHandle = FileSystemDirectoryHandleLike;

export function supportsLocalDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function pickLocalVault(): Promise<{
  handle: LocalVaultHandle;
  name: string;
  files: VaultFile[];
} | null> {
  const picker = (window as unknown as { showDirectoryPicker?: (opts?: unknown) => Promise<LocalVaultHandle> })
    .showDirectoryPicker;
  if (!picker) return null;

  const handle = await picker({ mode: 'readwrite' });
  const files: VaultFile[] = [];

  async function walk(dir: FileSystemDirectoryHandleLike, prefix: string) {
    for await (const [entryName, entry] of dir.entries()) {
      if (entryName.startsWith('.') || entryName === 'node_modules') continue;
      const rel = prefix ? `${prefix}/${entryName}` : entryName;
      if (entry.kind === 'directory') {
        await walk(entry, rel);
      } else if (entry.kind === 'file') {
        const lower = entryName.toLowerCase();
        if (lower.endsWith('.md') || lower.endsWith('.canvas')) {
          const f = await entry.getFile();
          const content = await f.text();
          const vf = createVaultFile(rel, content);
          vf.updatedAt = f.lastModified;
          files.push(vf);
        }
      }
    }
  }

  await walk(handle, '');
  return { handle, name: handle.name, files };
}

export async function writeFileToLocalVault(
  root: LocalVaultHandle,
  relPath: string,
  content: string
): Promise<void> {
  const parts = relPath.split('/').filter(Boolean);
  if (parts.length === 0) return;
  let dir = root;
  for (let i = 0; i < parts.length - 1; i++) {
    dir = await dir.getDirectoryHandle(parts[i], { create: true });
  }
  const fileHandle = await dir.getFileHandle(parts[parts.length - 1], { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function deleteFileFromLocalVault(
  root: LocalVaultHandle,
  relPath: string
): Promise<void> {
  const parts = relPath.split('/').filter(Boolean);
  if (parts.length === 0) return;
  let dir = root;
  for (let i = 0; i < parts.length - 1; i++) {
    dir = await dir.getDirectoryHandle(parts[i], { create: false });
  }
  await dir.removeEntry(parts[parts.length - 1]);
}

export function exportVaultAsJson(files: VaultFile[], vaultName: string): void {
  const blob = new Blob([JSON.stringify({ vaultName, exportedAt: new Date().toISOString(), files }, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${vaultName.toLowerCase().replace(/\s+/g, '-')}-vault.json`;
  a.click();
  URL.revokeObjectURL(url);
}
