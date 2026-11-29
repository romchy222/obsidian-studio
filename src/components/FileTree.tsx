import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  Edit3,
  FilePlus,
  FileText,
  FolderPlus,
  LayoutDashboard,
  Trash2,
} from 'lucide-react';
import type { VaultFile } from '../types';

interface FolderNode {
  name: string;
  path: string;
  folders: FolderNode[];
  files: VaultFile[];
}

interface FileTreeProps {
  vaultName: string;
  files: VaultFile[];
  activeFilePath: string | null;
  extraFolders: string[];
  onSelectFile: (path: string) => void;
  onCreateNote: (folder?: string) => void;
  onCreateCanvas: (folder?: string) => void;
  onCreateFolder: (parentFolder?: string) => void;
  onRenameFile: (oldPath: string, newBaseName: string) => void;
  onDeleteFile: (path: string) => void;
  onMoveFile: (sourcePath: string, targetFolder: string) => void;
}

export const FileTree: React.FC<FileTreeProps> = ({
  vaultName,
  files,
  activeFilePath,
  extraFolders,
  onSelectFile,
  onCreateNote,
  onCreateCanvas,
  onCreateFolder,
  onRenameFile,
  onDeleteFile,
  onMoveFile,
}) => {
  const [sortAsc, setSortAsc] = useState(true);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);

  const tree = useMemo(() => {
    const root: FolderNode = { name: vaultName, path: '', folders: [], files: [] };
    const folderMap = new Map<string, FolderNode>();
    folderMap.set('', root);

    const ensureFolder = (folderPath: string): FolderNode => {
      if (!folderPath) return root;
      const existing = folderMap.get(folderPath);
      if (existing) return existing;
      const parts = folderPath.split('/').filter(Boolean);
      let cur = root;
      let acc = '';
      for (const part of parts) {
        acc = acc ? `${acc}/${part}` : part;
        let next = folderMap.get(acc);
        if (!next) {
          next = { name: part, path: acc, folders: [], files: [] };
          folderMap.set(acc, next);
          cur.folders.push(next);
        }
        cur = next;
      }
      return cur;
    };

    for (const f of extraFolders) {
      ensureFolder(f);
    }

    for (const file of files) {
      const parent = ensureFolder(file.folder);
      parent.files.push(file);
    }

    const sortNode = (node: FolderNode) => {
      const dir = sortAsc ? 1 : -1;
      node.folders.sort((a, b) => a.name.localeCompare(b.name, 'ru') * dir);
      node.files.sort((a, b) => a.basename.localeCompare(b.basename, 'ru') * dir);
      node.folders.forEach(sortNode);
    };
    sortNode(root);
    return root;
  }, [files, extraFolders, sortAsc, vaultName]);

  const toggleFolder = (path: string) => {
    setCollapsed((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  const toggleCollapseAll = () => {
    const allFolderPaths: string[] = [];
    const collect = (node: FolderNode) => {
      if (node.path) allFolderPaths.push(node.path);
      node.folders.forEach(collect);
    };
    collect(tree);
    const anyExpanded = allFolderPaths.some((p) => !collapsed[p]);
    const next: Record<string, boolean> = {};
    allFolderPaths.forEach((p) => {
      next[p] = anyExpanded;
    });
    setCollapsed(next);
  };

  const startRename = (file: VaultFile, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingPath(file.path);
    setRenameValue(file.basename);
  };

  const commitRename = (file: VaultFile) => {
    const trimmed = renameValue.trim();
    setRenamingPath(null);
    if (trimmed && trimmed !== file.basename) {
      onRenameFile(file.path, trimmed);
    }
  };

  const renderNode = (node: FolderNode, depth: number): React.ReactNode => {
    const isCollapsed = !!collapsed[node.path];
    return (
      <React.Fragment key={node.path || '__root'}>
        {node.path !== '' && (
          <div
            className={`obs-tree-item ${dragOverFolder === node.path ? 'is-drag-over' : ''}`}
            style={{ paddingLeft: `${8 + (depth - 1) * 14}px` }}
            onClick={() => toggleFolder(node.path)}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverFolder(node.path);
            }}
            onDragLeave={() => setDragOverFolder((cur) => (cur === node.path ? null : cur))}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverFolder(null);
              const src = e.dataTransfer.getData('text/plain');
              if (src) onMoveFile(src, node.path);
            }}
          >
            {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            <span className="obs-tree-label">{node.name}</span>
            <span className="obs-tree-actions">
              <button
                className="obs-tree-mini-btn"
                title="Новая заметка в папке"
                onClick={(e) => {
                  e.stopPropagation();
                  onCreateNote(node.path);
                }}
              >
                <FilePlus size={13} />
              </button>
            </span>
          </div>
        )}

        {(!node.path || !isCollapsed) && (
          <>
            {node.folders.map((sub) => renderNode(sub, depth + 1))}
            {node.files.map((file) => {
              const isActive = file.path === activeFilePath;
              const isRenaming = renamingPath === file.path;
              return (
                <div
                  key={file.path}
                  className={`obs-tree-item ${isActive ? 'is-active' : ''}`}
                  style={{ paddingLeft: `${10 + depth * 14}px` }}
                  draggable={!isRenaming}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', file.path);
                  }}
                  onClick={() => !isRenaming && onSelectFile(file.path)}
                >
                  {file.type === 'canvas' ? (
                    <LayoutDashboard size={14} style={{ flexShrink: 0, color: 'var(--text-accent)' }} />
                  ) : (
                    <FileText size={14} style={{ flexShrink: 0, opacity: 0.72 }} />
                  )}

                  {isRenaming ? (
                    <input
                      className="obs-inline-input"
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => commitRename(file)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(file);
                        if (e.key === 'Escape') setRenamingPath(null);
                      }}
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <>
                      <span className="obs-tree-label">{file.basename}</span>
                      {file.type === 'canvas' && <span className="obs-tree-badge">canvas</span>}
                      <span className="obs-tree-actions">
                        <button
                          className="obs-tree-mini-btn"
                          title="Переименовать"
                          onClick={(e) => startRename(file, e)}
                        >
                          <Edit3 size={12} />
                        </button>
                        <button
                          className="obs-tree-mini-btn"
                          title="Удалить"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteFile(file.path);
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </>
        )}
      </React.Fragment>
    );
  };

  return (
    <div>
      <div className="obs-explorer-toolbar">
        <button className="obs-icon-btn" title="Новая заметка (Ctrl+N)" onClick={() => onCreateNote('')}>
          <FilePlus size={16} />
        </button>
        <button className="obs-icon-btn" title="Новая папка" onClick={() => onCreateFolder('')}>
          <FolderPlus size={16} />
        </button>
        <button className="obs-icon-btn" title="Новая доска Canvas" onClick={() => onCreateCanvas('')}>
          <LayoutDashboard size={16} />
        </button>
        <button
          className="obs-icon-btn"
          title={sortAsc ? 'Сортировка: А → Я' : 'Сортировка: Я → А'}
          onClick={() => setSortAsc((v) => !v)}
        >
          <ArrowUpDown size={15} />
        </button>
        <button className="obs-icon-btn" title="Свернуть / развернуть папки" onClick={toggleCollapseAll}>
          <ChevronsDownUp size={15} />
        </button>
      </div>

      <div
        className={`obs-vault-header ${dragOverFolder === '' ? 'is-drag-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOverFolder('');
        }}
        onDragLeave={() => setDragOverFolder(null)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOverFolder(null);
          const src = e.dataTransfer.getData('text/plain');
          if (src) onMoveFile(src, '');
        }}
      >
        <span>{vaultName}</span>
        <span className="obs-count-pill">{files.length}</span>
      </div>

      <div className="obs-tree">{renderNode(tree, 0)}</div>
    </div>
  );
};
