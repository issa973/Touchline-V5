import { DEFAULT_INDIVIDUAL_INSTRUCTIONS, DEFAULT_TACTICAL_SLIDERS, getEffectiveFormationSlots } from '../../data/formations';
import type { TacticsConfig } from '../../types/game';

interface MiniPitchDiagramProps {
  tactics: TacticsConfig;
  compact?: boolean;
  className?: string;
}

/**
 * Compact SVG tactical pitch diagram driven live by formation, defensive line,
 * attacking width, pressing height, mentality, and individual slot arrows.
 */
export function MiniPitchDiagram({ tactics, compact = false, className = '' }: MiniPitchDiagramProps) {
  const slots = getEffectiveFormationSlots(tactics);
  const s = tactics.sliders ?? DEFAULT_TACTICAL_SLIDERS;
  const widthSpread = 0.8 + (s.width / 100) * 0.34;
  const mentShift = ((50 - s.mentality) / 50) * 6;
  const defLineY = 84 - (s.defensiveLine / 100) * 28;
  const pressBandBottom = Math.max(22, 62 - (s.pressing / 100) * 40);

  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-zinc-800 bg-[#0d1f18] ${
        compact ? 'aspect-[4/3] w-full max-w-[140px]' : 'aspect-[4/3] w-full'
      } ${className}`}
      title={`${tactics.formation} · ${tactics.passing} · ${tactics.defensiveLine} line · ${tactics.pressing} · ${tactics.width} · ${tactics.tempo} tempo · ${tactics.transition}`}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full block">
        {[0, 20, 40, 60, 80].map((y, i) => (
          <rect key={y} x="0" y={y} width="100" height="20" fill={i % 2 === 0 ? '#0e241b' : '#10291f'} />
        ))}

        {/* Pressing engagement zone tint */}
        <rect
          x="3"
          y="3"
          width="94"
          height={Math.max(10, pressBandBottom - 3)}
          fill="#10b981"
          fillOpacity={0.05 + (s.pressing / 100) * 0.1}
        />

        {/* Pitch lines */}
        <rect x="3" y="3" width="94" height="94" fill="none" stroke="#34d399" strokeOpacity="0.28" strokeWidth="0.6" />
        <line x1="3" y1="50" x2="97" y2="50" stroke="#34d399" strokeOpacity="0.28" strokeWidth="0.6" />
        <circle cx="50" cy="50" r="10" fill="none" stroke="#34d399" strokeOpacity="0.28" strokeWidth="0.6" />
        <rect x="24" y="3" width="52" height="16" fill="none" stroke="#34d399" strokeOpacity="0.28" strokeWidth="0.6" />
        <rect x="24" y="81" width="52" height="16" fill="none" stroke="#34d399" strokeOpacity="0.28" strokeWidth="0.6" />

        {/* Defensive line indicator */}
        <line
          x1="4"
          y1={defLineY}
          x2="96"
          y2={defLineY}
          stroke="#38bdf8"
          strokeOpacity="0.65"
          strokeWidth="0.8"
          strokeDasharray="2.5 2"
        />

        {/* Individual movement vectors */}
        {!compact &&
          slots.map((slot, idx) => {
            const ins = tactics.slotInstructions?.[idx] ?? DEFAULT_INDIVIDUAL_INSTRUCTIONS;
            const x = slot.position === 'GK' ? 50 : Math.max(9, Math.min(91, 50 + (slot.x - 50) * widthSpread));
            const y = Math.max(10, Math.min(91, slot.y + (slot.position === 'GK' ? 0 : mentShift)));
            let dx = 0;
            let dy = 0;
            if (ins.forwardRuns === 'get-forward') dy -= 10;
            if (ins.forwardRuns === 'stay-back') dy += 8;
            if (ins.flankBehavior === 'cut-inside') dx = x < 50 ? 8 : x > 50 ? -8 : 0;
            if (ins.flankBehavior === 'stay-wider') dx = x < 50 ? -6 : x > 50 ? 6 : 0;
            if (dx === 0 && dy === 0) return null;
            return (
              <line
                key={`v-${idx}`}
                x1={x}
                y1={y}
                x2={Math.max(5, Math.min(95, x + dx))}
                y2={Math.max(5, Math.min(95, y + dy))}
                stroke={ins.forwardRuns === 'stay-back' ? '#38bdf8' : '#34d399'}
                strokeWidth="1"
                strokeOpacity="0.8"
              />
            );
          })}

        {/* Formation Nodes */}
        {slots.map((slot, idx) => {
          const x = slot.position === 'GK' ? 50 : Math.max(9, Math.min(91, 50 + (slot.x - 50) * widthSpread));
          const y = Math.max(10, Math.min(91, slot.y + (slot.position === 'GK' ? 0 : mentShift)));
          const isGk = slot.position === 'GK';
          return (
            <circle
              key={idx}
              cx={x}
              cy={y}
              r={compact ? 3.2 : 3.6}
              fill={isGk ? '#f59e0b' : '#10b981'}
              fillOpacity="0.92"
              stroke="#0b0f14"
              strokeWidth="0.9"
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute bottom-1 left-1.5 rounded bg-[#0b0f14]/80 px-1.5 py-0.5 font-mono text-[8px] font-semibold text-zinc-200">
        {tactics.formation}
      </div>
    </div>
  );
}
