import type { Player } from '../types/game';

export function formatCurrency(millions: number): string {
  const abs = Math.abs(millions);
  const sign = millions < 0 ? '-' : '';
  if (abs >= 1) return `${sign}€${abs.toFixed(abs >= 100 ? 0 : 1)}M`;
  return `${sign}€${Math.round(abs * 1000)}k`;
}

export function formatWage(thousandsPerWeek: number): string {
  return `€${Math.round(thousandsPerWeek)}k/wk`;
}

export function formatDeltaPercent(current: number, prev: number): { text: string; dir: 'up' | 'down' | 'flat' } {
  if (prev <= 0) return { text: '0.0%', dir: 'flat' };
  const pct = ((current - prev) / prev) * 100;
  if (Math.abs(pct) < 0.2) return { text: '0.0%', dir: 'flat' };
  return {
    text: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`,
    dir: pct > 0 ? 'up' : 'down',
  };
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

export function getAvgRating(player: Player): number | null {
  if (player.stats.ratingCount === 0) return null;
  return Number((player.stats.ratingSum / player.stats.ratingCount).toFixed(2));
}

export function getScoutedOverallRange(player: Player, isUserPlayer: boolean): string {
  if (isUserPlayer || player.scoutProgress >= 90) {
    return String(player.overall);
  }
  const uncertainty =
    player.scoutProgress >= 75
      ? 1
      : player.scoutProgress >= 55
        ? 2
        : player.scoutProgress >= 35
          ? 4
          : 5;
  const lo = Math.max(45, player.overall - uncertainty);
  const hi = Math.min(99, player.overall + uncertainty);
  return `${lo}–${hi}`;
}

export function getScoutedPotentialRange(player: Player, isUserPlayer: boolean): string {
  if (isUserPlayer || player.scoutProgress >= 90) {
    return String(player.potential);
  }
  const uncertainty =
    player.scoutProgress >= 75
      ? 2
      : player.scoutProgress >= 55
        ? 4
        : player.scoutProgress >= 35
          ? 6
          : player.scoutProgress >= 15
            ? 8
            : null;
  if (uncertainty === null) return 'Unknown';
  const lo = Math.max(player.overall, player.potential - uncertainty);
  const hi = Math.min(99, player.potential + uncertainty);
  return lo === hi ? String(lo) : `${lo}–${hi}`;
}

export function getSeasonLabel(season: number): string {
  const startYear = 2025 + season;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}/${endShort}`;
}

export function getWeekDateLabel(season: number, week: number): string {
  // Season 1 starts August 2026 (2026/27 European campaign)
  const yearStart = 2025 + season;
  const startDate = new Date(yearStart, 7, 16); // Aug 16
  startDate.setDate(startDate.getDate() + (week - 1) * 7);
  return startDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function getRatingToneClass(rating: number): string {
  if (rating >= 8.0) return 'text-emerald-400';
  if (rating >= 7.1) return 'text-sky-400';
  if (rating >= 6.4) return 'text-zinc-200';
  if (rating >= 5.8) return 'text-amber-400';
  return 'text-rose-400';
}

export function getOverallToneClass(ovr: number): string {
  if (ovr >= 82) return 'text-emerald-400';
  if (ovr >= 75) return 'text-sky-400';
  if (ovr >= 68) return 'text-zinc-100';
  return 'text-zinc-400';
}

function hashPlayerSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export interface PlayerBio {
  preferredFoot: 'Left' | 'Right' | 'Both';
  weakFoot: 1 | 2 | 3 | 4 | 5;
  heightCm: number;
  weightKg: number;
  shirtNumber: number;
}

export function getPlayerBio(player: Player): PlayerBio {
  const h = hashPlayerSeed(player.id + player.name);

  let preferredFoot: 'Left' | 'Right' | 'Both' = player.preferredFoot ?? 'Right';
  if (!player.preferredFoot) {
    const roll = h % 100;
    if (player.position === 'LB') preferredFoot = roll < 82 ? 'Left' : roll < 92 ? 'Both' : 'Right';
    else if (player.position === 'RB') preferredFoot = roll < 85 ? 'Right' : roll < 95 ? 'Both' : 'Left';
    else if (player.position === 'LW' || player.position === 'RW') {
      const cutIn = player.preferredRole === 'Inside Forward' || player.preferredRole === 'Inverted Winger';
      if (player.position === 'RW' && cutIn) preferredFoot = roll < 68 ? 'Left' : roll < 86 ? 'Both' : 'Right';
      else if (player.position === 'LW' && cutIn) preferredFoot = roll < 72 ? 'Right' : roll < 90 ? 'Both' : 'Left';
      else preferredFoot = roll < 26 ? 'Left' : roll < 38 ? 'Both' : 'Right';
    } else if (player.position === 'CB') {
      preferredFoot = roll < 28 ? 'Left' : roll < 36 ? 'Both' : 'Right';
    } else {
      preferredFoot = roll < 22 ? 'Left' : roll < 34 ? 'Both' : 'Right';
    }
  }

  const weakFoot: 1 | 2 | 3 | 4 | 5 =
    player.weakFoot ??
    (preferredFoot === 'Both'
      ? 5
      : ((h >> 4) % 100) < 12
        ? 4
        : ((h >> 4) % 100) < 55
          ? 3
          : 2);

  const heightRanges: Record<Player['position'], [number, number]> = {
    GK: [186, 199],
    CB: [183, 196],
    LB: [173, 184],
    RB: [173, 184],
    DM: [175, 189],
    CM: [173, 187],
    AM: [168, 183],
    LW: [168, 183],
    RW: [168, 183],
    ST: [177, 194],
  };
  const [minH, maxH] = heightRanges[player.position] ?? [174, 186];
  const heightCm = player.heightCm ?? (minH + ((h >> 7) % (maxH - minH + 1)));
  const weightKg = player.weightKg ?? Math.round(heightCm - 104 + ((h >> 11) % 9) - 2 + (player.attributes.physical > 78 ? 3 : 0));

  const shirtRanges: Record<Player['position'], number[]> = {
    GK: [1, 13, 23, 30],
    CB: [2, 4, 5, 6, 15, 24],
    LB: [3, 12, 19, 25, 33],
    RB: [2, 12, 20, 22, 28],
    DM: [4, 6, 16, 21, 26],
    CM: [6, 8, 14, 17, 29],
    AM: [10, 11, 14, 20, 21],
    LW: [7, 11, 17, 27],
    RW: [7, 11, 18, 22],
    ST: [9, 10, 11, 18, 19, 27],
  };
  const pool = shirtRanges[player.position] ?? [15, 16, 17, 24, 25];
  const shirtNumber = player.shirtNumber ?? pool[(h >> 13) % pool.length];

  return { preferredFoot, weakFoot, heightCm, weightKg, shirtNumber };
}

