import type { Club, Player } from '../../types/game';

interface PlayerAvatarProps {
  player: Player;
  club?: Club;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showBadge?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-9 w-9',
  md: 'h-14 w-14',
  lg: 'h-24 w-24',
  xl: 'h-40 w-40',
};

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function darkenHex(hex: string, amount = 0.25): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#1e293b';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function pickSkinPalette(nationality: string, seed: number): { skin: string; hair: string[] } {
  const nat = nationality.toLowerCase();
  const darkNats = ['nigeria', 'ghana', 'senegal', 'cameroon', 'ivory coast', 'dr congo', 'gambia', 'guinea', 'ecuador'];
  const medNats = ['brazil', 'colombia', 'argentina', 'uruguay', 'portugal', 'spain', 'italy', 'morocco', 'egypt', 'algeria', 'turkey', 'mexico', 'greece', 'venezuela', 'paraguay'];
  const eastNats = ['japan', 'south korea'];

  if (darkNats.includes(nat)) {
    const skins = ['#6e4326', '#5a341c', '#7c4c2c', '#4c2c17'];
    return { skin: skins[seed % skins.length], hair: ['#14100d', '#1c1512'] };
  }
  if (eastNats.includes(nat)) {
    const skins = ['#e2c09e', '#d9b48f', '#ebd0b3'];
    return { skin: skins[seed % skins.length], hair: ['#151518', '#221d1c'] };
  }
  if (medNats.includes(nat)) {
    const skins = ['#d8a984', '#c9936c', '#e0b796', '#b57d55'];
    return { skin: skins[seed % skins.length], hair: ['#1c1410', '#2c1e16', '#3d281c'] };
  }
  // UK / Northern & Central Europe
  const skins = ['#f0cbb0', '#e8be9e', '#ddb08e', '#c88d65', '#7f4f2d'];
  const hairPool =
    skins[seed % skins.length] === '#7f4f2d'
      ? ['#14100d', '#241913']
      : ['#2b1d14', '#4d3320', '#704e2c', '#b68f4f', '#1c1714'];
  return { skin: skins[seed % skins.length], hair: hairPool };
}

export function PlayerAvatar({ player, club, size = 'lg', showBadge = false, className = '' }: PlayerAvatarProps) {
  const seed = hashString(player.name + player.id);
  const { skin, hair: hairPalette } = pickSkinPalette(player.nationality, seed);
  const hairColor = hairPalette[(seed >> 3) % hairPalette.length];
  const skinShadow = darkenHex(skin, 0.16);
  const kitPrimary = club?.primaryColor ?? '#334155';
  const kitSecondary = club?.secondaryColor ?? '#94a3b8';
  const kitDark = darkenHex(kitPrimary, 0.22);

  const hairStyles = ['short', 'fade', 'crop', 'curly', 'slick', 'buzz'] as const;
  const hairStyle = hairStyles[(seed >> 5) % hairStyles.length];
  const hasBeard = player.age >= 23 && (seed % 5 === 0);
  const hasStubble = player.age >= 20 && !hasBeard && (seed % 3 === 0);
  const jawWidth = 22 + (seed % 4); // slight face shape variation
  const browTilt = (seed % 3) - 1;

  const frameBorder =
    player.overall >= 88
      ? 'border-amber-400/60 shadow-[0_0_24px_rgba(251,191,36,0.12)]'
      : player.overall >= 82
        ? 'border-emerald-500/50'
        : 'border-zinc-700/80';

  return (
    <div
      className={`relative overflow-hidden rounded-xl border bg-gradient-to-b from-[#1a2332] via-[#111824] to-[#0a0f16] shrink-0 ${frameBorder} ${SIZE_CLASSES[size]} ${className}`}
    >
      <svg viewBox="0 0 120 128" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`pl-bg-${player.id}`} cx="50%" cy="30%" r="65%">
            <stop offset="0%" stopColor={kitPrimary} stopOpacity="0.28" />
            <stop offset="100%" stopColor="#090d14" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="120" height="128" fill={`url(#pl-bg-${player.id})`} />

        {/* Football Jersey Shoulders */}
        <path d="M12 130 C14 96, 32 86, 60 86 C88 86, 106 96, 108 130 Z" fill={kitPrimary} />
        {/* Side shadow / panel */}
        <path d="M12 130 C15 103, 27 93, 40 90 L34 130 Z" fill={kitDark} opacity="0.65" />
        <path d="M108 130 C105 103, 93 93, 80 90 L86 130 Z" fill={kitDark} opacity="0.65" />
        {/* Subtle vertical/accent trim */}
        <path d="M46 88 L46 130" stroke={kitSecondary} strokeWidth="2.5" opacity="0.22" />
        <path d="M74 88 L74 130" stroke={kitSecondary} strokeWidth="2.5" opacity="0.22" />
        {/* Collar */}
        <path d="M45 85 C50 96, 70 96, 75 85 L71 84 C67 91, 53 91, 49 84 Z" fill={kitSecondary} />
        {/* Club Crest on chest */}
        <circle cx="77" cy="108" r="5.5" fill={kitSecondary} stroke={kitDark} strokeWidth="1.2" />
        <circle cx="77" cy="108" r="2.2" fill={kitPrimary} />
        {/* Subtle jersey number line */}
        <rect x="38" y="106" width="12" height="2" rx="1" fill={kitSecondary} opacity="0.45" />

        {/* Neck */}
        <path d="M49 69 L71 69 L72 87 C65 92, 55 92, 48 87 Z" fill={skinShadow} />
        <path d="M51 69 L69 69 L70 84 C64 87, 56 87, 50 84 Z" fill={skin} />

        {/* Ears */}
        <ellipse cx={60 - jawWidth - 1} cy="54" rx="4.2" ry="6.5" fill={skinShadow} />
        <ellipse cx={60 + jawWidth + 1} cy="54" rx="4.2" ry="6.5" fill={skinShadow} />

        {/* Head */}
        <path
          d={`M${60 - jawWidth} 45 C${60 - jawWidth} 24, ${60 + jawWidth} 24, ${60 + jawWidth} 45 C${60 + jawWidth} 64, ${60 + jawWidth * 0.65} 79, 60 80 C${60 - jawWidth * 0.65} 79, ${60 - jawWidth} 64, ${60 - jawWidth} 45 Z`}
          fill={skin}
        />
        {/* Subtle cheek highlight */}
        <ellipse cx="50" cy="59" rx="5" ry="2.5" fill="#ffffff" opacity="0.06" />
        <ellipse cx="70" cy="59" rx="5" ry="2.5" fill="#ffffff" opacity="0.06" />

        {/* Hair */}
        {hairStyle === 'short' && (
          <path d="M36 47 C36 24, 84 24, 84 47 L81 39 C74 33, 46 33, 39 39 Z" fill={hairColor} />
        )}
        {hairStyle === 'fade' && (
          <path d="M37 45 C37 22, 83 22, 83 45 L80 35 C69 29, 51 29, 40 35 Z" fill={hairColor} />
        )}
        {hairStyle === 'crop' && (
          <path d="M36 46 C36 24, 84 24, 84 46 L81 38 L72 41 L64 36 L55 41 L46 37 L39 40 Z" fill={hairColor} />
        )}
        {hairStyle === 'curly' && (
          <g fill={hairColor}>
            <circle cx="44" cy="32" r="9" />
            <circle cx="55" cy="26" r="9.5" />
            <circle cx="67" cy="27" r="9.5" />
            <circle cx="77" cy="33" r="8.5" />
            <circle cx="39" cy="40" r="6.5" />
            <circle cx="81" cy="40" r="6.5" />
          </g>
        )}
        {hairStyle === 'slick' && (
          <path d="M35 46 C35 21, 85 20, 85 46 C81 36, 72 31, 60 32 C47 32, 40 37, 35 46 Z" fill={hairColor} />
        )}
        {hairStyle === 'buzz' && (
          <path d="M37 45 C37 25, 83 25, 83 45 L81 38 C71 32, 49 32, 39 38 Z" fill={hairColor} opacity="0.52" />
        )}

        {/* Facial Hair */}
        {hasStubble && (
          <path d="M40 60 C41 74, 51 80, 60 80 C69 80, 79 74, 80 60 C75 67, 67 70, 60 70 C53 70, 45 67, 40 60 Z" fill={hairColor} opacity="0.22" />
        )}
        {hasBeard && (
          <path d="M39 58 C40 76, 49 82, 60 82 C71 82, 80 76, 81 58 C78 65, 71 68, 60 68 C49 68, 42 65, 39 58 Z" fill={hairColor} />
        )}

        {/* Eyebrows */}
        <path d={`M46 ${47 + browTilt} Q51 45 56 ${47 - browTilt * 0.5}`} stroke={darkenHex(hairColor, 0.15)} strokeWidth="2.3" strokeLinecap="round" fill="none" />
        <path d={`M64 ${47 - browTilt * 0.5} Q69 45 74 ${47 + browTilt}`} stroke={darkenHex(hairColor, 0.15)} strokeWidth="2.3" strokeLinecap="round" fill="none" />

        {/* Eyes */}
        <ellipse cx="51" cy="52" rx="2.3" ry="2.1" fill="#0f172a" />
        <ellipse cx="69" cy="52" rx="2.3" ry="2.1" fill="#0f172a" />
        <circle cx="51.7" cy="51.3" r="0.65" fill="#ffffff" opacity="0.8" />
        <circle cx="69.7" cy="51.3" r="0.65" fill="#ffffff" opacity="0.8" />

        {/* Nose */}
        <path d="M60 51 L58 60 Q60 61.5 62.5 60" stroke={skinShadow} strokeWidth="1.5" strokeLinecap="round" fill="none" />

        {/* Mouth */}
        <path d="M54 68 Q60 70 66 68" stroke="#6b3b30" strokeWidth="1.7" strokeLinecap="round" fill="none" opacity="0.8" />
      </svg>

      {showBadge && (
        <div className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 backdrop-blur">
          {player.position}
        </div>
      )}
    </div>
  );
}
