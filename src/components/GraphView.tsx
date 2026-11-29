import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Crosshair,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { GraphSettings, VaultFile } from '../types';
import { extractTags, extractWikiLinks, resolveNotePath } from '../lib/parser';

interface SimNode {
  id: string;
  label: string;
  kind: 'file' | 'unresolved' | 'tag';
  filePath?: string;
  tags: string[];
  folder: string;
  degree: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface SimLink {
  source: string;
  target: string;
}

interface GraphViewProps {
  files: VaultFile[];
  settings: GraphSettings;
  onUpdateSettings: (next: GraphSettings) => void;
  onOpenNote: (filePath: string) => void;
  onCreateAndOpen: (noteName: string) => void;
  theme: 'dark' | 'light';
  localCenterPath?: string | null;
  compact?: boolean;
}

const PRESET_COLORS = ['#7f6df2', '#e0c14c', '#38bdf8', '#f97316', '#4ade80', '#f43f5e'];

export const GraphView: React.FC<GraphViewProps> = ({
  files,
  settings,
  onUpdateSettings,
  onOpenNote,
  onCreateAndOpen,
  theme,
  localCenterPath = null,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [showControls, setShowControls] = useState(!compact);
  const [openSec, setOpenSec] = useState({
    filters: false,
    groups: true,
    display: false,
    forces: false,
  });

  // Build graph data
  const graphData = useMemo(() => {
    const nodeMap = new Map<string, SimNode>();
    const links: SimLink[] = [];
    const linkSet = new Set<string>();

    const addLink = (a: string, b: string) => {
      if (a === b) return;
      const key = `${a}=>${b}`;
      if (linkSet.has(key)) return;
      linkSet.add(key);
      links.push({ source: a, target: b });
    };

    for (const f of files) {
      const tags = f.type === 'md' ? extractTags(f.content) : [];
      nodeMap.set(f.path, {
        id: f.path,
        label: f.basename,
        kind: 'file',
        filePath: f.path,
        tags,
        folder: f.folder,
        degree: 0,
        x: (Math.random() - 0.5) * 320,
        y: (Math.random() - 0.5) * 320,
        vx: 0,
        vy: 0,
      });
    }

    for (const f of files) {
      if (f.type !== 'md') continue;
      const wlinks = extractWikiLinks(f.content);
      for (const wl of wlinks) {
        const target = resolveNotePath(wl.target, files);
        if (target) {
          addLink(f.path, target.path);
        } else if (settings.showUnresolved) {
          const uid = `unresolved:${wl.target.toLowerCase()}`;
          if (!nodeMap.has(uid)) {
            nodeMap.set(uid, {
              id: uid,
              label: wl.target,
              kind: 'unresolved',
              tags: [],
              folder: '',
              degree: 0,
              x: (Math.random() - 0.5) * 340,
              y: (Math.random() - 0.5) * 340,
              vx: 0,
              vy: 0,
            });
          }
          addLink(f.path, uid);
        }
      }

      if (settings.showTags) {
        const tags = extractTags(f.content);
        for (const tag of tags) {
          const tid = `tag:${tag}`;
          if (!nodeMap.has(tid)) {
            nodeMap.set(tid, {
              id: tid,
              label: tag,
              kind: 'tag',
              tags: [tag],
              folder: '',
              degree: 0,
              x: (Math.random() - 0.5) * 340,
              y: (Math.random() - 0.5) * 340,
              vx: 0,
              vy: 0,
            });
          }
          addLink(f.path, tid);
        }
      }
    }

    // Calculate degrees
    for (const l of links) {
      const s = nodeMap.get(l.source);
      const t = nodeMap.get(l.target);
      if (s) s.degree++;
      if (t) t.degree++;
    }

    let nodes = Array.from(nodeMap.values());

    // Local graph filter (center node + 1-hop neighbors)
    if (localCenterPath) {
      const allowed = new Set<string>([localCenterPath]);
      for (const l of links) {
        if (l.source === localCenterPath) allowed.add(l.target);
        if (l.target === localCenterPath) allowed.add(l.source);
      }
      nodes = nodes.filter((n) => allowed.has(n.id));
    } else {
      // Global filters
      if (!settings.showOrphans) {
        nodes = nodes.filter((n) => n.degree > 0);
      }
      const q = settings.search.trim().toLowerCase();
      if (q) {
        nodes = nodes.filter(
          (n) =>
            n.label.toLowerCase().includes(q) ||
            n.folder.toLowerCase().includes(q) ||
            n.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
    }

    const allowedIds = new Set(nodes.map((n) => n.id));
    const filteredLinks = links.filter((l) => allowedIds.has(l.source) && allowedIds.has(l.target));

    return { nodes, links: filteredLinks };
  }, [
    files,
    localCenterPath,
    settings.showOrphans,
    settings.showTags,
    settings.showUnresolved,
    settings.search,
  ]);

  // Persistent physics & camera refs
  const simNodesRef = useRef<SimNode[]>([]);
  const simLinksRef = useRef<SimLink[]>([]);
  const settingsRef = useRef(settings);
  const themeRef = useRef(theme);
  const localCenterRef = useRef(localCenterPath);
  const cameraRef = useRef({ x: 0, y: 0, zoom: compact ? 0.85 : 1.05 });
  const hoveredIdRef = useRef<string | null>(null);
  const dragNodeRef = useRef<SimNode | null>(null);
  const isPanningRef = useRef(false);
  const dragMovedRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });

  settingsRef.current = settings;
  themeRef.current = theme;
  localCenterRef.current = localCenterPath;

  // Preserve previous positions when graph updates
  useEffect(() => {
    const prevPos = new Map(simNodesRef.current.map((n) => [n.id, { x: n.x, y: n.y, vx: n.vx, vy: n.vy }]));
    simNodesRef.current = graphData.nodes.map((n) => {
      const old = prevPos.get(n.id);
      if (old) return { ...n, x: old.x, y: old.y, vx: old.vx, vy: old.vy };
      if (n.id === localCenterPath) return { ...n, x: 0, y: 0 };
      return { ...n };
    });
    simLinksRef.current = graphData.links;
  }, [graphData, localCenterPath]);

  const resetCamera = () => {
    cameraRef.current = { x: 0, y: 0, zoom: compact ? 0.85 : 1.05 };
  };

  // Animation & Physics Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const getNodeColor = (node: SimNode, isDark: boolean): string => {
      if (node.kind === 'tag') return isDark ? '#4ade80' : '#16a34a';
      if (node.kind === 'unresolved') return isDark ? '#525252' : '#c0c4ca';
      if (localCenterRef.current && node.id === localCenterRef.current) {
        return isDark ? '#8b7af5' : '#705dcf';
      }
      for (const g of settingsRef.current.groups) {
        const q = g.query.trim().toLowerCase();
        if (!q) continue;
        if (q.startsWith('#')) {
          if (node.tags.some((t) => t.toLowerCase().includes(q))) return g.color;
        } else {
          if (
            node.label.toLowerCase().includes(q) ||
            node.folder.toLowerCase().includes(q) ||
            node.tags.some((t) => t.toLowerCase().includes(q))
          ) {
            return g.color;
          }
        }
      }
      return isDark ? '#9a9a9a' : '#7c828a';
    };

    const getNodeRadius = (node: SimNode) => {
      const base = 4.5 + Math.min(node.degree, 12) * 1.15;
      return base * settingsRef.current.nodeSize;
    };

    const step = () => {
      const nodes = simNodesRef.current;
      const links = simLinksRef.current;
      const s = settingsRef.current;
      const nodeById = new Map(nodes.map((n) => [n.id, n]));

      // 1. Repulsion (O(N^2) fine for vaults up to several hundred nodes)
      const repel = s.repelForce * 14;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy + 16;
          const dist = Math.sqrt(distSq);
          const force = repel / distSq;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }

      // 2. Link springs
      for (const l of links) {
        const a = nodeById.get(l.source);
        const b = nodeById.get(l.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const diff = dist - s.linkDistance;
        const f = diff * s.linkForce * 0.14;
        const fx = (dx / dist) * f;
        const fy = (dy / dist) * f;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }

      // 3. Center gravity + damping
      const centerK = s.centerForce * 0.06;
      for (const n of nodes) {
        if (dragNodeRef.current && dragNodeRef.current.id === n.id) {
          n.vx = 0;
          n.vy = 0;
          continue;
        }
        n.vx += -n.x * centerK;
        n.vy += -n.y * centerK;
        n.vx *= 0.84;
        n.vy *= 0.84;
        n.x += n.vx;
        n.y += n.vy;
      }

      // 4. Render
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = window.devicePixelRatio || 1;
        const w = canvas.width / dpr;
        const h = canvas.height / dpr;
        const isDark = themeRef.current === 'dark';
        const cam = cameraRef.current;
        const hoveredId = hoveredIdRef.current;

        const neighborSet = new Set<string>();
        if (hoveredId) {
          neighborSet.add(hoveredId);
          for (const l of links) {
            if (l.source === hoveredId) neighborSet.add(l.target);
            if (l.target === hoveredId) neighborSet.add(l.source);
          }
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.fillStyle = isDark ? '#1e1e1e' : '#ffffff';
        ctx.fillRect(0, 0, w, h);

        ctx.translate(w / 2 + cam.x, h / 2 + cam.y);
        ctx.scale(cam.zoom, cam.zoom);

        // Draw edges
        for (const l of links) {
          const a = nodeById.get(l.source);
          const b = nodeById.get(l.target);
          if (!a || !b) continue;
          const isHighlighted =
            hoveredId != null && (l.source === hoveredId || l.target === hoveredId);
          const dimmed = hoveredId != null && !isHighlighted;

          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.lineWidth = (isHighlighted ? 1.8 : 1) * s.linkThickness / Math.max(0.6, cam.zoom * 0.7);
          if (isHighlighted) {
            ctx.strokeStyle = isDark ? 'rgba(139, 122, 245, 0.85)' : 'rgba(112, 93, 207, 0.85)';
          } else {
            ctx.strokeStyle = isDark
              ? `rgba(255, 255, 255, ${dimmed ? 0.04 : 0.16})`
              : `rgba(0, 0, 0, ${dimmed ? 0.04 : 0.15})`;
          }
          ctx.stroke();

          if (s.showArrows) {
            const rB = getNodeRadius(b);
            const angle = Math.atan2(b.y - a.y, b.x - a.x);
            const ax = b.x - Math.cos(angle) * (rB + 3);
            const ay = b.y - Math.sin(angle) * (rB + 3);
            const headLen = 7;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(ax - headLen * Math.cos(angle - 0.45), ay - headLen * Math.sin(angle - 0.45));
            ctx.lineTo(ax - headLen * Math.cos(angle + 0.45), ay - headLen * Math.sin(angle + 0.45));
            ctx.closePath();
            ctx.fillStyle = ctx.strokeStyle;
            ctx.fill();
          }
        }

        // Draw nodes & labels
        for (const n of nodes) {
          const r = getNodeRadius(n);
          const isHover = hoveredId === n.id;
          const isNeighbor = hoveredId != null && neighborSet.has(n.id);
          const dimmed = hoveredId != null && !isNeighbor;

          ctx.save();
          ctx.globalAlpha = dimmed ? 0.22 : 1;

          ctx.beginPath();
          ctx.arc(n.x, n.y, isHover ? r + 2 : r, 0, Math.PI * 2);
          ctx.fillStyle = getNodeColor(n, isDark);
          ctx.fill();

          if (isHover || (localCenterRef.current && n.id === localCenterRef.current)) {
            ctx.lineWidth = 2;
            ctx.strokeStyle = isDark ? '#ffffff' : '#1e1e1e';
            ctx.stroke();
          }

          // Labels
          const showLabel = isHover || isNeighbor || cam.zoom >= s.textFadeThreshold;
          if (showLabel) {
            const fontSize = Math.max(10, Math.min(13.5, 11.5 / Math.pow(cam.zoom, 0.35)));
            ctx.font = `${isHover ? '600' : '400'} ${fontSize}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillStyle = isHover
              ? isDark
                ? '#ffffff'
                : '#111111'
              : isDark
              ? 'rgba(220,221,222,0.85)'
              : 'rgba(46,51,56,0.85)';
            ctx.fillText(n.label, n.x, n.y + r + 5);
          }

          ctx.restore();
        }

        ctx.restore();
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Coordinate helpers
  const screenToWorld = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = cameraRef.current;
    return {
      x: (sx - rect.width / 2 - cam.x) / cam.zoom,
      y: (sy - rect.height / 2 - cam.y) / cam.zoom,
    };
  };

  const findNodeAt = (wx: number, wy: number): SimNode | null => {
    const nodes = simNodesRef.current;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const r = (4.5 + Math.min(n.degree, 12) * 1.15) * settingsRef.current.nodeSize + 5;
      const dx = wx - n.x;
      const dy = wy - n.y;
      if (dx * dx + dy * dy <= r * r) return n;
    }
    return null;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const world = screenToWorld(e.clientX, e.clientY);
    const hit = findNodeAt(world.x, world.y);
    dragMovedRef.current = false;
    lastMouseRef.current = { x: e.clientX, y: e.clientY };
    if (hit) {
      dragNodeRef.current = hit;
    } else {
      isPanningRef.current = true;
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const dx = e.clientX - lastMouseRef.current.x;
    const dy = e.clientY - lastMouseRef.current.y;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragMovedRef.current = true;
    lastMouseRef.current = { x: e.clientX, y: e.clientY };

    if (dragNodeRef.current) {
      const world = screenToWorld(e.clientX, e.clientY);
      dragNodeRef.current.x = world.x;
      dragNodeRef.current.y = world.y;
      return;
    }

    if (isPanningRef.current) {
      cameraRef.current.x += dx;
      cameraRef.current.y += dy;
      return;
    }

    const world = screenToWorld(e.clientX, e.clientY);
    const hit = findNodeAt(world.x, world.y);
    hoveredIdRef.current = hit ? hit.id : null;
    if (canvasRef.current) {
      canvasRef.current.style.cursor = hit ? 'pointer' : 'grab';
    }
  };

  const handleMouseUp = () => {
    if (dragNodeRef.current && !dragMovedRef.current) {
      const n = dragNodeRef.current;
      if (n.kind === 'file' && n.filePath) {
        onOpenNote(n.filePath);
      } else if (n.kind === 'unresolved') {
        onCreateAndOpen(n.label);
      }
    }
    dragNodeRef.current = null;
    isPanningRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const cam = cameraRef.current;
    const nextZoom = Math.max(0.25, Math.min(3.5, cam.zoom * factor));
    cam.zoom = nextZoom;
  };

  const addGroup = () => {
    const color = PRESET_COLORS[settings.groups.length % PRESET_COLORS.length];
    onUpdateSettings({
      ...settings,
      groups: [...settings.groups, { id: `g-${Date.now()}`, query: '', color }],
    });
  };

  return (
    <div ref={containerRef} className="obs-graph-root">
      <canvas
        ref={canvasRef}
        className="obs-graph-canvas"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      />

      <div className="obs-graph-toolbar-right">
        <button className="obs-icon-btn" title="Центрировать граф" onClick={resetCamera}>
          <Crosshair size={15} />
        </button>
        {!compact && (
          <button
            className={`obs-icon-btn ${showControls ? 'is-active' : ''}`}
            title="Настройки графа"
            onClick={() => setShowControls((v) => !v)}
          >
            <SlidersHorizontal size={15} />
          </button>
        )}
      </div>

      {!compact && showControls && (
        <div className="obs-graph-controls">
          {/* Filters */}
          <div className="obs-graph-section">
            <div
              className="obs-graph-section-head"
              onClick={() => setOpenSec((s) => ({ ...s, filters: !s.filters }))}
            >
              {openSec.filters ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span>Filters</span>
            </div>
            {openSec.filters && (
              <div className="obs-graph-section-body">
                <input
                  className="obs-graph-group-input"
                  placeholder="Фильтр файлов / #тег…"
                  value={settings.search}
                  onChange={(e) => onUpdateSettings({ ...settings, search: e.target.value })}
                />
                <label className="obs-graph-row">
                  <span>Теги как узлы</span>
                  <input
                    type="checkbox"
                    checked={settings.showTags}
                    onChange={(e) => onUpdateSettings({ ...settings, showTags: e.target.checked })}
                  />
                </label>
                <label className="obs-graph-row">
                  <span>Изолированные заметки</span>
                  <input
                    type="checkbox"
                    checked={settings.showOrphans}
                    onChange={(e) => onUpdateSettings({ ...settings, showOrphans: e.target.checked })}
                  />
                </label>
                <label className="obs-graph-row">
                  <span>Несозданные ссылки</span>
                  <input
                    type="checkbox"
                    checked={settings.showUnresolved}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, showUnresolved: e.target.checked })
                    }
                  />
                </label>
              </div>
            )}
          </div>

          {/* Groups — exact Obsidian look */}
          <div className="obs-graph-section">
            <div
              className="obs-graph-section-head"
              onClick={() => setOpenSec((s) => ({ ...s, groups: !s.groups }))}
            >
              {openSec.groups ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span>Groups</span>
            </div>
            {openSec.groups && (
              <div className="obs-graph-section-body">
                {settings.groups.map((g) => (
                  <div key={g.id} className="obs-graph-group-row">
                    <input
                      className="obs-graph-group-input"
                      placeholder="#тег или папка"
                      value={g.query}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          groups: settings.groups.map((item) =>
                            item.id === g.id ? { ...item, query: e.target.value } : item
                          ),
                        })
                      }
                    />
                    <input
                      type="color"
                      className="obs-color-swatch"
                      value={g.color}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          groups: settings.groups.map((item) =>
                            item.id === g.id ? { ...item, color: e.target.value } : item
                          ),
                        })
                      }
                    />
                    <button
                      className="obs-tree-mini-btn"
                      title="Удалить группу"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          groups: settings.groups.filter((item) => item.id !== g.id),
                        })
                      }
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
                <button className="obs-btn-primary" style={{ alignSelf: 'center', marginTop: 2 }} onClick={addGroup}>
                  New group
                </button>
              </div>
            )}
          </div>

          {/* Display */}
          <div className="obs-graph-section">
            <div
              className="obs-graph-section-head"
              onClick={() => setOpenSec((s) => ({ ...s, display: !s.display }))}
            >
              {openSec.display ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span>Display</span>
            </div>
            {openSec.display && (
              <div className="obs-graph-section-body">
                <label className="obs-graph-row">
                  <span>Стрелки связей</span>
                  <input
                    type="checkbox"
                    checked={settings.showArrows}
                    onChange={(e) => onUpdateSettings({ ...settings, showArrows: e.target.checked })}
                  />
                </label>
                <label className="obs-graph-row">
                  <span>Размер узлов</span>
                  <input
                    type="range"
                    min="0.6"
                    max="2"
                    step="0.1"
                    value={settings.nodeSize}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, nodeSize: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="obs-graph-row">
                  <span>Толщина линий</span>
                  <input
                    type="range"
                    min="0.5"
                    max="3"
                    step="0.1"
                    value={settings.linkThickness}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, linkThickness: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="obs-graph-row">
                  <span>Порог подписей</span>
                  <input
                    type="range"
                    min="0.3"
                    max="1.8"
                    step="0.05"
                    value={settings.textFadeThreshold}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, textFadeThreshold: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
            )}
          </div>

          {/* Forces */}
          <div className="obs-graph-section">
            <div
              className="obs-graph-section-head"
              onClick={() => setOpenSec((s) => ({ ...s, forces: !s.forces }))}
            >
              {openSec.forces ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span>Forces</span>
            </div>
            {openSec.forces && (
              <div className="obs-graph-section-body">
                <label className="obs-graph-row">
                  <span>Центр</span>
                  <input
                    type="range"
                    min="0.02"
                    max="0.3"
                    step="0.01"
                    value={settings.centerForce}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, centerForce: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="obs-graph-row">
                  <span>Отталкивание</span>
                  <input
                    type="range"
                    min="60"
                    max="500"
                    step="10"
                    value={settings.repelForce}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, repelForce: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="obs-graph-row">
                  <span>Длина связей</span>
                  <input
                    type="range"
                    min="40"
                    max="220"
                    step="5"
                    value={settings.linkDistance}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, linkDistance: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
