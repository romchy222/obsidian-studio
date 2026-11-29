import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Edit3,
  Expand,
  ExternalLink,
  FileText,
  Maximize2,
  Minimize,
  Minus,
  Plus,
  SquarePlus,
  Trash2,
} from 'lucide-react';
import type { CanvasData, CanvasEdge, CanvasNode, CanvasSide, VaultFile } from '../types';
import { renderMarkdownToHtml } from '../lib/parser';

interface CanvasViewProps {
  content: string;
  files: VaultFile[];
  onChange: (nextJson: string) => void;
  onOpenNote: (path: string) => void;
}

const CANVAS_COLORS: Record<string, { hex: string; tint: string }> = {
  '1': { hex: '#ef4444', tint: 'rgba(239, 68, 68, 0.08)' },
  '2': { hex: '#f97316', tint: 'rgba(249, 115, 22, 0.08)' },
  '3': { hex: '#eab308', tint: 'rgba(234, 179, 8, 0.08)' },
  '4': { hex: '#22c55e', tint: 'rgba(34, 197, 94, 0.08)' },
  '5': { hex: '#06b6d4', tint: 'rgba(6, 182, 212, 0.08)' },
  '6': { hex: '#8b5cf6', tint: 'rgba(139, 92, 246, 0.09)' },
};

function parseCanvas(raw: string): CanvasData {
  try {
    const parsed = JSON.parse(raw) as Partial<CanvasData>;
    return {
      nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
      edges: Array.isArray(parsed.edges) ? parsed.edges : [],
    };
  } catch {
    return { nodes: [], edges: [] };
  }
}

function getPortPoint(node: CanvasNode, side: CanvasSide): { x: number; y: number } {
  switch (side) {
    case 'top':
      return { x: node.x + node.width / 2, y: node.y };
    case 'right':
      return { x: node.x + node.width, y: node.y + node.height / 2 };
    case 'bottom':
      return { x: node.x + node.width / 2, y: node.y + node.height };
    case 'left':
      return { x: node.x, y: node.y + node.height / 2 };
  }
}

function nearestSide(node: CanvasNode, px: number, py: number): CanvasSide {
  const sides: CanvasSide[] = ['top', 'right', 'bottom', 'left'];
  let best: CanvasSide = 'top';
  let bestD = Infinity;
  for (const s of sides) {
    const pt = getPortPoint(node, s);
    const d = Math.hypot(px - pt.x, py - pt.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function buildEdgePath(
  p1: { x: number; y: number },
  side1: CanvasSide,
  p2: { x: number; y: number },
  side2: CanvasSide
): string {
  const offset = Math.max(48, Math.min(140, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.36));
  const ctrl = (p: { x: number; y: number }, side: CanvasSide) => {
    if (side === 'top') return { x: p.x, y: p.y - offset };
    if (side === 'bottom') return { x: p.x, y: p.y + offset };
    if (side === 'left') return { x: p.x - offset, y: p.y };
    return { x: p.x + offset, y: p.y };
  };
  const c1 = ctrl(p1, side1);
  const c2 = ctrl(p2, side2);
  return `M ${p1.x} ${p1.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`;
}

/** Clean summary of a Markdown note for Canvas card (strips raw fenced code/mermaid blocks) */
function cleanCardMarkdown(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, '\n*(блок кода / диаграммы — откройте заметку)*\n')
    .replace(/\$\$[\s\S]*?\$\$/g, '\n*(формула LaTeX)*\n')
    .slice(0, 420);
}

export const CanvasView: React.FC<CanvasViewProps> = ({
  content,
  files,
  onChange,
  onOpenNote,
}) => {
  const data = useMemo(() => parseCanvas(content), [content]);
  const rootRef = useRef<HTMLDivElement>(null);

  const [cam, setCam] = useState({ x: 420, y: 240, zoom: 0.9 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showNotePicker, setShowNotePicker] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [connecting, setConnecting] = useState<{
    fromNode: string;
    fromSide: CanvasSide;
    mouseX: number;
    mouseY: number;
  } | null>(null);

  const dragState = useRef<
    | { kind: 'pan'; startX: number; startY: number; origX: number; origY: number }
    | { kind: 'node'; id: string; startX: number; startY: number; origX: number; origY: number }
    | { kind: 'resize'; id: string; startX: number; startY: number; origW: number; origH: number }
    | null
  >(null);

  const commit = (next: CanvasData) => {
    onChange(JSON.stringify(next, null, 2));
  };

  const screenToWorld = (clientX: number, clientY: number) => {
    const rect = rootRef.current!.getBoundingClientRect();
    return {
      x: (clientX - rect.left - cam.x) / cam.zoom,
      y: (clientY - rect.top - cam.y) / cam.zoom,
    };
  };

  const fitView = () => {
    if (data.nodes.length === 0 || !rootRef.current) {
      setCam({ x: 360, y: 220, zoom: 1 });
      return;
    }
    const rect = rootRef.current.getBoundingClientRect();
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const n of data.nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height);
    }
    const bw = Math.max(200, maxX - minX + 160);
    const bh = Math.max(160, maxY - minY + 180);
    const zoom = Math.max(0.35, Math.min(1.0, Math.min(rect.width / bw, rect.height / bh)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setCam({
      zoom,
      x: rect.width / 2 - cx * zoom,
      y: rect.height / 2 - cy * zoom,
    });
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => fitView());
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFullscreen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false);
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && !editingId) {
        const tag = (document.activeElement?.tagName ?? '').toLowerCase();
        if (tag === 'input' || tag === 'textarea') return;
        deleteNode(selectedId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFullscreen, selectedId, editingId, data]);

  const addTextCard = (wx?: number, wy?: number) => {
    const rect = rootRef.current?.getBoundingClientRect();
    const cx = wx ?? ((rect ? rect.width / 2 : 420) - cam.x) / cam.zoom - 150;
    const cy = wy ?? ((rect ? rect.height / 2 : 280) - cam.y) / cam.zoom - 80;
    const id = `card-${Date.now()}`;
    const node: CanvasNode = {
      id,
      type: 'text',
      x: Math.round(cx),
      y: Math.round(cy),
      width: 300,
      height: 160,
      color: '6',
      text: '### Новая идея\n\nЗапишите мысль или план…',
    };
    commit({ ...data, nodes: [...data.nodes, node] });
    setSelectedId(id);
    setEditingId(id);
  };

  const addFileCard = (filePath: string) => {
    const rect = rootRef.current?.getBoundingClientRect();
    const cx = ((rect ? rect.width / 2 : 420) - cam.x) / cam.zoom - 150 + Math.random() * 40;
    const cy = ((rect ? rect.height / 2 : 280) - cam.y) / cam.zoom - 80 + Math.random() * 40;
    const id = `file-${Date.now()}`;
    const node: CanvasNode = {
      id,
      type: 'file',
      x: Math.round(cx),
      y: Math.round(cy),
      width: 300,
      height: 185,
      file: filePath,
      color: '5',
    };
    commit({ ...data, nodes: [...data.nodes, node] });
    setSelectedId(id);
    setShowNotePicker(false);
  };

  const duplicateNode = (node: CanvasNode) => {
    const copy: CanvasNode = {
      ...node,
      id: `card-${Date.now()}`,
      x: node.x + 36,
      y: node.y + 36,
    };
    commit({ ...data, nodes: [...data.nodes, copy] });
    setSelectedId(copy.id);
  };

  const deleteNode = (id: string) => {
    commit({
      nodes: data.nodes.filter((n) => n.id !== id),
      edges: data.edges.filter((e) => e.fromNode !== id && e.toNode !== id),
    });
    if (selectedId === id) setSelectedId(null);
  };

  const updateNode = (id: string, patch: Partial<CanvasNode>) => {
    commit({
      ...data,
      nodes: data.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    });
  };

  const handleEdgeClick = (edge: CanvasEdge) => {
    const action = window.prompt(
      'Подпись связи (оставьте пустым чтобы убрать подпись, или введите "удалить" чтобы удалить связь):',
      edge.label ?? ''
    );
    if (action === null) return;
    if (action.trim().toLowerCase() === 'удалить') {
      commit({ ...data, edges: data.edges.filter((e) => e.id !== edge.id) });
    } else {
      commit({
        ...data,
        edges: data.edges.map((e) => (e.id === edge.id ? { ...e, label: action.trim() || undefined } : e)),
      });
    }
  };

  const handleBackgroundMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      (e.target as HTMLElement).closest(
        '.obs-canvas-node, .obs-canvas-dock, .obs-canvas-zoom-box, .pg-canvas-float-bar'
      )
    ) {
      return;
    }
    setSelectedId(null);
    setEditingId(null);
    setShowNotePicker(false);
    dragState.current = {
      kind: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origX: cam.x,
      origY: cam.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (connecting) {
      const w = screenToWorld(e.clientX, e.clientY);
      setConnecting({ ...connecting, mouseX: w.x, mouseY: w.y });
      return;
    }
    const ds = dragState.current;
    if (!ds) return;
    if (ds.kind === 'pan') {
      setCam((c) => ({ ...c, x: ds.origX + (e.clientX - ds.startX), y: ds.origY + (e.clientY - ds.startY) }));
    } else if (ds.kind === 'node') {
      updateNode(ds.id, {
        x: Math.round(ds.origX + (e.clientX - ds.startX) / cam.zoom),
        y: Math.round(ds.origY + (e.clientY - ds.startY) / cam.zoom),
      });
    } else if (ds.kind === 'resize') {
      updateNode(ds.id, {
        width: Math.max(200, Math.round(ds.origW + (e.clientX - ds.startX) / cam.zoom)),
        height: Math.max(110, Math.round(ds.origH + (e.clientY - ds.startY) / cam.zoom)),
      });
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    dragState.current = null;
    if (connecting) {
      // Magnetic snap to any target node under cursor!
      const w = screenToWorld(e.clientX, e.clientY);
      const target = data.nodes.find(
        (n) =>
          n.id !== connecting.fromNode &&
          w.x >= n.x - 16 &&
          w.x <= n.x + n.width + 16 &&
          w.y >= n.y - 16 &&
          w.y <= n.y + n.height + 16
      );
      if (target) {
        const toSide = nearestSide(target, w.x, w.y);
        const newEdge: CanvasEdge = {
          id: `e-${Date.now()}`,
          fromNode: connecting.fromNode,
          fromSide: connecting.fromSide,
          toNode: target.id,
          toSide,
        };
        commit({ ...data, edges: [...data.edges, newEdge] });
      }
      setConnecting(null);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.obs-canvas-node-body')) return;
    e.preventDefault();
    const rect = rootRef.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setCam((c) => {
      const nextZoom = Math.max(0.25, Math.min(2.2, c.zoom * factor));
      const ratio = nextZoom / c.zoom;
      return {
        zoom: nextZoom,
        x: mx - (mx - c.x) * ratio,
        y: my - (my - c.y) * ratio,
      };
    });
  };

  const nodeMap = useMemo(() => new Map(data.nodes.map((n) => [n.id, n])), [data.nodes]);
  const mdFiles = useMemo(() => files.filter((f) => f.type === 'md'), [files]);
  const selectedNode = selectedId ? nodeMap.get(selectedId) ?? null : null;
  const gridSize = 26 * cam.zoom;

  return (
    <div
      ref={rootRef}
      className={`obs-canvas-root ${isFullscreen ? 'pg-fullscreen-host' : ''}`}
      style={{
        backgroundSize: `${gridSize}px ${gridSize}px`,
        backgroundPosition: `${cam.x}px ${cam.y}px`,
      }}
      onMouseDown={handleBackgroundMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onWheel={handleWheel}
      onDoubleClick={(e) => {
        if (
          (e.target as HTMLElement).closest(
            '.obs-canvas-node, .obs-canvas-dock, .obs-canvas-zoom-box, .pg-canvas-float-bar'
          )
        ) {
          return;
        }
        const w = screenToWorld(e.clientX, e.clientY);
        addTextCard(w.x - 150, w.y - 80);
      }}
    >
      {/* Transformed Stage */}
      <div
        className="obs-canvas-stage"
        style={{ transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.zoom})` }}
      >
        {/* SVG Edges */}
        <svg className="obs-canvas-svg">
          <defs>
            <marker
              id="canvas-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--pg-text-3, #737b97)" />
            </marker>
          </defs>

          {data.edges.map((edge) => {
            const from = nodeMap.get(edge.fromNode);
            const to = nodeMap.get(edge.toNode);
            if (!from || !to) return null;
            const p1 = getPortPoint(from, edge.fromSide);
            const p2 = getPortPoint(to, edge.toSide);
            const d = buildEdgePath(p1, edge.fromSide, p2, edge.toSide);
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            const lblW = edge.label ? Math.max(54, edge.label.length * 7.8 + 18) : 0;
            return (
              <g key={edge.id} style={{ pointerEvents: 'stroke' }}>
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleEdgeClick(edge)}
                >
                  <title>Клик: подписать или удалить связь</title>
                </path>
                <path
                  d={d}
                  fill="none"
                  stroke="var(--pg-text-3, #737b97)"
                  strokeWidth={2}
                  markerEnd="url(#canvas-arrow)"
                  style={{ pointerEvents: 'none' }}
                />
                {edge.label && (
                  <g
                    transform={`translate(${midX}, ${midY})`}
                    style={{ cursor: 'pointer', pointerEvents: 'all' }}
                    onClick={() => handleEdgeClick(edge)}
                  >
                    <rect
                      x={-lblW / 2}
                      y={-12}
                      width={lblW}
                      height={24}
                      rx={12}
                      fill="var(--pg-bg-2, #141a2e)"
                      stroke="var(--pg-accent-line, rgba(139,92,246,0.45))"
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={11.5}
                      fontWeight={600}
                      fill="var(--pg-text-1, #eef0f8)"
                    >
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {connecting && (() => {
            const from = nodeMap.get(connecting.fromNode);
            if (!from) return null;
            const p1 = getPortPoint(from, connecting.fromSide);
            const d = buildEdgePath(
              p1,
              connecting.fromSide,
              { x: connecting.mouseX, y: connecting.mouseY },
              'top'
            );
            return (
              <path
                d={d}
                fill="none"
                stroke="var(--pg-accent, #8b5cf6)"
                strokeWidth={2.5}
                strokeDasharray="6 4"
              />
            );
          })()}
        </svg>

        {/* Floating Context Bar above (or below if near top) Selected Card */}
        {selectedNode && !editingId && (() => {
          const screenTop = selectedNode.y * cam.zoom + cam.y;
          const placeBelow = screenTop < 64;
          return (
          <div
            className="pg-canvas-float-bar"
            style={{
              position: 'absolute',
              left: selectedNode.x,
              top: placeBelow ? selectedNode.y + selectedNode.height + 10 : selectedNode.y - 46,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 9px',
              borderRadius: 10,
              background: 'var(--pg-bg-2)',
              border: '1px solid var(--pg-accent-line)',
              boxShadow: 'var(--pg-shadow-2)',
              zIndex: 20,
              whiteSpace: 'nowrap',
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {Object.entries(CANVAS_COLORS).map(([key, c]) => (
              <button
                key={key}
                title="Цвет карточки"
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  background: c.hex,
                  border: selectedNode.color === key ? '2px solid var(--pg-text-1)' : 'none',
                  cursor: 'pointer',
                  padding: 0,
                }}
                onClick={() => updateNode(selectedNode.id, { color: key })}
              />
            ))}
            <span style={{ width: 1, height: 16, background: 'var(--pg-line-2)', margin: '0 2px' }} />
            {selectedNode.type === 'text' ? (
              <button
                className="pg-btn pg-btn-ghost pg-btn-sm"
                style={{ height: 24, padding: '0 7px' }}
                onClick={() => setEditingId(selectedNode.id)}
              >
                <Edit3 size={12} /> Править
              </button>
            ) : (
              selectedNode.file && (
                <button
                  className="pg-btn pg-btn-ghost pg-btn-sm"
                  style={{ height: 24, padding: '0 7px' }}
                  onClick={() => onOpenNote(selectedNode.file!)}
                >
                  <ExternalLink size={12} /> Открыть
                </button>
              )
            )}
            <button
              className="pg-btn pg-btn-ghost pg-btn-sm"
              style={{ height: 24, padding: '0 6px' }}
              title="Дублировать"
              onClick={() => duplicateNode(selectedNode)}
            >
              <Copy size={12} />
            </button>
            <button
              className="pg-btn pg-btn-danger pg-btn-sm"
              style={{ height: 24, padding: '0 6px' }}
              title="Удалить (Del)"
              onClick={() => deleteNode(selectedNode.id)}
            >
              <Trash2 size={12} />
            </button>
          </div>
          );
        })()}

        {/* Cards */}
        {data.nodes.map((node) => {
          const isSelected = selectedId === node.id;
          const isEditing = editingId === node.id;
          const colorDef = node.color ? CANVAS_COLORS[node.color] : undefined;
          const linkedFile = node.type === 'file' && node.file ? files.find((f) => f.path === node.file) : null;

          return (
            <div
              key={node.id}
              className={`obs-canvas-node ${isSelected ? 'is-selected' : ''}`}
              style={{
                left: node.x,
                top: node.y,
                width: node.width,
                height: node.height,
                borderColor: colorDef?.hex ?? undefined,
                background: colorDef
                  ? `linear-gradient(180deg, ${colorDef.tint}, transparent 42%), var(--pg-bg-2)`
                  : 'var(--pg-bg-2)',
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                setSelectedId(node.id);
              }}
            >
              {/* Clean Drag Header */}
              <div
                className="obs-canvas-node-header"
                style={{
                  borderTop: colorDef ? `3px solid ${colorDef.hex}` : undefined,
                  background: 'transparent',
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setSelectedId(node.id);
                  dragState.current = {
                    kind: 'node',
                    id: node.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: node.x,
                    origY: node.y,
                  };
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {node.type === 'file' && <FileText size={12} style={{ color: colorDef?.hex ?? 'var(--pg-accent)', flexShrink: 0 }} />}
                  <span>{node.type === 'file' ? linkedFile?.basename ?? node.file : 'Карточка'}</span>
                </span>
                {node.type === 'file' && linkedFile && (
                  <button
                    className="obs-tree-mini-btn"
                    title="Открыть заметку целиком"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => onOpenNote(linkedFile.path)}
                  >
                    <ExternalLink size={12} />
                  </button>
                )}
              </div>

              {/* Compact Crisp Body */}
              <div
                className="obs-canvas-node-body pg-canvas-card-prose"
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (node.type === 'text') setEditingId(node.id);
                  else if (linkedFile) onOpenNote(linkedFile.path);
                }}
              >
                {node.type === 'text' ? (
                  isEditing ? (
                    <textarea
                      className="obs-canvas-textarea"
                      autoFocus
                      value={node.text ?? ''}
                      onChange={(e) => updateNode(node.id, { text: e.target.value })}
                      onBlur={() => setEditingId(null)}
                    />
                  ) : (
                    <div
                      className="obs-preview-content"
                      dangerouslySetInnerHTML={{
                        __html: renderMarkdownToHtml(node.text ?? '', files),
                      }}
                    />
                  )
                ) : linkedFile ? (
                  <div
                    className="obs-preview-content"
                    dangerouslySetInnerHTML={{
                      __html: renderMarkdownToHtml(cleanCardMarkdown(linkedFile.content), files),
                    }}
                  />
                ) : (
                  <div className="pg-hint">Заметка не найдена: {node.file}</div>
                )}
              </div>

              {/* Magnetic Ports */}
              {(['top', 'right', 'bottom', 'left'] as CanvasSide[]).map((side) => (
                <div
                  key={side}
                  className={`obs-canvas-port port-${side}`}
                  title="Тяните к любой карточке, чтобы соединить"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    const w = screenToWorld(e.clientX, e.clientY);
                    setConnecting({ fromNode: node.id, fromSide: side, mouseX: w.x, mouseY: w.y });
                  }}
                />
              ))}

              {/* Resize Handle */}
              <div
                className="obs-canvas-resize"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  dragState.current = {
                    kind: 'resize',
                    id: node.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origW: node.width,
                    origH: node.height,
                  };
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Top-Left Hint Pill */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          padding: '5px 10px',
          borderRadius: 8,
          background: 'var(--pg-bg-2)',
          border: '1px solid var(--pg-line-2)',
          fontSize: 11.5,
          color: 'var(--pg-text-3)',
          zIndex: 6,
          pointerEvents: 'none',
        }}
      >
        Двойной клик — новая карточка · Тяните точку с края — связь · Клик по стрелке — подпись
      </div>

      {/* Top-Right Zoom + Fullscreen Controls */}
      <div className="obs-canvas-zoom-box">
        <button
          className="obs-icon-btn"
          title="Уменьшить"
          onClick={() => setCam((c) => ({ ...c, zoom: Math.max(0.25, c.zoom * 0.85) }))}
        >
          <Minus size={14} />
        </button>
        <span style={{ minWidth: 38, textAlign: 'center', fontWeight: 600 }}>
          {Math.round(cam.zoom * 100)}%
        </span>
        <button
          className="obs-icon-btn"
          title="Увеличить"
          onClick={() => setCam((c) => ({ ...c, zoom: Math.min(2.2, c.zoom * 1.15) }))}
        >
          <Plus size={14} />
        </button>
        <button className="obs-icon-btn" title="Вместить всё" onClick={fitView}>
          <Maximize2 size={14} />
        </button>
        <button
          className="obs-icon-btn"
          title={isFullscreen ? 'Выйти из полного экрана (Esc)' : 'На весь экран'}
          onClick={() => setIsFullscreen((v) => !v)}
        >
          {isFullscreen ? <Minimize size={14} /> : <Expand size={14} />}
        </button>
      </div>

      {/* Bottom Floating Dock */}
      <div className="obs-canvas-dock">
        <button className="pg-btn pg-btn-primary pg-btn-sm" onClick={() => addTextCard()}>
          <SquarePlus size={14} /> Карточка
        </button>
        <div style={{ position: 'relative' }}>
          <button className="pg-btn pg-btn-sm" onClick={() => setShowNotePicker((v) => !v)}>
            <FileText size={14} /> Заметка из базы
          </button>
          {showNotePicker && (
            <div
              style={{
                position: 'absolute',
                bottom: 'calc(100% + 8px)',
                left: 0,
                width: 250,
                maxHeight: 260,
                overflowY: 'auto',
                background: 'var(--pg-bg-2)',
                border: '1px solid var(--pg-accent-line)',
                borderRadius: 10,
                boxShadow: 'var(--pg-shadow-2)',
                padding: 6,
              }}
            >
              {mdFiles.map((f) => (
                <div key={f.path} className="obs-tree-item" onClick={() => addFileCard(f.path)}>
                  <FileText size={13} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {f.basename}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
