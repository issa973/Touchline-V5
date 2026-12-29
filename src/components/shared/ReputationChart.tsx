import type { ReputationPoint } from '../../utils/career';

interface ReputationChartProps {
  startRep: number;
  currentRep: number;
  points: ReputationPoint[];
  season: number;
  selectedSeason: number | null;
  onSelectSeason: (season: number | null) => void;
}

const TIER_LINES = [
  { val: 82, label: 'Elite 82' },
  { val: 68, label: 'Top-Flight 68' },
  { val: 52, label: 'Continental 52' },
  { val: 38, label: 'Div 2 38' },
];

export function ReputationChart({
  startRep,
  currentRep,
  points,
  season,
  selectedSeason,
  onSelectSeason,
}: ReputationChartProps) {
  const width = 620;
  const height = 196;
  const padL = 42;
  const padR = 54;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const nodes: Array<{
    key: string;
    label: string;
    rep: number;
    delta: number | null;
    seasonNum: number | null;
    clubName?: string;
    outcome?: string;
  }> = [
    { key: 'start', label: 'Start', rep: startRep, delta: null, seasonNum: null },
    ...points.map((p) => ({
      key: `s-${p.season}`,
      label: `S${p.season}`,
      rep: p.repAfter,
      delta: p.repDelta,
      seasonNum: p.season,
      clubName: p.clubName,
      outcome: p.outcome,
    })),
  ];

  // Ensure a clean baseline line even during Season 1 before the first rollover
  const isFreshSeason = points.length === 0;
  const yMinRaw = Math.min(25, startRep - 10, currentRep - 10, ...points.map((p) => p.repAfter - 8));
  const yMaxRaw = Math.max(88, startRep + 10, currentRep + 10, ...points.map((p) => p.repAfter + 8));
  const yMin = Math.max(15, Math.floor(yMinRaw / 5) * 5);
  const yMax = Math.min(99, Math.ceil(yMaxRaw / 5) * 5);
  const ySpan = Math.max(20, yMax - yMin);

  const toY = (val: number) => padT + innerH - ((val - yMin) / ySpan) * innerH;
  const toX = (idx: number, total: number) => {
    if (total <= 1) return padL + innerW * 0.5;
    return padL + (idx / (total - 1)) * innerW;
  };

  const renderNodes = isFreshSeason
    ? [
        { ...nodes[0], x: padL + innerW * 0.18, y: toY(startRep) },
        {
          key: 'live',
          label: `S${season} Now`,
          rep: currentRep,
          delta: null,
          seasonNum: null,
          x: padL + innerW * 0.82,
          y: toY(currentRep),
        },
      ]
    : nodes.map((n, i) => ({
        ...n,
        x: toX(i, nodes.length),
        y: toY(n.rep),
      }));

  const linePath = renderNodes
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${renderNodes[renderNodes.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${renderNodes[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[360px] h-[196px] select-none"
        role="img"
        aria-label="Season-by-season manager reputation trajectory chart"
      >
        <defs>
          <linearGradient id="repAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Tier threshold guides */}
        {TIER_LINES.filter((tl) => tl.val >= yMin && tl.val <= yMax).map((tl) => {
          const y = toY(tl.val);
          return (
            <g key={tl.val}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke="#27272a"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <text
                x={width - padR + 6}
                y={y + 3}
                fill="#71717a"
                fontSize="9"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {tl.label}
              </text>
              <text
                x={padL - 8}
                y={y + 3}
                fill="#52525b"
                fontSize="9"
                textAnchor="end"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {tl.val}
              </text>
            </g>
          );
        })}

        {/* Area fill */}
        <path d={areaPath} fill="url(#repAreaGrad)" />

        {/* Trajectory stroke */}
        <path
          d={linePath}
          fill="none"
          stroke={isFreshSeason ? '#52525b' : '#10b981'}
          strokeWidth="2.2"
          strokeDasharray={isFreshSeason ? '5 4' : undefined}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Nodes */}
        {renderNodes.map((pt) => {
          const isSelected = pt.seasonNum !== null && selectedSeason === pt.seasonNum;
          const color =
            pt.delta === null
              ? '#94a3b8'
              : pt.delta > 0
                ? '#10b981'
                : pt.delta < 0
                  ? '#f43f5e'
                  : '#a1a1aa';
          return (
            <g
              key={pt.key}
              className={pt.seasonNum !== null ? 'cursor-pointer' : undefined}
              onClick={() => {
                if (pt.seasonNum !== null) {
                  onSelectSeason(isSelected ? null : pt.seasonNum);
                }
              }}
            >
              {isSelected && (
                <circle cx={pt.x} cy={pt.y} r="9" fill={color} fillOpacity="0.18" />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected ? 5.2 : 4}
                fill="#0e141b"
                stroke={color}
                strokeWidth="2.2"
              />
              <text
                x={pt.x}
                y={pt.y - 9}
                fill={isSelected ? '#f4f4f5' : '#d4d4d8'}
                fontSize="10"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {pt.rep}
              </text>
              <text
                x={pt.x}
                y={height - 10}
                fill={isSelected ? '#34d399' : '#71717a'}
                fontSize="9.5"
                textAnchor="middle"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
