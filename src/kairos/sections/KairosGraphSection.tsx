import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Expand,
  ExternalLink,
  GitFork,
  Layers,
  Minimize,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { VaultFile } from '../../types';
import type { KairosState } from '../types';
import { ATTRIBUTES } from '../engine';
import { extractTags, extractWikiLinks, resolveNotePath } from '../../lib/parser';

type GraphNodeKind = 'note' | 'canvas' | 'tag' | 'person' | 'journal' | 'attr' | 'goal' | 'resource';

interface KNode {
  id: string;
  label: string;
  sub: string;
  kind: GraphNodeKind;
  color: string;
  targetId: string;
  degree: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface KLink {
  source: string;
  target: string;
  color?: string;
}

interface KairosGraphProps {
  state: KairosState;
  vaultFiles: VaultFile[];
  onOpenNote: (filePath: string) => void;
  onOpenCanvas: (filePath: string) => void;
  onOpenPerson: (personId: string) => void;
  onOpenJournal: () => void;
  onOpenGoals: () => void;
  onOpenResources: () => void;
}

const KIND_META: Record<GraphNodeKind, { label: string; color: string }> = {
  note: { label: 'Заметка', color: '#8b5cf6' },
  canvas: { label: 'Доска Canvas', color: '#a78bfa' },
  tag: { label: 'Тег', color: '#22d3ee' },
  person: { label: 'Человек', color: '#fbbf24' },
  journal: { label: 'Рефлексия', color: '#60a5fa' },
  attr: { label: 'Атрибут', color: '#34d399' },
  goal: { label: 'Цель года', color: '#10b981' },
  resource: { label: 'Ресурс', color: '#fb7185' },
};

export const KairosGraphSection: React.FC<KairosGraphProps> = ({
  state,
  vaultFiles,
  onOpenNote,
  onOpenCanvas,
  onOpenPerson,
  onOpenJournal,
  onOpenGoals,
  onOpenResources,
}) => {
  const [layers, setLayers] = useState({
    notes: true,
    tags: false,
    peopleJournals: true,
    goals: true,
    resources: true,
  });
  const [search, setSearch] = useState('');
  const [showArrows, setShowArrows] = useState(false);
  const [showPhysics, setShowPhysics] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [repelForce, setRepelForce] = useState(340);
  const [linkDistance, setLinkDistance] = useState(135);
  const [zoomPct, setZoomPct] = useState(78);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const graphData = useMemo(() => {
    const nodeMap = new Map<string, KNode>();
    const links: KLink[] = [];
    const linkKeys = new Set<string>();

    const addNode = (n: Omit<KNode, 'degree' | 'x' | 'y' | 'vx' | 'vy'>, clusterIdx: number) => {
      if (nodeMap.has(n.id)) return;
      // Place clusters in distinct quadrants initially for clean non-overlapping layout
      const angle = (clusterIdx * Math.PI) / 2 + (Math.random() - 0.5) * 0.9;
      const dist = 140 + Math.random() * 140;
      nodeMap.set(n.id, {
        ...n,
        degree: 0,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        vx: 0,
        vy: 0,
      });
    };

    const addLink = (source: string, target: string, color?: string) => {
      if (source === target) return;
      const key = `${source}->${target}`;
      if (linkKeys.has(key)) return;
      linkKeys.add(key);
      links.push({ source, target, color });
    };

    if (layers.notes) {
      for (const f of vaultFiles) {
        addNode(
          {
            id: `file:${f.path}`,
            label: f.basename,
            sub: f.folder || 'Знания',
            kind: f.type === 'canvas' ? 'canvas' : 'note',
            color: f.type === 'canvas' ? KIND_META.canvas.color : KIND_META.note.color,
            targetId: f.path,
          },
          0
        );
      }
      for (const f of vaultFiles) {
        if (f.type !== 'md') continue;
        for (const wl of extractWikiLinks(f.content)) {
          const target = resolveNotePath(wl.target, vaultFiles);
          if (target) addLink(`file:${f.path}`, `file:${target.path}`);
        }
        if (layers.tags) {
          for (const tag of extractTags(f.content)) {
            addNode(
              { id: `tag:${tag}`, label: tag, sub: 'Тег', kind: 'tag', color: KIND_META.tag.color, targetId: tag },
              0
            );
            addLink(`file:${f.path}`, `tag:${tag}`);
          }
        }
      }
    }

    if (layers.peopleJournals) {
      for (const p of state.people) {
        addNode(
          { id: `person:${p.id}`, label: p.name, sub: p.role, kind: 'person', color: KIND_META.person.color, targetId: p.id },
          1
        );
      }
      for (const j of state.journals) {
        addNode(
          {
            id: `journal:${j.id}`,
            label: j.title.length > 26 ? j.title.slice(0, 26) + '…' : j.title,
            sub: `Рефлексия · ${j.date}`,
            kind: 'journal',
            color: KIND_META.journal.color,
            targetId: j.id,
          },
          1
        );
        for (const lp of j.people) {
          const c =
            lp.impact === 'positive'
              ? 'rgba(52,211,153,0.7)'
              : lp.impact === 'challenging'
              ? 'rgba(251,191,36,0.7)'
              : 'rgba(96,165,250,0.55)';
          addLink(`journal:${j.id}`, `person:${lp.personId}`, c);
        }
      }
    }

    if (layers.goals) {
      for (const a of ATTRIBUTES) {
        addNode(
          { id: `attr:${a.id}`, label: a.name, sub: 'Атрибут Kairos', kind: 'attr', color: KIND_META.attr.color, targetId: a.id },
          2
        );
      }
      for (const g of state.goals) {
        addNode(
          {
            id: `goal:${g.id}`,
            label: g.title.length > 24 ? g.title.slice(0, 24) + '…' : g.title,
            sub: `Цель ${g.year}`,
            kind: 'goal',
            color: KIND_META.goal.color,
            targetId: g.id,
          },
          2
        );
        addLink(`attr:${g.attr}`, `goal:${g.id}`, 'rgba(52,211,153,0.45)');
      }
    }

    if (layers.resources) {
      for (const r of state.resources) {
        addNode(
          {
            id: `res:${r.id}`,
            label: r.title.length > 24 ? r.title.slice(0, 24) + '…' : r.title,
            sub: r.author || 'Ресурс',
            kind: 'resource',
            color: KIND_META.resource.color,
            targetId: r.id,
          },
          3
        );
        if (layers.goals) addLink(`attr:intellect`, `res:${r.id}`, 'rgba(251,113,133,0.4)');
      }
    }

    for (const l of links) {
      const a = nodeMap.get(l.source);
      const b = nodeMap.get(l.target);
      if (a) a.degree++;
      if (b) b.degree++;
    }

    let nodes = Array.from(nodeMap.values());
    const q = search.trim().toLowerCase();
    if (q) {
      nodes = nodes.filter(
        (n) => n.label.toLowerCase().includes(q) || n.sub.toLowerCase().includes(q)
      );
    }
    const allowed = new Set(nodes.map((n) => n.id));
    const filteredLinks = links.filter((l) => allowed.has(l.source) && allowed.has(l.target));

    return { nodes, links: filteredLinks };
  }, [layers, search, state.goals, state.journals, state.people, state.resources, vaultFiles]);

  const simNodesRef = useRef<KNode[]>([]);
  const simLinksRef = useRef<KLink[]>([]);
  const camRef = useRef({ x: 0, y: 0, zoom: 0.78 });
  const hoveredIdRef = useRef<string | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const dragNodeRef = useRef<KNode | null>(null);
  const panningRef = useRef(false);
  const movedRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const cfgRef = useRef({ repelForce, linkDistance, showArrows, theme: state.profile.theme });
  cfgRef.current = { repelForce, linkDistance, showArrows, theme: state.profile.theme };
  selectedIdRef.current = selectedId;

  useEffect(() => {
    const prev = new Map(simNodesRef.current.map((n) => [n.id, n]));
    simNodesRef.current = graphData.nodes.map((n) => {
      const old = prev.get(n.id);
      return old ? { ...n, x: old.x, y: old.y, vx: old.vx, vy: old.vy } : { ...n };
    });
    simLinksRef.current = graphData.links;
  }, [graphData]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFullscreen) setIsFullscreen(false);
        else setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  const setZoom = (next: number) => {
    const clamped = Math.max(0.3, Math.min(2.8, next));
    camRef.current.zoom = clamped;
    setZoomPct(Math.round(clamped * 100));
  };

  const resetView = () => {
    camRef.current = { x: 0, y: 0, zoom: 0.88 };
    setZoomPct(88);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    let raf = 0;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const tick = () => {
      const nodes = simNodesRef.current;
      const links = simLinksRef.current;
      const cfg = cfgRef.current;
      const map = new Map(nodes.map((n) => [n.id, n]));

      // Stronger repulsion + anti-overlap collision distance so labels stay readable
      const repel = cfg.repelForce * 20;
      const minSep = 54;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy + 36;
          const dist = Math.sqrt(distSq);
          let f = repel / distSq;
          if (dist < minSep) f += (minSep - dist) * 0.08;
          const fx = (dx / dist) * f;
          const fy = (dy / dist) * f;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }

      for (const l of links) {
        const a = map.get(l.source);
        const b = map.get(l.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = (dist - cfg.linkDistance) * 0.011;
        const fx = (dx / dist) * f;
        const fy = (dy / dist) * f;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }

      for (const n of nodes) {
        if (dragNodeRef.current?.id === n.id) {
          n.vx = 0;
          n.vy = 0;
          continue;
        }
        n.vx += -n.x * 0.0038;
        n.vy += -n.y * 0.0038;
        n.vx *= 0.82;
        n.vy *= 0.82;
        n.x += n.vx;
        n.y += n.vy;
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = window.devicePixelRatio || 1;
        const w = canvas.width / dpr;
        const h = canvas.height / dpr;
        const isDark = cfg.theme === 'dark';
        const cam = camRef.current;
        const focusId = hoveredIdRef.current ?? selectedIdRef.current;

        const neighbors = new Set<string>();
        if (focusId) {
          neighbors.add(focusId);
          for (const l of links) {
            if (l.source === focusId) neighbors.add(l.target);
            if (l.target === focusId) neighbors.add(l.source);
          }
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.fillStyle = isDark ? '#0e1322' : '#ffffff';
        ctx.fillRect(0, 0, w, h);

        ctx.translate(w / 2 + cam.x, h / 2 + cam.y);
        ctx.scale(cam.zoom, cam.zoom);

        for (const l of links) {
          const a = map.get(l.source);
          const b = map.get(l.target);
          if (!a || !b) continue;
          const hi = focusId !== null && (l.source === focusId || l.target === focusId);
          const dim = focusId !== null && !hi;

          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.lineWidth = hi ? 2.2 : 1.1;
          ctx.strokeStyle = hi
            ? '#8b5cf6'
            : dim
            ? isDark
              ? 'rgba(255,255,255,0.04)'
              : 'rgba(15,23,42,0.04)'
            : l.color ?? (isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.15)');
          ctx.stroke();

          if (cfg.showArrows) {
            const ang = Math.atan2(b.y - a.y, b.x - a.x);
            const rB = 6 + Math.min(b.degree, 8) * 1.1;
            const ax = b.x - Math.cos(ang) * (rB + 3);
            const ay = b.y - Math.sin(ang) * (rB + 3);
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(ax - 7 * Math.cos(ang - 0.45), ay - 7 * Math.sin(ang - 0.45));
            ctx.lineTo(ax - 7 * Math.cos(ang + 0.45), ay - 7 * Math.sin(ang + 0.45));
            ctx.closePath();
            ctx.fillStyle = ctx.strokeStyle;
            ctx.fill();
          }
        }

        for (const n of nodes) {
          const r = 6 + Math.min(n.degree, 9) * 1.1;
          const isFocus = focusId === n.id;
          const isNbr = focusId !== null && neighbors.has(n.id);
          const dim = focusId !== null && !isNbr;

          ctx.save();
          ctx.globalAlpha = dim ? 0.18 : 1;

          ctx.beginPath();
          ctx.arc(n.x, n.y, isFocus ? r + 2.5 : r, 0, Math.PI * 2);
          ctx.fillStyle = n.color;
          ctx.fill();

          if (isFocus || selectedIdRef.current === n.id) {
            ctx.lineWidth = 2.4;
            ctx.strokeStyle = isDark ? '#ffffff' : '#111827';
            ctx.stroke();
          }

          if (isFocus || isNbr || cam.zoom >= 0.78) {
            ctx.font = `${isFocus ? '600' : '500'} 11.5px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillStyle = isDark ? 'rgba(238,240,248,0.9)' : 'rgba(17,24,39,0.88)';
            ctx.fillText(n.label, n.x, n.y + r + 5);
          }
          ctx.restore();
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const toWorld = (cx: number, cy: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const cam = camRef.current;
    return {
      x: (cx - rect.left - rect.width / 2 - cam.x) / cam.zoom,
      y: (cy - rect.top - rect.height / 2 - cam.y) / cam.zoom,
    };
  };

  const hitNode = (wx: number, wy: number) => {
    for (let i = simNodesRef.current.length - 1; i >= 0; i--) {
      const n = simNodesRef.current[i];
      const r = 6 + Math.min(n.degree, 9) * 1.1 + 7;
      if ((wx - n.x) ** 2 + (wy - n.y) ** 2 <= r * r) return n;
    }
    return null;
  };

  const openNodeTarget = (n: KNode) => {
    if (n.kind === 'note') onOpenNote(n.targetId);
    else if (n.kind === 'canvas') onOpenCanvas(n.targetId);
    else if (n.kind === 'person') onOpenPerson(n.targetId);
    else if (n.kind === 'journal') onOpenJournal();
    else if (n.kind === 'attr' || n.kind === 'goal') onOpenGoals();
    else if (n.kind === 'resource') onOpenResources();
  };

  const selectedNode = useMemo(
    () => (selectedId ? graphData.nodes.find((n) => n.id === selectedId) ?? null : null),
    [graphData.nodes, selectedId]
  );

  const selectedNeighbors = useMemo(() => {
    if (!selectedNode) return [];
    const ids = new Set<string>();
    for (const l of graphData.links) {
      if (l.source === selectedNode.id) ids.add(l.target);
      if (l.target === selectedNode.id) ids.add(l.source);
    }
    return graphData.nodes.filter((n) => ids.has(n.id));
  }, [graphData.links, graphData.nodes, selectedNode]);

  return (
    <div
      className={`pg-stack ${isFullscreen ? 'pg-fullscreen-host' : ''}`}
      style={{
        height: isFullscreen ? '100vh' : 'calc(100vh - 156px)',
        minHeight: 520,
        background: isFullscreen ? 'var(--pg-bg-0)' : undefined,
        padding: isFullscreen ? 14 : undefined,
      }}
    >
      {/* Compact Controls Bar */}
      <div className="pg-card" style={{ padding: '10px 14px' }}>
        <div className="pg-between">
          <div className="pg-row" style={{ gap: 6 }}>
            <Layers size={15} style={{ color: 'var(--pg-accent)' }} />
            <button
              className={`pg-btn pg-btn-sm ${layers.notes && layers.peopleJournals && layers.goals ? 'pg-btn-primary' : ''}`}
              onClick={() => setLayers({ notes: true, tags: false, peopleJournals: true, goals: true, resources: true })}
            >
              Вся система
            </button>
            <button
              className={`pg-btn pg-btn-sm ${layers.notes && !layers.peopleJournals && !layers.goals ? 'pg-btn-primary' : ''}`}
              onClick={() => setLayers({ notes: true, tags: true, peopleJournals: false, goals: false, resources: false })}
            >
              Заметки
            </button>
            <button
              className={`pg-btn pg-btn-sm ${!layers.notes && layers.peopleJournals && !layers.goals ? 'pg-btn-primary' : ''}`}
              onClick={() => setLayers({ notes: false, tags: false, peopleJournals: true, goals: false, resources: false })}
            >
              Люди ↔ Рефлексии
            </button>
            <button
              className={`pg-btn pg-btn-sm ${!layers.notes && !layers.peopleJournals && layers.goals ? 'pg-btn-primary' : ''}`}
              onClick={() => setLayers({ notes: false, tags: false, peopleJournals: false, goals: true, resources: true })}
            >
              Цели и ресурсы
            </button>
          </div>

          <div className="pg-row" style={{ gap: 8 }}>
            <div style={{ position: 'relative', width: 190 }}>
              <Search size={13} style={{ position: 'absolute', left: 10, top: 9, color: 'var(--pg-text-3)' }} />
              <input
                className="pg-input"
                style={{ height: 30, paddingLeft: 28, fontSize: 12.5 }}
                placeholder="Поиск узлов…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button
              className={`pg-btn pg-btn-sm ${showPhysics ? 'pg-btn-primary' : ''}`}
              onClick={() => setShowPhysics((v) => !v)}
            >
              <SlidersHorizontal size={14} /> Физика
            </button>
            <button
              className="pg-btn pg-btn-sm"
              title={isFullscreen ? 'Выйти из полного экрана (Esc)' : 'На весь экран'}
              onClick={() => setIsFullscreen((v) => !v)}
            >
              {isFullscreen ? <Minimize size={14} /> : <Expand size={14} />}
            </button>
          </div>
        </div>

        <div className="pg-row" style={{ marginTop: 8, gap: 12 }}>
          {(
            [
              ['notes', 'Заметки', KIND_META.note.color],
              ['tags', '#Теги', KIND_META.tag.color],
              ['peopleJournals', 'Люди и рефлексии', KIND_META.person.color],
              ['goals', 'Атрибуты и цели', KIND_META.attr.color],
              ['resources', 'Ресурсы', KIND_META.resource.color],
            ] as const
          ).map(([k, lbl, col]) => (
            <label key={k} className="pg-row" style={{ gap: 6, cursor: 'pointer', fontSize: 12 }}>
              <input
                type="checkbox"
                checked={layers[k]}
                onChange={(e) => setLayers((prev) => ({ ...prev, [k]: e.target.checked }))}
              />
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: col }} />
              <span>{lbl}</span>
            </label>
          ))}
          <span className="pg-hint" style={{ marginLeft: 'auto', fontSize: 11.5 }}>
            Узлов: {graphData.nodes.length} · Связей: {graphData.links.length} · Клик — инспектор, двойной клик — открыть
          </span>
        </div>
      </div>

      {/* Interactive Graph Surface */}
      <div
        ref={wrapRef}
        className="pg-card"
        style={{ flex: 1, padding: 0, position: 'relative', overflow: 'hidden', minHeight: 400 }}
      >
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', display: 'block', cursor: 'grab' }}
          onMouseDown={(e) => {
            const w = toWorld(e.clientX, e.clientY);
            const h = hitNode(w.x, w.y);
            movedRef.current = false;
            lastMouseRef.current = { x: e.clientX, y: e.clientY };
            if (h) dragNodeRef.current = h;
            else panningRef.current = true;
          }}
          onMouseMove={(e) => {
            const dx = e.clientX - lastMouseRef.current.x;
            const dy = e.clientY - lastMouseRef.current.y;
            if (Math.abs(dx) > 2 || Math.abs(dy) > 2) movedRef.current = true;
            lastMouseRef.current = { x: e.clientX, y: e.clientY };

            if (dragNodeRef.current) {
              const w = toWorld(e.clientX, e.clientY);
              dragNodeRef.current.x = w.x;
              dragNodeRef.current.y = w.y;
              return;
            }
            if (panningRef.current) {
              camRef.current.x += dx;
              camRef.current.y += dy;
              return;
            }
            const w = toWorld(e.clientX, e.clientY);
            const h = hitNode(w.x, w.y);
            hoveredIdRef.current = h ? h.id : null;
            if (canvasRef.current) canvasRef.current.style.cursor = h ? 'pointer' : 'grab';
          }}
          onMouseUp={() => {
            if (dragNodeRef.current && !movedRef.current) {
              setSelectedId(dragNodeRef.current.id);
            } else if (panningRef.current && !movedRef.current) {
              setSelectedId(null);
            }
            dragNodeRef.current = null;
            panningRef.current = false;
          }}
          onDoubleClick={(e) => {
            const w = toWorld(e.clientX, e.clientY);
            const h = hitNode(w.x, w.y);
            if (h) openNodeTarget(h);
          }}
          onMouseLeave={() => {
            dragNodeRef.current = null;
            panningRef.current = false;
          }}
          onWheel={(e) => {
            e.preventDefault();
            setZoom(camRef.current.zoom * (e.deltaY < 0 ? 1.12 : 0.89));
          }}
        />

        {/* Floating Zoom Bar */}
        <div className="obs-canvas-zoom-box">
          <button className="obs-icon-btn" title="Уменьшить" onClick={() => setZoom(camRef.current.zoom * 0.85)}>
            <Minus size={14} />
          </button>
          <span style={{ minWidth: 38, textAlign: 'center', fontWeight: 600 }}>{zoomPct}%</span>
          <button className="obs-icon-btn" title="Увеличить" onClick={() => setZoom(camRef.current.zoom * 1.15)}>
            <Plus size={14} />
          </button>
          <button className="obs-icon-btn" title="Центрировать" onClick={resetView}>
            <Crosshair size={14} />
          </button>
        </div>

        {/* Selected Node Inspector Card */}
        {selectedNode && (
          <div
            style={{
              position: 'absolute',
              bottom: 14,
              right: 14,
              width: 310,
              maxWidth: 'calc(100% - 28px)',
              background: 'var(--pg-bg-2)',
              border: '1px solid var(--pg-accent-line)',
              borderRadius: 12,
              padding: 14,
              boxShadow: 'var(--pg-shadow-2)',
              zIndex: 8,
            }}
            className="pg-stack"
          >
            <div className="pg-between">
              <span className="pg-chip" style={{ color: selectedNode.color }}>
                <GitFork size={12} /> {KIND_META[selectedNode.kind].label}
              </span>
              <button className="obs-icon-btn" onClick={() => setSelectedId(null)}>
                <X size={14} />
              </button>
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{selectedNode.label}</div>
              <div className="pg-hint" style={{ fontSize: 12 }}>{selectedNode.sub}</div>
            </div>
            {selectedNeighbors.length > 0 && (
              <div>
                <div className="pg-hint" style={{ fontSize: 11.5, marginBottom: 6 }}>
                  Связанные узлы ({selectedNeighbors.length}):
                </div>
                <div className="pg-row" style={{ gap: 5, maxHeight: 90, overflowY: 'auto' }}>
                  {selectedNeighbors.map((nb) => (
                    <button
                      key={nb.id}
                      className="pg-chip"
                      style={{ cursor: 'pointer', fontSize: 11.5 }}
                      onClick={() => setSelectedId(nb.id)}
                    >
                      {nb.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <button className="pg-btn pg-btn-primary pg-btn-sm" onClick={() => openNodeTarget(selectedNode)}>
              <ExternalLink size={13} /> Открыть в Kairos OS
            </button>
          </div>
        )}

        {/* Collapsible Physics Popover */}
        {showPhysics && (
          <div
            style={{
              position: 'absolute',
              top: 52,
              right: 12,
              width: 240,
              background: 'var(--pg-bg-2)',
              border: '1px solid var(--pg-accent-line)',
              borderRadius: 12,
              padding: 14,
              boxShadow: 'var(--pg-shadow-2)',
              zIndex: 9,
            }}
            className="pg-stack"
          >
            <div className="pg-field-label">Настройки физики графа</div>
            <label className="pg-between" style={{ fontSize: 12.5 }}>
              <span>Стрелки связей</span>
              <input type="checkbox" checked={showArrows} onChange={(e) => setShowArrows(e.target.checked)} />
            </label>
            <div className="pg-field">
              <label className="pg-field-label">Отталкивание ({repelForce})</label>
              <input type="range" min={120} max={560} step={10} value={repelForce} onChange={(e) => setRepelForce(Number(e.target.value))} />
            </div>
            <div className="pg-field">
              <label className="pg-field-label">Длина связей ({linkDistance})</label>
              <input type="range" min={60} max={240} step={5} value={linkDistance} onChange={(e) => setLinkDistance(Number(e.target.value))} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
