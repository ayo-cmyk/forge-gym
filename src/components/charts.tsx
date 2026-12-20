import { useId } from 'react';

interface Pt { x: number; y: number; label?: string }

/** Platinum line with a soft fill; the latest point is indexed in red. */
export function LineChart({ points, height = 150, format = (v: number) => String(Math.round(v)) }: { points: Pt[]; height?: number; format?: (v: number) => string }) {
  const id = useId().replace(/:/g, '');
  const W = 340, H = height, padL = 6, padR = 6, padT = 16, padB = 22;
  if (points.length === 0) return <div className="empty small">No data yet</div>;
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (y1 - y0 < 1e-6) { y0 -= 1; y1 += 1; }
  const padY = (y1 - y0) * 0.15; y0 -= padY; y1 += padY;
  const sx = (x: number) => (x1 === x0 ? W / 2 : padL + ((x - x0) / (x1 - x0)) * (W - padL - padR));
  const sy = (y: number) => padT + (1 - (y - y0) / (y1 - y0)) * (H - padT - padB);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const area = `${d} L${sx(points[points.length - 1].x).toFixed(1)},${H - padB} L${sx(points[0].x).toFixed(1)},${H - padB} Z`;
  const last = points[points.length - 1];
  const grid = [0.25, 0.5, 0.75].map(f => padT + f * (H - padT - padB));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e5e4e2" stopOpacity="0.22" />
          <stop offset="1" stopColor="#e5e4e2" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8f8e8c" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      {grid.map(g => <line key={g} x1={0} x2={W} y1={g} y2={g} stroke="rgba(229,228,226,0.06)" />)}
      <path d={area} fill={`url(#f${id})`} />
      <path d={d} fill="none" stroke={`url(#s${id})`} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
      {points.length < 24 && points.slice(0, -1).map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={2.4} fill="#0e0e0f" stroke="#bdbcba" strokeWidth={1.4} />)}
      <circle cx={sx(last.x)} cy={sy(last.y)} r={9} fill="rgba(225,6,0,0.18)" />
      <circle cx={sx(last.x)} cy={sy(last.y)} r={4.5} fill="#e10600" />
      <text x={Math.min(sx(last.x), W - 4)} y={sy(last.y) - 12} textAnchor="end" fill="#e5e4e2" fontSize="13" fontFamily="Barlow Condensed" fontWeight={600}>{format(last.y)}</text>
      {points[0].label && <text x={padL} y={H - 4} fill="#6b6a68" fontSize="10.5">{points[0].label}</text>}
      {last.label && points.length > 1 && <text x={W - padR} y={H - 4} textAnchor="end" fill="#6b6a68" fontSize="10.5">{last.label}</text>}
    </svg>
  );
}

/** Vertical bars; the bar at `highlight` (default: last) is indexed in red. */
export function BarChart({ data, height = 140, highlight, format = (v: number) => String(Math.round(v)) }: { data: { label: string; value: number }[]; height?: number; highlight?: number; format?: (v: number) => string }) {
  const id = useId().replace(/:/g, '');
  const W = 340, H = height, padB = 20, padT = 18;
  const max = Math.max(1, ...data.map(d => d.value));
  const bw = W / data.length;
  const hi = highlight ?? data.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
      <defs>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f3f1" />
          <stop offset="1" stopColor="#6f6e6c" />
        </linearGradient>
        <linearGradient id={`r${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff3a2f" />
          <stop offset="1" stopColor="#8a0400" />
        </linearGradient>
      </defs>
      {data.map((d, i) => {
        const h = Math.max(d.value > 0 ? 4 : 2, (d.value / max) * (H - padB - padT));
        const x = i * bw + bw * 0.2, w = bw * 0.6, y = H - padB - h;
        return (
          <g key={i}>
            <rect x={x} y={y} width={w} height={h} rx={4} fill={d.value > 0 ? `url(#${i === hi ? 'r' : 'b'}${id})` : 'rgba(229,228,226,0.08)'} opacity={i === hi ? 1 : 0.8} />
            {i === hi && d.value > 0 && <text x={x + w / 2} y={y - 5} textAnchor="middle" fill="#e5e4e2" fontSize="12" fontFamily="Barlow Condensed" fontWeight={600}>{format(d.value)}</text>}
            <text x={x + w / 2} y={H - 5} textAnchor="middle" fill={i === hi ? '#e5e4e2' : '#6b6a68'} fontSize="10">{d.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function Sparkline({ values, width = 64, height = 22 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return <svg width={width} height={height} />;
  const min = Math.min(...values), max = Math.max(...values);
  const sx = (i: number) => (i / (values.length - 1)) * (width - 4) + 2;
  const sy = (v: number) => (max === min ? height / 2 : 2 + (1 - (v - min) / (max - min)) * (height - 4));
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
  return (
    <svg width={width} height={height}>
      <path d={d} fill="none" stroke="#bdbcba" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={sx(values.length - 1)} cy={sy(values[values.length - 1])} r={2.6} fill="#e10600" />
    </svg>
  );
}

/** Horizontal bars for muscle split. Largest is indexed in red. */
export function HBars({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map(d => d.value));
  const top = data.reduce((a, d, i) => (d.value > data[a].value ? i : a), 0);
  return (
    <div className="col" style={{ gap: 10 }}>
      {data.map((d, i) => (
        <div key={d.label} className="row" style={{ gap: 10 }}>
          <div className="small muted" style={{ width: 74 }}>{d.label}</div>
          <div className="grow" style={{ height: 8, borderRadius: 4, background: 'rgba(229,228,226,0.06)', overflow: 'hidden' }}>
            <div style={{
              width: `${(d.value / max) * 100}%`, height: '100%', borderRadius: 4,
              background: i === top && d.value > 0 ? 'linear-gradient(90deg,#8a0400,#ff2a1f)' : 'linear-gradient(90deg,#6f6e6c,#e5e4e2)'
            }} />
          </div>
          <div className="num small" style={{ width: 26, textAlign: 'right' }}>{Math.round(d.value)}</div>
        </div>
      ))}
    </div>
  );
}
