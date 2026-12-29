export type SkinId =
  | 'club'
  | 'obsidian'
  | 'champions'
  | 'broadcast-gold'
  | 'tactical-slate'
  | 'light'
  | 'pink'
  | 'sakura'
  | 'violet'
  | 'sunset'
  | 'ocean';

export type FontScaleId = 'compact' | 'normal' | 'large';
export type SurfaceStyleId = 'glass' | 'elevated' | 'matte';
export type HeaderFontId = 'sans' | 'display' | 'editorial';

export interface ClubThemeColors {
  primaryColor: string;
  secondaryColor?: string;
}

export interface SkinDef {
  id: SkinId;
  name: string;
  tagline: string;
  isLight: boolean;
  isDynamic?: boolean;
  preview: [string, string, string]; // [bg, surface, accent]
  defaultAccent: string;
  defaultAccent2: string;
  defaultText: string;
}

export interface SurfaceStyleDef {
  id: SurfaceStyleId;
  name: string;
  tagline: string;
}

export interface HeaderFontDef {
  id: HeaderFontId;
  name: string;
  tagline: string;
  sample: string;
  fontFamily: string;
}

export const SURFACE_STYLES: SurfaceStyleDef[] = [
  {
    id: 'glass',
    name: 'Stadium Glass',
    tagline: 'Specular top edges, soft blur on sticky bars & ambient header glow',
  },
  {
    id: 'elevated',
    name: 'Broadcast Elevated',
    tagline: 'Layered card gradients, deep drop shadows & crisp accent highlights',
  },
  {
    id: 'matte',
    name: 'Tactical Matte',
    tagline: 'Ultra-clean flat high-contrast panels built for data density',
  },
];

export const HEADER_FONTS: HeaderFontDef[] = [
  {
    id: 'sans',
    name: 'Modern Sans',
    tagline: 'Clean geometric hierarchy',
    sample: 'MATCHWEEK 12',
    fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
  },
  {
    id: 'display',
    name: 'Broadcast Display',
    tagline: 'Condensed matchday broadcast',
    sample: 'MATCHWEEK 12',
    fontFamily: '"Barlow Condensed", system-ui, sans-serif',
  },
  {
    id: 'editorial',
    name: 'Editorial',
    tagline: 'Classic football magazine serif',
    sample: 'Matchweek 12',
    fontFamily: '"Fraunces", Georgia, serif',
  },
];

export const SKINS: SkinDef[] = [
  {
    id: 'club',
    name: 'Club Identity',
    tagline: 'Auto-tints to your managed club’s kit colors',
    isLight: false,
    isDynamic: true,
    preview: ['#0c0d12', '#151822', '#c8102e'],
    defaultAccent: '#10b981',
    defaultAccent2: '#94a3b8',
    defaultText: '#f4f6fa',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Pitch',
    tagline: 'Signature dark stadium neon emerald',
    isLight: false,
    preview: ['#080c13', '#121a28', '#10b981'],
    defaultAccent: '#10b981',
    defaultAccent2: '#06b6d4',
    defaultText: '#eef4fb',
  },
  {
    id: 'champions',
    name: 'Champions Night',
    tagline: 'European midnight navy, starlight blue & silver',
    isLight: false,
    preview: ['#060a16', '#101a34', '#3b82f6'],
    defaultAccent: '#3b82f6',
    defaultAccent2: '#cbd5e1',
    defaultText: '#f1f5ff',
  },
  {
    id: 'broadcast-gold',
    name: 'Broadcast Gold',
    tagline: 'Carbon charcoal, warm gold & crisp ivory',
    isLight: false,
    preview: ['#0e0e10', '#19191d', '#e5b94c'],
    defaultAccent: '#e5b94c',
    defaultAccent2: '#faf6ed',
    defaultText: '#faf6ed',
  },
  {
    id: 'tactical-slate',
    name: 'Tactical Slate',
    tagline: 'Clean matte graphite with cool cyan/ice accents',
    isLight: false,
    preview: ['#111418', '#1b2027', '#38bdf8'],
    defaultAccent: '#38bdf8',
    defaultAccent2: '#e2e8f0',
    defaultText: '#eef2f6',
  },
  {
    id: 'light',
    name: 'Daylight Crisp',
    tagline: 'Clean bright porcelain studio light mode',
    isLight: true,
    preview: ['#f1f5fb', '#ffffff', '#047857'],
    defaultAccent: '#047857',
    defaultAccent2: '#0284c7',
    defaultText: '#0f172a',
  },
  {
    id: 'ocean',
    name: 'Electric Ocean',
    tagline: 'Deep sapphire bay & vivid aqua',
    isLight: false,
    preview: ['#05111d', '#0e243a', '#0ea5e9'],
    defaultAccent: '#0ea5e9',
    defaultAccent2: '#14b8a6',
    defaultText: '#f0f9ff',
  },
  {
    id: 'violet',
    name: 'Royal Aurora',
    tagline: 'Deep indigo with electric violet glow',
    isLight: false,
    preview: ['#0b091a', '#181436', '#8b5cf6'],
    defaultAccent: '#8b5cf6',
    defaultAccent2: '#ec4899',
    defaultText: '#f5f3ff',
  },
  {
    id: 'sunset',
    name: 'Solar Sunset',
    tagline: 'Warm obsidian amber & coral flames',
    isLight: false,
    preview: ['#140c08', '#241710', '#f97316'],
    defaultAccent: '#f97316',
    defaultAccent2: '#facc15',
    defaultText: '#fff7ed',
  },
  {
    id: 'pink',
    name: 'Cyber Pink',
    tagline: 'Bold magenta, rose & deep plum night',
    isLight: false,
    preview: ['#140717', '#24102b', '#ec4899'],
    defaultAccent: '#ec4899',
    defaultAccent2: '#a855f7',
    defaultText: '#fdf2f8',
  },
  {
    id: 'sakura',
    name: 'Sakura Blossom',
    tagline: 'Vibrant light blush pink & hot rose',
    isLight: true,
    preview: ['#fff0f6', '#fffafd', '#be185d'],
    defaultAccent: '#be185d',
    defaultAccent2: '#9333ea',
    defaultText: '#2c1022',
  },
];

export const CUSTOM_FONT_SWATCHES = [
  '#eef4fb',
  '#ffffff',
  '#0f172a',
  '#faf6ed',
  '#fde68a',
  '#fbcfe8',
  '#a7f3d0',
  '#bae6fd',
  '#ddd6fe',
  '#fed7aa',
];

export const CUSTOM_ACCENT_SWATCHES = [
  '#10b981',
  '#3b82f6',
  '#e5b94c',
  '#38bdf8',
  '#ec4899',
  '#8b5cf6',
  '#f97316',
  '#ef4444',
  '#14b8a6',
  '#22c55e',
];

export interface AppearancePrefs {
  skin: SkinId;
  surfaceStyle: SurfaceStyleId;
  headerFont: HeaderFontId;
  customFontColor: string | null;
  customAccentColor: string | null;
  fontScale: FontScaleId;
}

const STORAGE_KEY = 'touchline-appearance-v1';

export const DEFAULT_APPEARANCE_PREFS: AppearancePrefs = {
  skin: 'obsidian',
  surfaceStyle: 'glass',
  headerFont: 'display',
  customFontColor: null,
  customAccentColor: null,
  fontScale: 'normal',
};

export function loadAppearancePrefs(): AppearancePrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE_PREFS;
    const parsed = JSON.parse(raw) as Partial<AppearancePrefs>;
    const validSkin = SKINS.some((s) => s.id === parsed.skin) ? parsed.skin! : 'obsidian';
    const fontScale: FontScaleId =
      parsed.fontScale === 'compact' || parsed.fontScale === 'large' ? parsed.fontScale : 'normal';
    const surfaceStyle: SurfaceStyleId =
      parsed.surfaceStyle === 'elevated' || parsed.surfaceStyle === 'matte'
        ? parsed.surfaceStyle
        : 'glass';
    const headerFont: HeaderFontId =
      parsed.headerFont === 'sans' || parsed.headerFont === 'editorial'
        ? parsed.headerFont
        : 'display';
    return {
      skin: validSkin,
      surfaceStyle,
      headerFont,
      customFontColor: typeof parsed.customFontColor === 'string' ? parsed.customFontColor : null,
      customAccentColor: typeof parsed.customAccentColor === 'string' ? parsed.customAccentColor : null,
      fontScale,
    };
  } catch {
    return DEFAULT_APPEARANCE_PREFS;
  }
}

export function saveAppearancePrefs(prefs: AppearancePrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

/* ==================== COLOR & WCAG CONTRAST UTILITIES ==================== */

interface RGB {
  r: number;
  g: number;
  b: number;
}

export function normalizeHex(hex: string | undefined, fallback = '#10b981'): string {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toLowerCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toLowerCase();
  }
  return fallback;
}

function hexToRgb(hex: string): RGB {
  const n = normalizeHex(hex).slice(1);
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }: RGB): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const ratio = Math.max(0, Math.min(1, t));
  return rgbToHex({
    r: a.r + (b.r - a.r) * ratio,
    g: a.g + (b.g - a.g) * ratio,
    b: a.b + (b.b - a.b) * ratio,
  });
}

function srgbChannelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const light = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * Picks dark slate (#080c13) or crisp light (#f8fafc) foreground text
 * for maximum WCAG contrast on any filled button/badge background.
 */
export function getReadableTextOnColor(bgHex: string): '#080c13' | '#f8fafc' {
  const safeBg = normalizeHex(bgHex);
  const darkRatio = getContrastRatio(safeBg, '#080c13');
  const lightRatio = getContrastRatio(safeBg, '#f8fafc');
  return darkRatio >= lightRatio ? '#080c13' : '#f8fafc';
}

/**
 * Clamps an accent hex color toward white (on dark UIs) or dark slate (on light UIs)
 * until it meets the target WCAG contrast ratio against the card background.
 */
export function clampAccentForBackground(
  accentHex: string,
  bgHex: string,
  isLightBg: boolean,
  minRatio = 4.6,
): string {
  const start = normalizeHex(accentHex);
  if (getContrastRatio(start, bgHex) >= minRatio) return start;
  const target = isLightBg ? '#0f172a' : '#f8fafc';
  let current = start;
  for (let i = 1; i <= 20; i++) {
    current = mixHex(start, target, i * 0.045);
    if (getContrastRatio(current, bgHex) >= minRatio) return current;
  }
  return target;
}

/**
 * Ensures filled accent buttons always reach >= 4.6:1 contrast against their foreground text
 * (fixes mid-luminance dead zones such as pure saturated red #ef0107) while also maintaining
 * clear visual separation from the card background (>= 3.0:1).
 */
export function ensureReadableButtonAccent(
  accentHex: string,
  cardBgHex: string,
  isLightBg: boolean,
  minFgRatio = 4.6,
  minCardSep = 3.0,
): string {
  const candidate = clampAccentForBackground(accentHex, cardBgHex, isLightBg, minCardSep);
  const fg = getReadableTextOnColor(candidate);
  if (getContrastRatio(candidate, fg) >= minFgRatio) return candidate;

  // Try darkening slightly with crisp light text (#f8fafc) first — richer for football reds/blues
  for (let i = 1; i <= 14; i++) {
    const darker = mixHex(candidate, '#000000', i * 0.04);
    if (
      getContrastRatio(darker, '#f8fafc') >= minFgRatio &&
      getContrastRatio(darker, cardBgHex) >= minCardSep
    ) {
      return darker;
    }
  }
  // Otherwise lighten slightly with dark slate text (#080c13)
  for (let i = 1; i <= 14; i++) {
    const lighter = mixHex(candidate, '#ffffff', i * 0.04);
    if (
      getContrastRatio(lighter, '#080c13') >= minFgRatio &&
      getContrastRatio(lighter, cardBgHex) >= minCardSep
    ) {
      return lighter;
    }
  }
  return candidate;
}

/**
 * Ensures filled accent buttons remain visible and distinguished from dark/light cards
 * even when a club's primary kit color is pure black (e.g., Juventus/Newcastle) or pure white (e.g., Real Madrid).
 */
export function buildClubIdentityVars(clubColors?: ClubThemeColors) {
  const rawPrimary = normalizeHex(clubColors?.primaryColor, '#10b981');
  const rawSecondary = normalizeHex(clubColors?.secondaryColor, '#cbd5e1');
  const primaryLum = getRelativeLuminance(rawPrimary);
  const secondaryLum = getRelativeLuminance(rawSecondary);
  const pRgb = hexToRgb(rawPrimary);
  const primaryChroma = Math.max(pRgb.r, pRgb.g, pRgb.b) - Math.min(pRgb.r, pRgb.g, pRgb.b);

  let accent = rawPrimary;
  let accent2 = rawSecondary;
  if (primaryLum < 0.035) {
    if (primaryChroma >= 45) {
      // Dark chromatic kit (e.g., Inter navy #010e80): lift along its own hue so it stays unmistakably club-colored
      accent = mixHex(rawPrimary, '#ffffff', 0.34);
      accent2 = secondaryLum < 0.08 ? mixHex(accent, '#e2e8f0', 0.52) : rawSecondary;
    } else if (secondaryLum > 0.08 && secondaryLum < 0.88) {
      accent = rawSecondary;
      accent2 = mixHex(rawPrimary, '#e2e8f0', 0.72);
    } else {
      accent = '#cbd5e1';
      accent2 = '#94a3b8';
    }
  } else if (primaryLum > 0.82 && secondaryLum > 0.08 && secondaryLum < 0.72) {
    // Pure white clubs (e.g. Real Madrid white + gold/navy) pair brilliantly with their secondary crest color
    accent = rawSecondary;
    accent2 = '#f1f5f9';
  } else if (primaryLum > 0.86) {
    accent = '#e2e8f0';
    accent2 = '#94a3b8';
  }

  // Ensure secondary gradient partner isn't invisible on dark surfaces
  if (getRelativeLuminance(accent2) < 0.12) {
    accent2 = mixHex(accent, '#f1f5f9', 0.48);
  }

  // Subtle club-tinted obsidian architecture so dashboards feel unmistakably bespoke
  const tintSource = primaryLum < 0.04 && primaryChroma < 45 ? '#64748b' : accent;
  const bg = mixHex('#080b11', tintSource, 0.045);
  const surface = mixHex('#0e131b', tintSource, 0.055);
  const card = mixHex('#121822', tintSource, 0.065);
  const elevated = mixHex('#18202e', tintSource, 0.08);
  const border = mixHex('#242f40', tintSource, 0.12);
  const borderStrong = mixHex('#344257', tintSource, 0.16);
  const scrollbar = mixHex('#2b3648', tintSource, 0.18);
  const text = '#f3f6fb';
  const textSecondary = '#c4cfdf';
  const textMuted = '#8c9cb3';

  // Ensure filled button accent separates cleanly from card background AND passes WCAG AA with its text
  const buttonAccent = ensureReadableButtonAccent(accent, card, false, 4.6, 3.2);
  const accentText = clampAccentForBackground(accent, card, false, 4.7);
  const accentContrast = getReadableTextOnColor(buttonAccent);
  const bgMesh = `radial-gradient(circle at 14% 6%, ${hexToRgba(buttonAccent, 0.18)}, transparent 38%), radial-gradient(circle at 86% 12%, ${hexToRgba(accent2, 0.12)}, transparent 40%), radial-gradient(circle at 50% 100%, ${hexToRgba(buttonAccent, 0.09)}, transparent 46%)`;

  return {
    bg,
    bgMesh,
    surface,
    card,
    elevated,
    border,
    borderStrong,
    scrollbar,
    text,
    textSecondary,
    textMuted,
    accent: buttonAccent,
    accent2,
    accentText,
    accentContrast,
    preview: [bg, card, buttonAccent] as [string, string, string],
  };
}

/**
 * Helper used by ThemeStudioModal so the Club Identity card always previews the managed club live.
 */
export function getSkinPreview(skin: SkinDef, clubColors?: ClubThemeColors): [string, string, string] {
  if (skin.isDynamic) {
    return buildClubIdentityVars(clubColors).preview;
  }
  return skin.preview;
}

const DYNAMIC_SURFACE_VARS = [
  '--tl-bg',
  '--tl-bg-mesh',
  '--tl-surface',
  '--tl-card',
  '--tl-elevated',
  '--tl-border',
  '--tl-border-strong',
  '--tl-text',
  '--tl-text-secondary',
  '--tl-text-muted',
  '--tl-scrollbar',
];

const STATIC_CARD_BG: Record<Exclude<SkinId, 'club'>, string> = {
  obsidian: '#121a28',
  champions: '#101a34',
  'broadcast-gold': '#19191d',
  'tactical-slate': '#1b2027',
  light: '#ffffff',
  pink: '#24102b',
  sakura: '#fffafd',
  violet: '#181436',
  sunset: '#241710',
  ocean: '#0e243a',
};

export function applyAppearancePrefs(prefs: AppearancePrefs, clubColors?: ClubThemeColors): void {
  const root = document.documentElement;
  const skinDef = SKINS.find((s) => s.id === prefs.skin) ?? SKINS[0];

  root.setAttribute('data-theme', skinDef.id);
  root.setAttribute('data-surface', prefs.surfaceStyle);
  root.setAttribute('data-header-font', prefs.headerFont);
  root.setAttribute('data-font-scale', prefs.fontScale);

  if (skinDef.isLight) {
    root.classList.remove('dark');
    root.classList.add('light');
    root.style.colorScheme = 'light';
  } else {
    root.classList.add('dark');
    root.classList.remove('light');
    root.style.colorScheme = 'dark';
  }

  // Always expose managed club colors for subtle sidebar identity highlights
  const clubPrimary = normalizeHex(clubColors?.primaryColor, '#10b981');
  const clubSecondary = normalizeHex(clubColors?.secondaryColor, '#94a3b8');
  const clubGlowColor = getRelativeLuminance(clubPrimary) < 0.04 ? clubSecondary : clubPrimary;
  root.style.setProperty('--tl-club-primary', clubPrimary);
  root.style.setProperty('--tl-club-secondary', clubSecondary);
  root.style.setProperty('--tl-club-glow', hexToRgba(clubGlowColor, skinDef.isLight ? 0.14 : 0.28));

  let accent: string;
  let accent2: string;
  let accentText: string;
  let cardBg: string;
  let themeMetaBg: string;

  if (skinDef.id === 'club') {
    const dyn = buildClubIdentityVars(clubColors);
    root.style.setProperty('--tl-bg', dyn.bg);
    root.style.setProperty('--tl-bg-mesh', dyn.bgMesh);
    root.style.setProperty('--tl-surface', dyn.surface);
    root.style.setProperty('--tl-card', dyn.card);
    root.style.setProperty('--tl-elevated', dyn.elevated);
    root.style.setProperty('--tl-border', dyn.border);
    root.style.setProperty('--tl-border-strong', dyn.borderStrong);
    root.style.setProperty('--tl-text', dyn.text);
    root.style.setProperty('--tl-text-secondary', dyn.textSecondary);
    root.style.setProperty('--tl-text-muted', dyn.textMuted);
    root.style.setProperty('--tl-scrollbar', dyn.scrollbar);
    cardBg = dyn.card;
    themeMetaBg = dyn.bg;
    accent = prefs.customAccentColor
      ? ensureReadableButtonAccent(prefs.customAccentColor, cardBg, false, 4.6, 3.2)
      : dyn.accent;
    accent2 = dyn.accent2;
    accentText = clampAccentForBackground(prefs.customAccentColor || dyn.accent, cardBg, false, 4.7);
  } else {
    // Clear dynamic overrides so static skin CSS rules always take clean effect
    for (const v of DYNAMIC_SURFACE_VARS) root.style.removeProperty(v);
    cardBg = STATIC_CARD_BG[skinDef.id];
    themeMetaBg = skinDef.preview[0];
    const baseAccent = prefs.customAccentColor || skinDef.defaultAccent;
    accent = ensureReadableButtonAccent(baseAccent, cardBg, skinDef.isLight, 4.6, 3.0);
    accent2 = skinDef.defaultAccent2;
    accentText = clampAccentForBackground(baseAccent, cardBg, skinDef.isLight, 4.6);
  }

  const accentContrast = getReadableTextOnColor(accent);

  root.style.setProperty('--tl-accent', accent);
  root.style.setProperty('--tl-accent-2', accent2);
  root.style.setProperty('--tl-accent-text', accentText);
  root.style.setProperty('--tl-accent-contrast', accentContrast);
  root.style.setProperty('--tl-accent-soft', hexToRgba(accent, skinDef.isLight ? 0.13 : 0.16));
  root.style.setProperty('--tl-accent-border', hexToRgba(accent, skinDef.isLight ? 0.36 : 0.42));
  root.style.setProperty('--tl-accent-glow', hexToRgba(accent, skinDef.isLight ? 0.18 : 0.28));

  if (prefs.customFontColor) {
    root.style.setProperty('--tl-custom-text', prefs.customFontColor);
    root.setAttribute('data-custom-font', 'true');
  } else {
    root.style.removeProperty('--tl-custom-text');
    root.removeAttribute('data-custom-font');
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', themeMetaBg);
  }
}
