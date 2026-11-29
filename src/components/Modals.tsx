import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FilePlus,
  FileText,
  FolderOpen,
  LayoutDashboard,
  RotateCcw,
  Terminal,
  X,
} from 'lucide-react';
import type { AppSettings, CommandItem, VaultFile, ViewMode } from '../types';

/* ================= COMMAND PALETTE (Ctrl+P) ================= */

interface CommandPaletteProps {
  commands: CommandItem[];
  onClose: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteProps> = ({ commands, onClose }) => {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) => c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
    );
  }, [commands, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  const execute = (cmd?: CommandItem) => {
    if (!cmd) return;
    onClose();
    cmd.action();
  };

  return (
    <div className="obs-modal-backdrop" onClick={onClose}>
      <div className="obs-modal" onClick={(e) => e.stopPropagation()}>
        <input
          className="obs-modal-search"
          autoFocus
          placeholder="Введите команду…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setSelectedIdx((i) => Math.max(0, i - 1));
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              execute(filtered[selectedIdx]);
            }
          }}
        />
        <div className="obs-modal-list">
          {filtered.length === 0 ? (
            <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              Команды не найдены
            </div>
          ) : (
            filtered.map((cmd, idx) => (
              <div
                key={cmd.id}
                className={`obs-modal-item ${idx === selectedIdx ? 'is-selected' : ''}`}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => execute(cmd)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Terminal size={14} style={{ opacity: 0.65 }} />
                  <span>
                    <span style={{ color: 'var(--text-muted)' }}>{cmd.category}: </span>
                    {cmd.name}
                  </span>
                </div>
                {cmd.shortcut && <span className="obs-kbd">{cmd.shortcut}</span>}
              </div>
            ))
          )}
        </div>
        <div className="obs-modal-footer">
          <span>↑↓ навигация · Enter выполнить</span>
          <span>Esc закрыть</span>
        </div>
      </div>
    </div>
  );
};

/* ================= QUICK SWITCHER (Ctrl+O) ================= */

interface QuickSwitcherProps {
  files: VaultFile[];
  onOpenFile: (path: string) => void;
  onCreateNote: (name: string) => void;
  onClose: () => void;
}

export const QuickSwitcherModal: React.FC<QuickSwitcherProps> = ({
  files,
  onOpenFile,
  onCreateNote,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) => f.basename.toLowerCase().includes(q) || f.path.toLowerCase().includes(q)
    );
  }, [files, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  const trimmed = query.trim();
  const exactExists = files.some((f) => f.basename.toLowerCase() === trimmed.toLowerCase());
  const canCreate = trimmed.length > 0 && !exactExists;

  const handleEnter = () => {
    if (filtered[selectedIdx]) {
      onOpenFile(filtered[selectedIdx].path);
      onClose();
    } else if (canCreate) {
      onCreateNote(trimmed);
      onClose();
    }
  };

  return (
    <div className="obs-modal-backdrop" onClick={onClose}>
      <div className="obs-modal" onClick={(e) => e.stopPropagation()}>
        <input
          className="obs-modal-search"
          autoFocus
          placeholder="Найти или создать заметку…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setSelectedIdx((i) => Math.max(0, i - 1));
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              handleEnter();
            }
          }}
        />
        <div className="obs-modal-list">
          {filtered.map((file, idx) => (
            <div
              key={file.path}
              className={`obs-modal-item ${idx === selectedIdx ? 'is-selected' : ''}`}
              onMouseEnter={() => setSelectedIdx(idx)}
              onClick={() => {
                onOpenFile(file.path);
                onClose();
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                {file.type === 'canvas' ? (
                  <LayoutDashboard size={15} style={{ color: 'var(--text-accent)', flexShrink: 0 }} />
                ) : (
                  <FileText size={15} style={{ opacity: 0.7, flexShrink: 0 }} />
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {file.basename}
                  </div>
                  {file.folder && <div className="obs-modal-item-sub">{file.folder}</div>}
                </div>
              </div>
              {file.type === 'canvas' && <span className="obs-tree-badge">canvas</span>}
            </div>
          ))}
          {canCreate && (
            <div
              className={`obs-modal-item ${filtered.length === 0 ? 'is-selected' : ''}`}
              onClick={() => {
                onCreateNote(trimmed);
                onClose();
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FilePlus size={15} style={{ color: 'var(--text-accent)' }} />
                <span>Создать заметку «{trimmed}»</span>
              </div>
              <span className="obs-kbd">Enter</span>
            </div>
          )}
        </div>
        <div className="obs-modal-footer">
          <span>Найдено: {filtered.length}</span>
          <span>Enter открыть · Esc закрыть</span>
        </div>
      </div>
    </div>
  );
};

/* ================= SETTINGS MODAL ================= */

interface SettingsModalProps {
  settings: AppSettings;
  onUpdate: (next: AppSettings) => void;
  isLocalVault: boolean;
  onOpenLocalFolder: () => void;
  onExportVault: () => void;
  onResetDemo: () => void;
  onClose: () => void;
}

const ACCENT_PRESETS = ['#7f6df2', '#38bdf8', '#22c55e', '#f59e0b', '#ec4899', '#ef4444'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdate,
  isLocalVault,
  onOpenLocalFolder,
  onExportVault,
  onResetDemo,
  onClose,
}) => {
  return (
    <div className="obs-modal-backdrop" onClick={onClose}>
      <div className="obs-settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="obs-settings-header">
          <span>Настройки Obsidian Studio</span>
          <button className="obs-icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="obs-settings-body">
          <div className="obs-setting-row">
            <div>
              <div className="obs-setting-title">Тема оформления</div>
              <div className="obs-setting-desc">Переключение между тёмной и светлой палитрой</div>
            </div>
            <div className="obs-mode-segmented">
              <button
                className={`obs-mode-btn ${settings.theme === 'dark' ? 'is-active' : ''}`}
                onClick={() => onUpdate({ ...settings, theme: 'dark' })}
              >
                Тёмная
              </button>
              <button
                className={`obs-mode-btn ${settings.theme === 'light' ? 'is-active' : ''}`}
                onClick={() => onUpdate({ ...settings, theme: 'light' })}
              >
                Светлая
              </button>
            </div>
          </div>

          <div className="obs-setting-row">
            <div>
              <div className="obs-setting-title">Акцентный цвет</div>
              <div className="obs-setting-desc">Цвет активных вкладок, ссылок и кнопок</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {ACCENT_PRESETS.map((c) => (
                <button
                  key={c}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: c,
                    border: settings.accentColor === c ? '2px solid var(--text-normal)' : 'none',
                    cursor: 'pointer',
                  }}
                  onClick={() => onUpdate({ ...settings, accentColor: c })}
                />
              ))}
              <input
                type="color"
                className="obs-color-swatch"
                value={settings.accentColor}
                onChange={(e) => onUpdate({ ...settings, accentColor: e.target.value })}
              />
            </div>
          </div>

          <div className="obs-setting-row">
            <div>
              <div className="obs-setting-title">Размер шрифта ({settings.fontSize}px)</div>
              <div className="obs-setting-desc">Размер текста в редакторе и режиме чтения</div>
            </div>
            <input
              type="range"
              min="12"
              max="22"
              value={settings.fontSize}
              onChange={(e) => onUpdate({ ...settings, fontSize: Number(e.target.value) })}
            />
          </div>

          <div className="obs-setting-row">
            <div>
              <div className="obs-setting-title">Удобная длина строки</div>
              <div className="obs-setting-desc">Ограничивать ширину текста по центру (как в Obsidian)</div>
            </div>
            <input
              type="checkbox"
              checked={settings.readableLineLength}
              onChange={(e) => onUpdate({ ...settings, readableLineLength: e.target.checked })}
            />
          </div>

          <div className="obs-setting-row">
            <div>
              <div className="obs-setting-title">Номера строк в редакторе</div>
              <div className="obs-setting-desc">Показывать нумерацию строк в CodeMirror 6</div>
            </div>
            <input
              type="checkbox"
              checked={settings.showLineNumbers}
              onChange={(e) => onUpdate({ ...settings, showLineNumbers: e.target.checked })}
            />
          </div>

          <div className="obs-setting-row">
            <div>
              <div className="obs-setting-title">Режим по умолчанию для новых вкладок</div>
              <div className="obs-setting-desc">Редактор, разделённый экран или режим чтения</div>
            </div>
            <div className="obs-mode-segmented">
              {(['source', 'split', 'reading'] as ViewMode[]).map((m) => (
                <button
                  key={m}
                  className={`obs-mode-btn ${settings.defaultViewMode === m ? 'is-active' : ''}`}
                  onClick={() => onUpdate({ ...settings, defaultViewMode: m })}
                >
                  {m === 'source' ? 'Код' : m === 'split' ? 'Сплит' : 'Чтение'}
                </button>
              ))}
            </div>
          </div>

          <div className="obs-setting-row">
            <div>
              <div className="obs-setting-title">Хранилище (Vault)</div>
              <div className="obs-setting-desc">
                {isLocalVault
                  ? `Подключена локальная папка «${settings.vaultName}»`
                  : 'Работа в браузере (автосохранение в localStorage)'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                className="obs-btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                onClick={() => {
                  onClose();
                  onOpenLocalFolder();
                }}
              >
                <FolderOpen size={14} />
                <span>Открыть папку</span>
              </button>
              <button
                className="obs-btn-secondary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                onClick={onExportVault}
              >
                <Download size={14} />
                <span>Экспорт</span>
              </button>
              <button
                className="obs-btn-secondary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                onClick={() => {
                  onResetDemo();
                  onClose();
                }}
              >
                <RotateCcw size={14} />
                <span>Демо-база</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
