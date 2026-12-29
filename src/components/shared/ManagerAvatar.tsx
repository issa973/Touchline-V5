import { useId } from 'react';
import type { ManagerAppearance } from '../../types/game';

export const DEFAULT_MANAGER_APPEARANCE: ManagerAppearance = {
  outfit: 'suit-tie',
  suitColor: '#1e293b',
  accentColor: '#10b981',
  skinTone: '#d8a47f',
  hairStyle: 'short',
  hairColor: '#2c1e16',
  facialHair: 'stubble',
  glasses: false,
};

interface ManagerAvatarProps {
  appearance?: ManagerAppearance;
  clubColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-9 w-9',
  md: 'h-14 w-14',
  lg: 'h-24 w-24',
  xl: 'h-40 w-40',
};

function darkenHex(hex: string, amount = 0.2): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#111827';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function ManagerAvatar({ appearance, clubColor = '#10b981', size = 'md', className = '' }: ManagerAvatarProps) {
  const a: ManagerAppearance = { ...DEFAULT_MANAGER_APPEARANCE, ...appearance };
  const suitDark = darkenHex(a.suitColor, 0.28);
  const skinShadow = darkenHex(a.skinTone, 0.16);
  const badgeColor = a.outfit === 'tracksuit' ? clubColor : a.accentColor;

  const rawId = useId();
  const glowId = `mgr-glow-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-zinc-700/80 bg-gradient-to-b from-[#1a2433] via-[#111722] to-[#0b0f14] shrink-0 ${SIZE_MAP[size]} ${className}`}
    >
      <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden="true">
        {/* Subtle studio backlight */}
        <defs>
          <radialGradient id={glowId} cx="50%" cy="32%" r="60%">
            <stop offset="0%" stopColor={clubColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0b0f14" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="120" height="120" fill={`url(#${glowId})`} />

        {/* Body & Outfit */}
        {a.outfit === 'suit-tie' && (
          <g>
            {/* Jacket shoulders */}
            <path d="M16 122 C18 92, 34 83, 60 83 C86 83, 102 92, 104 122 Z" fill={a.suitColor} />
            {/* White shirt V */}
            <path d="M46 83 L60 112 L74 83 Z" fill="#f1f5f9" />
            {/* Lapels */}
            <path d="M44 83 L38 98 L60 118 L51 86 Z" fill={suitDark} />
            <path d="M76 83 L82 98 L60 118 L69 86 Z" fill={suitDark} />
            {/* Tie */}
            <path d="M56 84 L64 84 L63 91 L66 116 L60 120 L54 116 L57 91 Z" fill={badgeColor} />
            <polygon points="56,84 64,84 62,90 58,90" fill={darkenHex(badgeColor, 0.22)} />
            {/* Pocket square */}
            <polygon points="79,103 88,101 87,106 79,107" fill="#f8fafc" />
            {/* Collar tips */}
            <path d="M46 82 L57 90 L52 80 Z" fill="#ffffff" />
            <path d="M74 82 L63 90 L68 80 Z" fill="#ffffff" />
          </g>
        )}

        {a.outfit === 'casual-suit' && (
          <g>
            <path d="M16 122 C18 92, 34 83, 60 83 C86 83, 102 92, 104 122 Z" fill={a.suitColor} />
            {/* Open collar shirt */}
            <path d="M45 83 L60 114 L75 83 Z" fill="#e2e8f0" />
            <path d="M53 84 L60 99 L67 84 Z" fill={a.skinTone} />
            {/* Casual blazer lapels */}
            <path d="M43 84 L35 100 L58 118 L50 86 Z" fill={suitDark} />
            <path d="M77 84 L85 100 L62 118 L70 86 Z" fill={suitDark} />
            {/* Button accent */}
            <circle cx="84" cy="105" r="2.2" fill={badgeColor} />
            <path d="M47 81 L54 91 L46 88 Z" fill="#f8fafc" />
            <path d="M73 81 L66 91 L74 88 Z" fill="#f8fafc" />
          </g>
        )}

        {a.outfit === 'tracksuit' && (
          <g>
            <path d="M16 122 C18 91, 34 82, 60 82 C86 82, 102 91, 104 122 Z" fill={a.suitColor} />
            {/* Shoulder stripes */}
            <path d="M22 104 L43 85" stroke={badgeColor} strokeWidth="5" strokeLinecap="round" />
            <path d="M98 104 L77 85" stroke={badgeColor} strokeWidth="5" strokeLinecap="round" />
            {/* High zip collar */}
            <path d="M45 81 L75 81 L72 91 L48 91 Z" fill={suitDark} />
            <line x1="60" y1="84" x2="60" y2="120" stroke="#e2e8f0" strokeWidth="1.8" />
            {/* Club chest crest */}
            <circle cx="77" cy="103" r="6" fill={badgeColor} stroke="#f8fafc" strokeWidth="1.2" />
            <circle cx="77" cy="103" r="2.3" fill="#ffffff" opacity="0.85" />
          </g>
        )}

        {a.outfit === 'turtleneck' && (
          <g>
            <path d="M16 122 C18 92, 34 84, 60 84 C86 84, 102 92, 104 122 Z" fill={suitDark} />
            {/* Smart knit turtleneck */}
            <path d="M43 83 L77 83 L74 122 L46 122 Z" fill={a.suitColor} />
            <rect x="46" y="79" width="28" height="12" rx="4" fill={a.suitColor} stroke={darkenHex(a.suitColor, 0.25)} strokeWidth="1" />
            {/* Jacket lapels over turtleneck */}
            <path d="M43 84 L36 102 L46 120 L46 84 Z" fill={suitDark} />
            <path d="M77 84 L84 102 L74 120 L74 84 Z" fill={suitDark} />
            <line x1="48" y1="84" x2="72" y2="84" stroke={darkenHex(a.suitColor, 0.28)} strokeWidth="1" opacity="0.5" />
          </g>
        )}

        {a.outfit === 'overcoat' && (
          <g>
            {/* Long touchline overcoat */}
            <path d="M14 122 C16 88, 33 80, 60 80 C87 80, 104 88, 106 122 Z" fill={a.suitColor} />
            {/* Scarf */}
            <path d="M42 82 L78 82 L72 99 L60 105 L48 99 Z" fill={badgeColor} />
            <path d="M51 98 L58 122 L49 122 L46 102 Z" fill={darkenHex(badgeColor, 0.16)} />
            {/* Broad upturned coat collar */}
            <path d="M41 79 L32 95 L50 118 L47 85 Z" fill={suitDark} />
            <path d="M79 79 L88 95 L70 118 L73 85 Z" fill={suitDark} />
          </g>
        )}

        {/* Neck */}
        <path d="M50 69 L70 69 L71 86 C65 90, 55 90, 49 86 Z" fill={skinShadow} />
        <path d="M52 69 L68 69 L69 83 C64 86, 56 86, 51 83 Z" fill={a.skinTone} />

        {/* Ears */}
        <ellipse cx="36" cy="54" rx="4.5" ry="6.8" fill={skinShadow} />
        <ellipse cx="84" cy="54" rx="4.5" ry="6.8" fill={skinShadow} />

        {/* Back hair for long style */}
        {a.hairStyle === 'long' && (
          <path d="M32 45 C30 68, 31 82, 38 86 L82 86 C89 82, 90 68, 88 45 Z" fill={a.hairColor} />
        )}

        {/* Head */}
        <path
          d="M37 46 C37 26, 83 26, 83 46 C83 65, 74 79, 60 80 C46 79, 37 65, 37 46 Z"
          fill={a.skinTone}
        />

        {/* Hair Styles */}
        {a.hairStyle === 'short' && (
          <path
            d="M36 47 C36 25, 84 25, 84 47 L81 40 C74 34, 46 34, 39 40 Z"
            fill={a.hairColor}
          />
        )}
        {a.hairStyle === 'fade' && (
          <path
            d="M37 45 C38 24, 82 24, 83 45 L81 36 C70 30, 50 30, 39 36 Z"
            fill={a.hairColor}
          />
        )}
        {a.hairStyle === 'slick' && (
          <path
            d="M36 46 C35 23, 85 21, 84 46 C82 37, 74 32, 60 33 C48 33, 40 38, 36 46 Z"
            fill={a.hairColor}
          />
        )}
        {a.hairStyle === 'curly' && (
          <g fill={a.hairColor}>
            <circle cx="44" cy="33" r="9" />
            <circle cx="55" cy="27" r="10" />
            <circle cx="67" cy="28" r="10" />
            <circle cx="77" cy="34" r="9" />
            <circle cx="39" cy="41" r="7" />
            <circle cx="81" cy="41" r="7" />
          </g>
        )}
        {a.hairStyle === 'buzz' && (
          <path
            d="M37 46 C37 26, 83 26, 83 46 L81 39 C71 33, 49 33, 39 39 Z"
            fill={a.hairColor}
            opacity="0.55"
          />
        )}
        {a.hairStyle === 'long' && (
          <path
            d="M35 48 C34 22, 86 22, 85 48 C81 36, 70 31, 56 34 C46 36, 39 40, 35 48 Z"
            fill={a.hairColor}
          />
        )}

        {/* Facial Hair */}
        {a.facialHair === 'stubble' && (
          <path
            d="M41 61 C42 74, 51 80, 60 80 C69 80, 78 74, 79 61 C74 68, 66 71, 60 71 C54 71, 46 68, 41 61 Z"
            fill={a.hairColor}
            opacity="0.22"
          />
        )}
        {a.facialHair === 'beard' && (
          <g fill={a.hairColor}>
            <path d="M39 58 C40 76, 49 83, 60 83 C71 83, 80 76, 81 58 C78 65, 72 68, 60 68 C48 68, 42 65, 39 58 Z" />
            <path d="M53 66 Q60 63 67 66 L66 70 Q60 67 54 70 Z" />
          </g>
        )}
        {a.facialHair === 'goatee' && (
          <path d="M51 66 Q60 63 69 66 L67 79 Q60 82 53 79 Z" fill={a.hairColor} />
        )}
        {a.facialHair === 'mustache' && (
          <path d="M50 66 Q60 61 70 66 Q64 68 60 66 Q56 68 50 66 Z" fill={a.hairColor} />
        )}

        {/* Eyebrows */}
        <path d="M46 47 Q51 45 56 47" stroke={darkenHex(a.hairColor, 0.15)} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d="M64 47 Q69 45 74 47" stroke={darkenHex(a.hairColor, 0.15)} strokeWidth="2.4" strokeLinecap="round" fill="none" />

        {/* Eyes */}
        <ellipse cx="51" cy="52" rx="2.4" ry="2.2" fill="#0f172a" />
        <ellipse cx="69" cy="52" rx="2.4" ry="2.2" fill="#0f172a" />
        <circle cx="51.8" cy="51.3" r="0.7" fill="#ffffff" opacity="0.8" />
        <circle cx="69.8" cy="51.3" r="0.7" fill="#ffffff" opacity="0.8" />

        {/* Glasses */}
        {a.glasses && (
          <g stroke="#0f172a" strokeWidth="1.9" fill="rgba(148,163,184,0.12)">
            <rect x="44" y="48" width="13" height="9" rx="2.5" />
            <rect x="63" y="48" width="13" height="9" rx="2.5" />
            <line x1="57" y1="52" x2="63" y2="52" />
            <line x1="37" y1="51" x2="44" y2="51" strokeWidth="1.3" />
            <line x1="76" y1="51" x2="83" y2="51" strokeWidth="1.3" />
          </g>
        )}

        {/* Nose */}
        <path d="M60 51 L58 60 Q60 61.5 62.5 60" stroke={skinShadow} strokeWidth="1.6" strokeLinecap="round" fill="none" />

        {/* Confident mouth */}
        <path d="M54 68 Q60 70.5 66 68" stroke="#6b3b30" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.85" />
      </svg>
    </div>
  );
}
