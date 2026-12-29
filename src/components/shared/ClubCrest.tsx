import type { Club } from '../../types/game';

interface ClubCrestProps {
  club?: Pick<Club, 'shortName' | 'primaryColor' | 'secondaryColor' | 'name'>;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  sm: { box: 'h-6 w-6', fontSize: 10 },
  md: { box: 'h-8 w-8', fontSize: 11 },
  lg: { box: 'h-12 w-12', fontSize: 12 },
  xl: { box: 'h-16 w-16', fontSize: 13 },
};

export function ClubCrest({ club, size = 'md' }: ClubCrestProps) {
  const primary = club?.primaryColor ?? '#10b981';
  const secondary = club?.secondaryColor ?? '#0f172a';
  const label = club?.shortName ?? 'FC';
  const dim = SIZE_MAP[size];

  return (
    <svg
      viewBox="0 0 40 44"
      className={`${dim.box} shrink-0`}
      aria-label={club?.name ?? 'Club crest'}
    >
      <path
        d="M20 2 L36 7.5 L35 23 C34.5 32 28.5 38.5 20 42 C11.5 38.5 5.5 32 5 23 L4 7.5 Z"
        fill={secondary}
        stroke={primary}
        strokeWidth="2.4"
      />
      <path
        d="M20 6.5 L32 10.6 L31.2 22.8 C30.8 29.8 26.2 35 20 37.8 Z"
        fill={primary}
        fillOpacity="0.18"
      />
      <text
        x="20"
        y="25.5"
        textAnchor="middle"
        fill="#f1f5f9"
        fontSize={dim.fontSize}
        fontWeight="700"
        fontFamily="Barlow Condensed, sans-serif"
        letterSpacing="0.5"
      >
        {label.slice(0, 3)}
      </text>
    </svg>
  );
}
