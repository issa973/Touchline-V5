import { Check, Layers, Palette, RotateCcw, Sparkles, Type, X } from 'lucide-react';
import type { Club } from '../types/game';
import {
  CUSTOM_ACCENT_SWATCHES,
  CUSTOM_FONT_SWATCHES,
  DEFAULT_APPEARANCE_PREFS,
  HEADER_FONTS,
  SKINS,
  SURFACE_STYLES,
  getReadableTextOnColor,
  getSkinPreview,
  type AppearancePrefs,
  type FontScaleId,
  type HeaderFontId,
  type SurfaceStyleId,
} from '../utils/theme';

interface ThemeStudioModalProps {
  open: boolean;
  prefs: AppearancePrefs;
  userClub?: Club;
  onChange: (next: AppearancePrefs) => void;
  onClose: () => void;
}

export function ThemeStudioModal({ open, prefs, userClub, onChange, onClose }: ThemeStudioModalProps) {
  if (!open) return null;

  const clubColors = userClub
    ? { primaryColor: userClub.primaryColor, secondaryColor: userClub.secondaryColor }
    : undefined;
  const activeSkin = SKINS.find((s) => s.id === prefs.skin) ?? SKINS[0];
  const activePreview = getSkinPreview(activeSkin, clubColors);

  const renderSurfacePreview = (id: SurfaceStyleId) => {
    if (id === 'glass') {
      return (
        <div
          className="relative h-12 w-full overflow-hidden rounded-lg border p-2 flex items-end gap-1.5"
          style={{
            borderColor: 'color-mix(in srgb, var(--tl-text) 16%, transparent)',
            background:
              'radial-gradient(circle at 20% 0%, var(--tl-accent-glow), transparent 70%), var(--tl-bg)',
          }}
        >
          <div
            className="h-6 flex-1 rounded-md border"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--tl-card) 82%, transparent)',
              borderColor: 'rgba(255,255,255,0.14)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16)',
            }}
          />
          <div
            className="h-6 w-8 rounded-md border"
            style={{
              backgroundColor: 'var(--tl-accent-soft)',
              borderColor: 'var(--tl-accent-border)',
            }}
          />
        </div>
      );
    }
    if (id === 'elevated') {
      return (
        <div
          className="relative h-12 w-full overflow-hidden rounded-lg border p-2 flex items-end gap-1.5"
          style={{
            borderColor: 'var(--tl-border)',
            backgroundColor: 'var(--tl-bg)',
          }}
        >
          <div
            className="h-7 flex-1 rounded-md border"
            style={{
              borderColor: 'var(--tl-border-strong)',
              borderTopColor: 'var(--tl-accent)',
              borderTopWidth: '2px',
              background:
                'linear-gradient(180deg, var(--tl-elevated) 0%, var(--tl-card) 100%)',
              boxShadow: '0 6px 14px -6px rgba(0,0,0,0.6)',
            }}
          />
          <div
            className="h-5 w-8 rounded-md"
            style={{
              background:
                'linear-gradient(180deg, var(--tl-elevated) 0%, var(--tl-surface) 100%)',
              boxShadow: '0 4px 10px -4px rgba(0,0,0,0.55)',
            }}
          />
        </div>
      );
    }
    return (
      <div
        className="relative h-12 w-full overflow-hidden rounded-lg border p-2 flex items-end gap-1.5"
        style={{
          borderColor: 'var(--tl-border-strong)',
          backgroundColor: 'var(--tl-bg)',
        }}
      >
        <div
          className="h-6 flex-1 rounded-md border"
          style={{
            backgroundColor: 'var(--tl-card)',
            borderColor: 'var(--tl-border-strong)',
          }}
        />
        <div
          className="h-6 w-8 rounded-md"
          style={{
            backgroundColor: 'var(--tl-accent)',
          }}
        />
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="tl-modal-surface w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-zinc-700/80 bg-[#111720] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100">
                Skins &amp; Custom UI Studio
              </h2>
              <p className="text-xs text-zinc-400">
                Match your club’s colors, choose a curated football skin, surface finish &amp; broadcast typography.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors"
            aria-label="Close theme studio"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain p-5 space-y-6">
          {/* Skin Presets */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                Choose Skin Theme
              </h3>
              <span className="text-xs text-zinc-400">
                Active:{' '}
                <strong className="text-zinc-100">
                  {activeSkin.name}
                  {activeSkin.isDynamic && userClub ? ` · ${userClub.name}` : ''}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {SKINS.map((skin) => {
                const selected = prefs.skin === skin.id;
                const preview = getSkinPreview(skin, clubColors);
                const checkColor = getReadableTextOnColor(preview[2]);
                return (
                  <button
                    key={skin.id}
                    onClick={() =>
                      onChange({
                        ...prefs,
                        skin: skin.id,
                        customFontColor: null,
                        customAccentColor: null,
                      })
                    }
                    className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                      selected
                        ? 'border-emerald-400 ring-2 ring-emerald-500/35'
                        : 'border-zinc-700/80 hover:border-zinc-500'
                    }`}
                  >
                    <div
                      className="relative h-16 w-full p-2.5 flex flex-col justify-between"
                      style={{ backgroundColor: preview[0] }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="h-2.5 w-10 rounded-full"
                          style={{ backgroundColor: preview[2] }}
                        />
                        {!selected && (
                          <span
                            className="rounded px-1.5 py-0.5 text-[9px] font-semibold leading-none"
                            style={{
                              backgroundColor: preview[1],
                              color: skin.isLight ? skin.defaultText : '#eef4fb',
                            }}
                          >
                            {skin.isDynamic ? 'Dynamic' : skin.isLight ? 'Light' : 'Dark'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-4 flex-1 rounded"
                          style={{ backgroundColor: preview[1] }}
                        />
                        <span
                          className="h-4 w-6 rounded"
                          style={{ backgroundColor: preview[2] }}
                        />
                      </div>
                      {selected && (
                        <span
                          className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full shadow"
                          style={{ backgroundColor: preview[2], color: checkColor }}
                        >
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="bg-[#0e141b] px-2.5 py-2 flex-1">
                      <div className="text-xs font-semibold text-zinc-100 leading-tight">
                        {skin.name}
                      </div>
                      <div className="text-[10px] text-zinc-400 leading-snug mt-0.5">
                        {skin.isDynamic && userClub
                          ? `Live kit match: ${userClub.name}`
                          : skin.tagline}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Surface Style Selector */}
          <div className="space-y-3 pt-3 border-t border-zinc-800/80">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Layers className="h-4 w-4 text-emerald-400" />
                Surface Style
              </h3>
              <span className="text-[11px] text-zinc-400">
                Cards, headers &amp; atmosphere
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SURFACE_STYLES.map((styleDef) => {
                const selected = prefs.surfaceStyle === styleDef.id;
                return (
                  <button
                    key={styleDef.id}
                    onClick={() => onChange({ ...prefs, surfaceStyle: styleDef.id })}
                    className={`flex flex-col gap-2 rounded-xl border p-3 text-left transition-all ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/10 ring-1 ring-emerald-500/35'
                        : 'border-zinc-800 bg-[#0b1017] hover:border-zinc-600'
                    }`}
                  >
                    {renderSurfacePreview(styleDef.id)}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-100">{styleDef.name}</span>
                      {selected && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                          style={{
                            backgroundColor: 'var(--tl-accent)',
                            color: 'var(--tl-accent-contrast)',
                          }}
                        >
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-zinc-400 leading-snug">{styleDef.tagline}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Header Typography Selector */}
          <div className="space-y-3 pt-3 border-t border-zinc-800/80">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Type className="h-4 w-4 text-emerald-400" />
                Header Typography
              </h3>
              <span className="text-[11px] text-zinc-400">
                Page titles &amp; hero KPI numbers
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {HEADER_FONTS.map((fontDef) => {
                const selected = prefs.headerFont === fontDef.id;
                return (
                  <button
                    key={fontDef.id}
                    onClick={() => onChange({ ...prefs, headerFont: fontDef.id as HeaderFontId })}
                    className={`flex flex-col gap-1.5 rounded-xl border p-3.5 text-left transition-all ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/10 ring-1 ring-emerald-500/35'
                        : 'border-zinc-800 bg-[#0b1017] hover:border-zinc-600'
                    }`}
                  >
                    <div
                      className="text-lg font-bold leading-none text-zinc-100 truncate"
                      style={{
                        fontFamily: fontDef.fontFamily,
                        letterSpacing: fontDef.id === 'display' ? '0.03em' : '-0.02em',
                      }}
                    >
                      {fontDef.sample}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs font-semibold text-zinc-200">{fontDef.name}</span>
                      {selected && (
                        <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] text-zinc-400">{fontDef.tagline}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Accent & Font Colors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-zinc-800/80">
            <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#0b1017] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-100">Custom Accent Color</span>
                {prefs.customAccentColor && (
                  <button
                    onClick={() => onChange({ ...prefs, customAccentColor: null })}
                    className="text-[11px] text-zinc-400 hover:text-zinc-100"
                  >
                    Use skin default
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {CUSTOM_ACCENT_SWATCHES.map((hex) => {
                  const active =
                    (prefs.customAccentColor ?? activePreview[2]).toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      onClick={() => onChange({ ...prefs, customAccentColor: hex })}
                      className={`h-7 w-7 rounded-lg border-2 transition-transform hover:scale-110 ${
                        active ? 'border-white scale-110 shadow' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Accent color ${hex}`}
                    />
                  );
                })}
                <label className="flex h-7 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2 text-[11px] text-zinc-300 cursor-pointer">
                  <input
                    type="color"
                    value={prefs.customAccentColor ?? activePreview[2]}
                    onChange={(e) => onChange({ ...prefs, customAccentColor: e.target.value })}
                    className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span>Pick</span>
                </label>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#0b1017] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Type className="h-3.5 w-3.5" />
                  Custom Font Color
                </span>
                {prefs.customFontColor && (
                  <button
                    onClick={() => onChange({ ...prefs, customFontColor: null })}
                    className="text-[11px] text-zinc-400 hover:text-zinc-100"
                  >
                    Use skin default
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {CUSTOM_FONT_SWATCHES.map((hex) => {
                  const active =
                    (prefs.customFontColor ?? activeSkin.defaultText).toLowerCase() ===
                    hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      onClick={() => onChange({ ...prefs, customFontColor: hex })}
                      className={`h-7 w-7 rounded-lg border-2 transition-transform hover:scale-110 ${
                        active ? 'border-emerald-400 scale-110' : 'border-zinc-600/60'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Font color ${hex}`}
                    />
                  );
                })}
                <label className="flex h-7 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2 text-[11px] text-zinc-300 cursor-pointer">
                  <input
                    type="color"
                    value={prefs.customFontColor ?? activeSkin.defaultText}
                    onChange={(e) => onChange({ ...prefs, customFontColor: e.target.value })}
                    className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span>Pick</span>
                </label>
              </div>
            </div>
          </div>

          {/* Font Scale */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#0b1017] px-4 py-3">
            <div>
              <div className="text-xs font-semibold text-zinc-100">UI Text Size</div>
              <div className="text-[11px] text-zinc-400">Tune readability for desktop, tablet, or phone.</div>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[#0e141b] p-1 border border-zinc-800">
              {(['compact', 'normal', 'large'] as FontScaleId[]).map((scale) => (
                <button
                  key={scale}
                  onClick={() => onChange({ ...prefs, fontScale: scale })}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                    prefs.fontScale === scale
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {scale}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-800 px-5 py-3.5 bg-[#0d131a] shrink-0">
          <button
            onClick={() => onChange(DEFAULT_APPEARANCE_PREFS)}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button
            onClick={onClose}
            className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
