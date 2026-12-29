import { useState } from 'react';
import type { PlayerAttributes } from '../../types/game';

export interface XgTrendPoint {
  id: string;
  week: number;
  label: string;
  opponent: string;
  venue: 'H' | 'A';
  goalsFor: number;
  goalsAgainst: number;
  xgFor: number;
  xgAgainst: number;
}

interface XgTrendChartProps {
  points: XgTrendPoint[];
  mode: 'attack' | 'defense';
}

export function XgTrendChartSvg({ points, mode }: XgTrendChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center rounded-md border border-dashed border-zinc-800 bg-[#0b1016] px-4 text-center text-xs text-zinc-500">
        Play your first league match to unlock match-by-match xG tracking.
      </div>
    );
  }

  const width = 640;
  const height = 228;
  const padL = 34;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const isAtk = mode === 'attack';
  const actuals = points.map((p) => (isAtk ? p.goalsFor : p.goalsAgainst));
  const expected = points.map((p) => (isAtk ? p.xgFor : p.xgAgainst));
  const rawMax = Math.max(2.5, ...actuals, ...expected);
  const yMax = Math.ceil(rawMax * 2) / 2;

  const xFor = (i: number) =>
    points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
  const yFor = (val: number) => padT + plotH - (Math.max(0, val) / yMax) * plotH;

  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];
  const barW = Math.max(6, Math.min(20, (plotW / Math.max(points.length, 4)) * 0.42));

  const xgPath = expected
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(v).toFixed(1)}`)
    .join(' ');
  const actualPath = actuals
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(v).toFixed(1)}`)
    .join(' ');

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;
  const hActual = hovered ? (isAtk ? hovered.goalsFor : hovered.goalsAgainst) : 0;
  const hExp = hovered ? (isAtk ? hovered.xgFor : hovered.xgAgainst) : 0;
  const hDiff = isAtk ? hActual - hExp : hExp - hActual;

  const accentStroke = isAtk ? '#34d399' : '#fb7185';
  const barFill = isAtk ? 'rgba(52, 211, 153, 0.22)' : 'rgba(251, 113, 133, 0.22)';
  const xgStroke = '#38bdf8';

  return (
    <div className="space-y-2">
      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[360px]"
          role="img"
          aria-label={isAtk ? 'xG For vs Goals Scored trend chart' : 'xG Against vs Goals Conceded trend chart'}
        >
          {/* Horizontal gridlines */}
          {yTicks.map((t, idx) => {
            const y = yFor(t);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={y}
                  y2={y}
                  stroke={idx === 0 ? '#27313d' : '#1b2430'}
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#71717a"
                  fontSize={10}
                  fontFamily="ui-monospace, monospace"
                >
                  {t.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Actual goals / conceded bars */}
          {points.map((p, i) => {
            const cx = xFor(i);
            const val = actuals[i];
            const y = yFor(val);
            const h = Math.max(0, yFor(0) - y);
            const isHovered = hoverIdx === i;
            return (
              <rect
                key={p.id}
                x={cx - barW / 2}
                y={y}
                width={barW}
                height={h}
                rx={2}
                fill={isHovered ? (isAtk ? 'rgba(52,211,153,0.45)' : 'rgba(251,113,133,0.45)') : barFill}
              />
            );
          })}

          {/* Lines */}
          {points.length > 1 && (
            <>
              <path d={actualPath} fill="none" stroke={accentStroke} strokeWidth={1.75} strokeOpacity={0.9} />
              <path d={xgPath} fill="none" stroke={xgStroke} strokeWidth={2} strokeDasharray="4 3" />
            </>
          )}

          {/* Points & invisible hit targets */}
          {points.map((p, i) => {
            const cx = xFor(i);
            const showLabel = points.length <= 14 || i % Math.ceil(points.length / 12) === 0 || i === points.length - 1;
            return (
              <g
                key={p.id}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={cx}
                  cy={yFor(actuals[i])}
                  r={hoverIdx === i ? 4.5 : 3}
                  fill={accentStroke}
                />
                <circle
                  cx={cx}
                  cy={yFor(expected[i])}
                  r={hoverIdx === i ? 4.5 : 3}
                  fill={xgStroke}
                />
                {showLabel && (
                  <text
                    x={cx}
                    y={height - 12}
                    textAnchor="middle"
                    fill={hoverIdx === i ? '#e4e4e7' : '#71717a'}
                    fontSize={9.5}
                    fontFamily="ui-monospace, monospace"
                  >
                    {p.label}
                  </text>
                )}
                <rect
                  x={cx - Math.max(10, plotW / (points.length * 2))}
                  y={padT}
                  width={Math.max(20, plotW / points.length)}
                  height={plotH + padB}
                  fill="transparent"
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive legend / readout bar (never clipped) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-2 text-[11px] text-zinc-400">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-3 rounded-[1px]" style={{ backgroundColor: accentStroke }} />
            {isAtk ? 'Goals Scored' : 'Goals Conceded'}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-3.5 border-t-2 border-dashed border-sky-400" />
            {isAtk ? 'xG For' : 'xG Against'}
          </span>
        </div>
        {hovered ? (
          <div className="font-mono tabular-nums text-zinc-200">
            {hovered.label} vs {hovered.opponent} ({hovered.venue}) · {isAtk ? 'G' : 'GA'} {hActual} vs{' '}
            {isAtk ? 'xG' : 'xGA'} {hExp.toFixed(2)}{' '}
            <span className={hDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              ({hDiff >= 0 ? '+' : ''}
              {hDiff.toFixed(2)})
            </span>
          </div>
        ) : (
          <div className="text-zinc-500">Hover any matchweek for exact breakdown</div>
        )}
      </div>
    </div>
  );
}

export interface QuadrantClubPoint {
  id: string;
  name: string;
  shortName: string;
  gfpg: number;
  gapg: number;
  played: number;
  points: number;
  isUser: boolean;
  isNextOpp: boolean;
}

interface AttackDefenseQuadrantProps {
  clubs: QuadrantClubPoint[];
  leagueName: string;
}

export function AttackDefenseQuadrantSvg({ clubs, leagueName }: AttackDefenseQuadrantProps) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const activeClubs = clubs.filter((c) => c.played > 0);

  if (activeClubs.length === 0) {
    return (
      <div className="flex h-[260px] items-center justify-center rounded-md border border-dashed border-zinc-800 bg-[#0b1016] px-4 text-center text-xs text-zinc-500">
        No league matches completed in {leagueName} yet. The Attack vs. Defense quadrant populates after Week 1.
      </div>
    );
  }

  const width = 560;
  const height = 286;
  const padL = 44;
  const padR = 20;
  const padT = 22;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const avgGf = activeClubs.reduce((s, c) => s + c.gfpg, 0) / activeClubs.length;
  const avgGa = activeClubs.reduce((s, c) => s + c.gapg, 0) / activeClubs.length;

  const minGf = Math.max(0, Math.floor((Math.min(...activeClubs.map((c) => c.gfpg), avgGf - 0.5) - 0.15) * 4) / 4);
  const maxGf = Math.ceil((Math.max(...activeClubs.map((c) => c.gfpg), avgGf + 0.5) + 0.15) * 4) / 4;
  const minGa = Math.max(0, Math.floor((Math.min(...activeClubs.map((c) => c.gapg), avgGa - 0.5) - 0.15) * 4) / 4);
  const maxGa = Math.ceil((Math.max(...activeClubs.map((c) => c.gapg), avgGa + 0.5) + 0.15) * 4) / 4;

  const gfSpan = Math.max(0.5, maxGf - minGf);
  const gaSpan = Math.max(0.5, maxGa - minGa);

  const xFor = (gf: number) => padL + ((gf - minGf) / gfSpan) * plotW;
  // Inverted Y-axis: fewer goals conceded (stronger defense) at top
  const yFor = (ga: number) => padT + ((ga - minGa) / gaSpan) * plotH;

  const avgX = xFor(avgGf);
  const avgY = yFor(avgGa);

  const hovered = hoverId ? activeClubs.find((c) => c.id === hoverId) ?? null : null;
  const ordered = [...activeClubs].sort((a, b) => (a.isUser ? 2 : a.isNextOpp ? 1 : 0) - (b.isUser ? 2 : b.isNextOpp ? 1 : 0));

  return (
    <div className="space-y-2">
      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[360px]"
          role="img"
          aria-label={`${leagueName} Attack vs Defense scatter quadrant`}
        >
          {/* Dominant quadrant subtle tint */}
          <rect
            x={avgX}
            y={padT}
            width={Math.max(0, width - padR - avgX)}
            height={Math.max(0, avgY - padT)}
            fill="rgba(16, 185, 129, 0.06)"
          />
          {/* Struggling quadrant subtle tint */}
          <rect
            x={padL}
            y={avgY}
            width={Math.max(0, avgX - padL)}
            height={Math.max(0, padT + plotH - avgY)}
            fill="rgba(244, 63, 94, 0.04)"
          />

          {/* Outer frame */}
          <rect x={padL} y={padT} width={plotW} height={plotH} fill="none" stroke="#1f2937" strokeWidth={1} />

          {/* League-average crosshairs */}
          <line x1={avgX} x2={avgX} y1={padT} y2={padT + plotH} stroke="#334155" strokeWidth={1} strokeDasharray="3 3" />
          <line x1={padL} x2={padL + plotW} y1={avgY} y2={avgY} stroke="#334155" strokeWidth={1} strokeDasharray="3 3" />

          {/* Quadrant labels */}
          <text x={width - padR - 6} y={padT + 14} textAnchor="end" fill="#34d399" fontSize={9.5} fontWeight={600} opacity={0.85}>
            Dominant
          </text>
          <text x={padL + 6} y={padT + 14} textAnchor="start" fill="#94a3b8" fontSize={9.5} fontWeight={600} opacity={0.8}>
            Pragmatic / Solid
          </text>
          <text x={width - padR - 6} y={padT + plotH - 7} textAnchor="end" fill="#fbbf24" fontSize={9.5} fontWeight={600} opacity={0.8}>
            Chaotic / Open
          </text>
          <text x={padL + 6} y={padT + plotH - 7} textAnchor="start" fill="#fb7185" fontSize={9.5} fontWeight={600} opacity={0.8}>
            Struggling
          </text>

          {/* Axis ticks */}
          {[minGf, avgGf, maxGf].map((v, i) => (
            <text
              key={`x-${i}`}
              x={xFor(v)}
              y={padT + plotH + 15}
              textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
              fill="#71717a"
              fontSize={9.5}
              fontFamily="ui-monospace, monospace"
            >
              {v.toFixed(2)}
            </text>
          ))}
          {[minGa, avgGa, maxGa].map((v, i) => (
            <text
              key={`y-${i}`}
              x={padL - 7}
              y={yFor(v) + 3.5}
              textAnchor="end"
              fill="#71717a"
              fontSize={9.5}
              fontFamily="ui-monospace, monospace"
            >
              {v.toFixed(2)}
            </text>
          ))}
          <text x={padL + plotW / 2} y={height - 6} textAnchor="middle" fill="#a1a1aa" fontSize={10}>
            Goals Scored / Game →
          </text>
          <text
            x={12}
            y={padT + plotH / 2}
            textAnchor="middle"
            fill="#a1a1aa"
            fontSize={10}
            transform={`rotate(-90 12 ${padT + plotH / 2})`}
          >
            Tighter Defense ↑ (GA/gm)
          </text>

          {/* Club markers */}
          {ordered.map((c) => {
            const cx = xFor(c.gfpg);
            const cy = yFor(c.gapg);
            const isHovered = hoverId === c.id;
            const fill = c.isUser ? '#10b981' : c.isNextOpp ? '#38bdf8' : '#64748b';
            const radius = c.isUser ? 6.5 : c.isNextOpp ? 5.5 : isHovered ? 5 : 3.7;
            const showLabel = c.isUser || c.isNextOpp || isHovered;
            const alignEnd = cx > width - padR - 58;
            return (
              <g
                key={c.id}
                onMouseEnter={() => setHoverId(c.id)}
                onMouseLeave={() => setHoverId(null)}
                className="cursor-pointer"
              >
                {(c.isUser || c.isNextOpp) && (
                  <circle cx={cx} cy={cy} r={radius + 4} fill="none" stroke={fill} strokeWidth={1.5} strokeOpacity={0.45} />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill={fill}
                  fillOpacity={c.isUser || c.isNextOpp || isHovered ? 1 : 0.68}
                  stroke="#0b1016"
                  strokeWidth={1.2}
                />
                {showLabel && (
                  <text
                    x={alignEnd ? cx - 9 : cx + 9}
                    y={cy + 3.5}
                    textAnchor={alignEnd ? 'end' : 'start'}
                    fill={c.isUser ? '#6ee7b7' : c.isNextOpp ? '#7dd3fc' : '#e4e4e7'}
                    fontSize={10}
                    fontWeight={c.isUser || c.isNextOpp ? 700 : 500}
                  >
                    {c.shortName}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-2 text-[11px] text-zinc-400">
        <div className="flex items-center gap-3.5">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Your Club
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-400" />
            Next Opponent
          </span>
          <span className="text-zinc-500">Avg {avgGf.toFixed(2)} GF / {avgGa.toFixed(2)} GA</span>
        </div>
        {hovered ? (
          <div className="font-mono tabular-nums text-zinc-200">
            {hovered.name} · {hovered.gfpg.toFixed(2)} GF/g · {hovered.gapg.toFixed(2)} GA/g · {hovered.points} pts
          </div>
        ) : (
          <div className="text-zinc-500">Hover any dot to inspect club metrics</div>
        )}
      </div>
    </div>
  );
}

export interface GoalPeriodBucket {
  label: string;
  scored: number;
  conceded: number;
}

interface GoalTimingChartProps {
  periods: GoalPeriodBucket[];
  totalGoalsEvents: number;
}

export function GoalTimingChartSvg({ periods, totalGoalsEvents }: GoalTimingChartProps) {
  if (totalGoalsEvents === 0) {
    return (
      <div className="flex h-[170px] items-center justify-center rounded-md border border-dashed border-zinc-800 bg-[#0b1016] px-4 text-center text-xs text-zinc-500">
        Goal timing splits appear once matches with live goal events are played.
      </div>
    );
  }

  const maxVal = Math.max(2, ...periods.flatMap((p) => [p.scored, p.conceded]));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-6 gap-2 items-end h-[142px] pt-4 px-1">
        {periods.map((p) => {
          const sPct = Math.round((p.scored / maxVal) * 100);
          const cPct = Math.round((p.conceded / maxVal) * 100);
          return (
            <div key={p.label} className="flex flex-col items-center h-full justify-end gap-1.5">
              <div className="flex items-end gap-1 h-[98px] w-full justify-center">
                <div className="flex flex-col items-center gap-0.5 h-full justify-end">
                  <span className="font-mono text-[9.5px] text-emerald-400 tabular-nums">
                    {p.scored > 0 ? p.scored : ''}
                  </span>
                  <div
                    className="w-3 sm:w-4 rounded-t-[2px] bg-emerald-500/80"
                    style={{ height: p.scored > 0 ? `${Math.max(10, sPct)}%` : '2px', opacity: p.scored > 0 ? 1 : 0.18 }}
                  />
                </div>
                <div className="flex flex-col items-center gap-0.5 h-full justify-end">
                  <span className="font-mono text-[9.5px] text-rose-400 tabular-nums">
                    {p.conceded > 0 ? p.conceded : ''}
                  </span>
                  <div
                    className="w-3 sm:w-4 rounded-t-[2px] bg-rose-500/80"
                    style={{ height: p.conceded > 0 ? `${Math.max(10, cPct)}%` : '2px', opacity: p.conceded > 0 ? 1 : 0.18 }}
                  />
                </div>
              </div>
              <span className="font-mono text-[10px] text-zinc-400 whitespace-nowrap">{p.label}</span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between border-t border-zinc-800/70 pt-2 text-[11px] text-zinc-400">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2.5 rounded-[1px] bg-emerald-500/80" />
            Scored
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2.5 rounded-[1px] bg-rose-500/80" />
            Conceded
          </span>
        </div>
        <span className="font-mono text-zinc-500">{totalGoalsEvents} match events</span>
      </div>
    </div>
  );
}

const RADAR_AXES: Array<{ key: keyof PlayerAttributes; label: string }> = [
  { key: 'pace', label: 'Pace' },
  { key: 'shooting', label: 'Shooting' },
  { key: 'passing', label: 'Passing' },
  { key: 'dribbling', label: 'Dribbling' },
  { key: 'defending', label: 'Defending' },
  { key: 'physical', label: 'Physical' },
];

interface PlayerRadarComparisonProps {
  nameA: string;
  attrsA: PlayerAttributes;
  nameB: string;
  attrsB: PlayerAttributes;
}

export function PlayerRadarComparisonSvg({ nameA, attrsA, nameB, attrsB }: PlayerRadarComparisonProps) {
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 96;
  const levels = [40, 60, 80, 100];

  const pointAt = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / RADAR_AXES.length - Math.PI / 2;
    const clamped = Math.max(0, Math.min(100, value));
    const r = (clamped / 100) * maxR;
    return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
  };

  const polygonStr = (attrs: PlayerAttributes) =>
    RADAR_AXES.map((ax, i) => {
      const pt = pointAt(i, attrs[ax.key] ?? 50);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    }).join(' ');

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-12 items-center">
      <div className="md:col-span-6 flex justify-center">
        <svg viewBox={`0 0 ${size} ${size}`} className="h-auto w-full max-w-[290px]" role="img" aria-label={`Radar comparison between ${nameA} and ${nameB}`}>
          {/* Grid hexagons */}
          {levels.map((lvl) => {
            const pts = RADAR_AXES.map((_, i) => {
              const p = pointAt(i, lvl);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            }).join(' ');
            return <polygon key={lvl} points={pts} fill="none" stroke="#1e293b" strokeWidth={lvl === 100 ? 1.2 : 0.9} />;
          })}

          {/* Spokes & labels */}
          {RADAR_AXES.map((ax, i) => {
            const outer = pointAt(i, 100);
            const labelPt = pointAt(i, 122);
            return (
              <g key={ax.key}>
                <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#1e293b" strokeWidth={0.9} />
                <text
                  x={labelPt.x}
                  y={labelPt.y + 3.5}
                  textAnchor="middle"
                  fill="#a1a1aa"
                  fontSize={10.5}
                  fontWeight={600}
                >
                  {ax.label}
                </text>
              </g>
            );
          })}

          {/* Player B polygon */}
          <polygon
            points={polygonStr(attrsB)}
            fill="rgba(56, 189, 248, 0.18)"
            stroke="#38bdf8"
            strokeWidth={2}
          />
          {/* Player A polygon */}
          <polygon
            points={polygonStr(attrsA)}
            fill="rgba(16, 185, 129, 0.22)"
            stroke="#10b981"
            strokeWidth={2}
          />

          {/* Vertex dots */}
          {RADAR_AXES.map((ax, i) => {
            const pa = pointAt(i, attrsA[ax.key] ?? 50);
            const pb = pointAt(i, attrsB[ax.key] ?? 50);
            return (
              <g key={ax.key}>
                <circle cx={pb.x} cy={pb.y} r={3} fill="#38bdf8" />
                <circle cx={pa.x} cy={pa.y} r={3.2} fill="#10b981" />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Exact Attribute Delta Table */}
      <div className="md:col-span-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1.5 text-emerald-300 font-semibold truncate max-w-[46%]">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500 shrink-0" />
            <span className="truncate">{nameA}</span>
          </span>
          <span className="flex items-center gap-1.5 text-sky-300 font-semibold truncate max-w-[46%]">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-sky-400 shrink-0" />
            <span className="truncate">{nameB}</span>
          </span>
        </div>
        <div className="divide-y divide-zinc-800/70 rounded-md border border-zinc-800 bg-[#0b1016]">
          {RADAR_AXES.map((ax) => {
            const va = Math.round(attrsA[ax.key] ?? 0);
            const vb = Math.round(attrsB[ax.key] ?? 0);
            const diff = va - vb;
            return (
              <div key={ax.key} className="grid grid-cols-12 items-center px-3 py-2 text-xs">
                <span className="col-span-4 text-zinc-300 font-medium">{ax.label}</span>
                <span className="col-span-2 text-right font-mono font-bold text-emerald-400 tabular-nums">{va}</span>
                <span className="col-span-2 text-right font-mono text-sky-300 tabular-nums">{vb}</span>
                <span
                  className={`col-span-4 text-right font-mono text-[11px] font-semibold tabular-nums ${
                    diff > 0 ? 'text-emerald-400' : diff < 0 ? 'text-rose-400' : 'text-zinc-500'
                  }`}
                >
                  {diff > 0 ? `+${diff}` : diff === 0 ? '0' : diff}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
