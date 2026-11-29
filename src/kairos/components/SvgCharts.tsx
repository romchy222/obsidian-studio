import React from 'react';
import { Sparkles } from 'lucide-react';
import { clamp, rankForLevel } from '../engine';

/* ================= RANK BADGE ================= */
export const RankBadge: React.FC<{ level: number }> = ({ level }) => {
  const r = rankForLevel(level);
  return (
    <span className="pg-rank" data-rank={r.id}>
      <span className="pg-rank-badge">
        {r.id === 'P' ? <Sparkles size={15} /> : r.id}
      </span>
      <span className="pg-rank-name">{r.id === 'P' ? 'Парагон' : `Ранг ${r.id}`}</span>
    </span>
  );
};

/* ================= PROGRESS RING ================= */
export const ProgressRing: React.FC<{
  value: number; // 0..1
  size?: number;
  stroke?: number;
  label?: string;
  color?: string;
}> = ({ value, size = 78, stroke = 8, label, color }) => {
  const v = clamp(value, 0, 1);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const mid = size / 2;
  return (
    <div className="pg-ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        <circle cx={mid} cy={mid} r={r} fill="none" stroke="var(--pg-bg-3)" strokeWidth={stroke} />
        <circle
          cx={mid}
          cy={mid}
          r={r}
          fill="none"
          stroke={color ?? 'var(--pg-accent)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c.toFixed(2)}
          strokeDashoffset={(c * (1 - v)).toFixed(2)}
          transform={`rotate(-90 ${mid} ${mid})`}
        />
      </svg>
      {label !== undefined && <div className="pg-ring-label">{label}</div>}
    </div>
  );
};

/* ================= 6-ATTRIBUTE RADAR CHART ================= */
export const RadarChart: React.FC<{
  items: Array<{ label: string; value: number; max: number; color: string }>;
  size?: number;
}> = ({ items, size = 250 }) => {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;
  const n = items.length;

  const pointAt = (i: number, frac: number) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return {
      x: cx + Math.cos(angle) * radius * frac,
      y: cy + Math.sin(angle) * radius * frac,
    };
  };

  const rings = [0.25, 0.5, 0.75, 1];
  const polyPoints = items
    .map((it, i) => {
      const p = pointAt(i, clamp(it.value / Math.max(1, it.max), 0.08, 1));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${size} ${size}`} style={{ width: '100%', maxWidth: size, display: 'block', margin: '0 auto' }}>
      {rings.map((rf) => {
        const pts = items
          .map((_, i) => {
            const p = pointAt(i, rf);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={rf}
            points={pts}
            fill="none"
            stroke="var(--pg-line-2)"
            strokeWidth={1}
          />
        );
      })}
      {items.map((it, i) => {
        const p = pointAt(i, 1);
        const lp = pointAt(i, 1.26);
        return (
          <g key={it.label}>
            <line x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="var(--pg-line-1)" strokeWidth={1} />
            <text
              x={lp.x}
              y={lp.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={11}
              fontWeight={600}
              fill="var(--pg-text-2)"
            >
              {it.label}
            </text>
          </g>
        );
      })}
      <polygon
        points={polyPoints}
        fill="rgba(var(--pg-accent-rgb), 0.25)"
        stroke="var(--pg-accent)"
        strokeWidth={2}
      />
      {items.map((it, i) => {
        const p = pointAt(i, clamp(it.value / Math.max(1, it.max), 0.08, 1));
        return <circle key={it.label} cx={p.x} cy={p.y} r={4} fill={it.color} />;
      })}
    </svg>
  );
};

/* ================= SVG LINE CHART ================= */
export const LineChart: React.FC<{
  series: Array<{
    name: string;
    color: string;
    points: Array<{ label: string; value: number }>;
  }>;
  height?: number;
  unit?: string;
  referenceLine?: number;
}> = ({ series, height = 220, unit = '', referenceLine }) => {
  const width = 720;
  const padL = 66;
  const padR = 18;
  const padT = 18;
  const padB = 28;
  const allVals = series.flatMap((s) => s.points.map((p) => p.value));
  if (referenceLine !== undefined) allVals.push(referenceLine);

  if (allVals.length === 0) {
    return <div className="pg-hint" style={{ padding: 24, textAlign: 'center' }}>Недостаточно данных для графика</div>;
  }

  let minV = Math.min(...allVals);
  let maxV = Math.max(...allVals);
  if (minV === maxV) {
    minV -= 1;
    maxV += 1;
  } else {
    const span = maxV - minV;
    minV = Math.max(0, minV - span * 0.12);
    maxV += span * 0.12;
  }

  const maxLen = Math.max(...series.map((s) => s.points.length), 2);
  const xFor = (idx: number, len: number) =>
    padL + ((width - padL - padR) * idx) / Math.max(1, len - 1);
  const yFor = (val: number) =>
    padT + (height - padT - padB) * (1 - (val - minV) / (maxV - minV));

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => minV + (maxV - minV) * t);
  const labels = series[0]?.points ?? [];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {ticks.map((tv, i) => {
        const y = yFor(tv);
        return (
          <g key={i}>
            <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="var(--pg-line-1)" strokeWidth={1} />
            <text x={padL - 8} y={y} textAnchor="end" dominantBaseline="central" fontSize={10.5} fill="var(--pg-text-3)">
              {Number.isInteger(tv) ? tv : tv.toFixed(1)}
              {unit}
            </text>
          </g>
        );
      })}

      {referenceLine !== undefined && (
        <line
          x1={padL}
          y1={yFor(referenceLine)}
          x2={width - padR}
          y2={yFor(referenceLine)}
          stroke="var(--pg-ok)"
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
      )}

      {series.map((s) => {
        if (s.points.length === 0) return null;
        const d = s.points
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i, s.points.length).toFixed(1)} ${yFor(p.value).toFixed(1)}`)
          .join(' ');
        return (
          <g key={s.name}>
            <path d={d} fill="none" stroke={s.color} strokeWidth={2.3} strokeLinejoin="round" />
            {s.points.map((p, i) => (
              <circle
                key={i}
                cx={xFor(i, s.points.length)}
                cy={yFor(p.value)}
                r={3.5}
                fill={s.color}
              >
                <title>{`${s.name} · ${p.label}: ${p.value}${unit}`}</title>
              </circle>
            ))}
          </g>
        );
      })}

      {labels.map((p, i) => {
        const step = Math.max(1, Math.ceil(maxLen / 7));
        if (i % step !== 0 && i !== labels.length - 1) return null;
        return (
          <text
            key={i}
            x={xFor(i, labels.length)}
            y={height - 8}
            textAnchor="middle"
            fontSize={10.5}
            fill="var(--pg-text-3)"
          >
            {p.label}
          </text>
        );
      })}
    </svg>
  );
};

/* ================= SVG BAR CHART ================= */
export const BarChart: React.FC<{
  items: Array<{ label: string; value: number; color?: string }>;
  height?: number;
  unit?: string;
}> = ({ items, height = 190, unit = '' }) => {
  const width = 680;
  const padL = 42;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const maxV = Math.max(...items.map((i) => i.value), 1);

  if (items.length === 0) {
    return <div className="pg-hint" style={{ padding: 20, textAlign: 'center' }}>Нет данных</div>;
  }

  const slotW = (width - padL - padR) / items.length;
  const barW = Math.min(44, slotW * 0.62);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {[0, 0.5, 1].map((t, i) => {
        const y = padT + (height - padT - padB) * (1 - t);
        const val = Math.round(maxV * t);
        return (
          <g key={i}>
            <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="var(--pg-line-1)" />
            <text x={padL - 6} y={y} textAnchor="end" dominantBaseline="central" fontSize={10} fill="var(--pg-text-3)">
              {val}
            </text>
          </g>
        );
      })}
      {items.map((it, i) => {
        const bh = ((height - padT - padB) * it.value) / maxV;
        const x = padL + i * slotW + (slotW - barW) / 2;
        const y = height - padB - bh;
        return (
          <g key={it.label}>
            <rect
              x={x}
              y={y}
              width={barW}
              height={Math.max(2, bh)}
              rx={4}
              fill={it.color ?? 'var(--pg-accent)'}
            >
              <title>{`${it.label}: ${it.value}${unit}`}</title>
            </rect>
            <text
              x={x + barW / 2}
              y={height - 10}
              textAnchor="middle"
              fontSize={10.5}
              fill="var(--pg-text-3)"
            >
              {it.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

/* ================= 26-WEEK HEATMAP ================= */
export const Heatmap26: React.FC<{
  cells: Array<{ date: string; ratio: number }>; // 182 cells (26 * 7)
}> = ({ cells }) => {
  const cols: Array<Array<{ date: string; ratio: number }>> = [];
  for (let w = 0; w < 26; w++) {
    cols.push(cells.slice(w * 7, w * 7 + 7));
  }
  const lvlClass = (r: number) =>
    r <= 0 ? '' : r < 0.3 ? 'l1' : r < 0.6 ? 'l2' : r < 0.85 ? 'l3' : 'l4';

  return (
    <div className="pg-heat-grid">
      {cols.map((col, wi) => (
        <div key={wi} className="pg-heat-col">
          {col.map((c) => (
            <div
              key={c.date}
              className={`pg-heat-cell ${lvlClass(c.ratio)}`}
              title={`${c.date}: ${Math.round(c.ratio * 100)}%`}
            />
          ))}
        </div>
      ))}
    </div>
  );
};
