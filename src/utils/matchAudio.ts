// Synthesized Web Audio soundscape for Touchline:
// subtle UI navigation clicks, stadium crowd ambience, referee pea-whistle,
// ball kicks, woodwork clang, crowd swells, goal roars, and low-stamina sub alerts.

const MUTE_STORAGE_KEY = 'touchline_sound_muted';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let mutedState: boolean = (() => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
})();

// Active ambient crowd loop nodes
let ambienceGain: GainNode | null = null;
let ambienceFilter: BiquadFilterNode | null = null;
let ambienceSources: AudioScheduledSourceNode[] = [];
let ambienceRunning = false;
let lastKickMs = 0;

export function isSoundMuted(): boolean {
  return mutedState;
}

export function setSoundMuted(muted: boolean): void {
  mutedState = muted;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // ignore storage quota failures
    }
  }
  if (muted) {
    setStadiumAmbienceLevel(0);
  }
}

export function toggleSoundMuted(): boolean {
  setSoundMuted(!mutedState);
  return mutedState;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Paul Kellet refined pink-noise filter for warm, natural stadium crowd texture
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
    b6 = white * 0.115926;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function unlockMatchAudio(): void {
  if (mutedState) return;
  getAudioContext();
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType,
  volume: number,
  slideToFreq?: number,
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  const t0 = ctx.currentTime + startOffset;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideToFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), t0 + duration);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + Math.min(0.018, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.025);
}

/** Play a brief filtered noise burst (crowd swell, clap, kick thump, gasp). */
function playNoiseBurst(
  ctx: AudioContext,
  opts: {
    startOffset?: number;
    duration: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    Q?: number;
    volume: number;
    attack?: number;
  },
) {
  const src = ctx.createBufferSource();
  src.buffer = getPinkNoiseBuffer(ctx);
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  const t0 = ctx.currentTime + (opts.startOffset ?? 0);
  filter.frequency.setValueAtTime(opts.freqStart, t0);
  if (opts.freqEnd) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, opts.freqEnd), t0 + opts.duration);
  }
  filter.Q.value = opts.Q ?? 0.9;

  const gain = ctx.createGain();
  const atk = Math.min(opts.attack ?? 0.06, opts.duration * 0.4);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(opts.volume, t0 + atk);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0, Math.random() * 2.5);
  src.stop(t0 + opts.duration + 0.04);
}

/** Soft, understated tactile click when navigating tabs or pressing controls. */
export function playUiClickSound(variant: 'nav' | 'soft' | 'confirm' = 'nav'): void {
  if (mutedState) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (variant === 'confirm') {
    playTone(ctx, 540, 0, 0.045, 'triangle', 0.032, 680);
  } else if (variant === 'soft') {
    playTone(ctx, 640, 0, 0.028, 'sine', 0.022, 420);
  } else {
    playTone(ctx, 480, 0, 0.032, 'triangle', 0.024, 330);
  }
}

/** Starts a warm, breathing stadium crowd ambience bed during live matches. */
export function startStadiumAmbience(targetLevel = 0.24): void {
  if (mutedState) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ambienceRunning && ambienceGain) {
    setStadiumAmbienceLevel(targetLevel);
    return;
  }

  try {
    const src = ctx.createBufferSource();
    src.buffer = getPinkNoiseBuffer(ctx);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.55;

    // Gentle rolling chant/crowd-wave LFO
    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.16;
    lfoDepth.gain.value = 175;
    lfo.connect(lfoDepth);
    lfoDepth.connect(filter.frequency);

    // Second subtle low rumble for big-stadium bowl depth
    const lowSrc = ctx.createBufferSource();
    lowSrc.buffer = getPinkNoiseBuffer(ctx);
    lowSrc.loop = true;
    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'lowpass';
    lowFilter.frequency.value = 210;
    const lowGain = ctx.createGain();
    lowGain.gain.value = 0.7;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(targetLevel, ctx.currentTime + 1.1);

    src.connect(filter);
    filter.connect(masterGain);
    lowSrc.connect(lowFilter);
    lowFilter.connect(lowGain);
    lowGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    src.start(0, Math.random() * 2);
    lowSrc.start(0, Math.random() * 2);
    lfo.start();

    ambienceGain = masterGain;
    ambienceFilter = filter;
    ambienceSources = [src, lowSrc, lfo];
    ambienceRunning = true;
  } catch {
    ambienceRunning = false;
  }
}

export function setStadiumAmbienceLevel(level: number): void {
  if (!ambienceRunning || !ambienceGain || !audioCtx) return;
  const clamped = mutedState ? 0.0001 : Math.max(0.0001, Math.min(0.45, level));
  try {
    ambienceGain.gain.cancelScheduledValues(audioCtx.currentTime);
    ambienceGain.gain.setTargetAtTime(clamped, audioCtx.currentTime, 0.25);
    if (ambienceFilter) {
      ambienceFilter.frequency.setTargetAtTime(level > 0.26 ? 680 : 520, audioCtx.currentTime, 0.3);
    }
  } catch {
    // ignore
  }
}

let ambienceStopTimer: number | null = null;

export function stopStadiumAmbience(): void {
  if (!ambienceRunning) return;
  const ctx = audioCtx;
  const gain = ambienceGain;
  const sources = ambienceSources;
  ambienceRunning = false;
  ambienceGain = null;
  ambienceFilter = null;
  ambienceSources = [];
  if (ambienceStopTimer !== null) {
    window.clearTimeout(ambienceStopTimer);
    ambienceStopTimer = null;
  }
  if (ctx && gain) {
    try {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.16);
      ambienceStopTimer = window.setTimeout(() => {
        ambienceStopTimer = null;
        for (const s of sources) {
          try {
            s.stop();
          } catch {
            // already stopped
          }
        }
      }, 650);
    } catch {
      // ignore
    }
  }
}

/** Subtle crisp leather thump when passing or striking the ball (throttled so never spammy). */
export function playKickSound(power: 'pass' | 'long' | 'shot' = 'pass'): void {
  if (mutedState) return;
  const now = performance.now();
  const minGap = power === 'shot' ? 140 : 280;
  if (now - lastKickMs < minGap) return;
  lastKickMs = now;
  const ctx = getAudioContext();
  if (!ctx) return;

  if (power === 'shot') {
    playTone(ctx, 165, 0, 0.11, 'sine', 0.12, 58);
    playNoiseBurst(ctx, { duration: 0.09, filterType: 'bandpass', freqStart: 950, freqEnd: 280, volume: 0.08, attack: 0.008 });
  } else if (power === 'long') {
    playTone(ctx, 138, 0, 0.085, 'sine', 0.07, 62);
    playNoiseBurst(ctx, { duration: 0.06, filterType: 'lowpass', freqStart: 620, volume: 0.04, attack: 0.006 });
  } else {
    playTone(ctx, 128, 0, 0.055, 'sine', 0.042, 68);
  }
}

/** Crowd swells excitedly during big chances, counter-presses, and attacks. */
export function playCrowdSwell(intensity = 0.5): void {
  if (mutedState) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playNoiseBurst(ctx, {
    duration: 1.5 + intensity * 0.7,
    filterType: 'bandpass',
    freqStart: 480,
    freqEnd: 880,
    Q: 0.7,
    volume: 0.08 + intensity * 0.11,
    attack: 0.35,
  });
}

/** Crowd roar + uplifting chord on a goal! */
export function playGoalSound(isUserGoal: boolean): void {
  if (mutedState) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // Massive crowd eruption
  playNoiseBurst(ctx, {
    duration: isUserGoal ? 3.2 : 2.0,
    filterType: 'bandpass',
    freqStart: isUserGoal ? 620 : 420,
    freqEnd: isUserGoal ? 1150 : 320,
    Q: 0.6,
    volume: isUserGoal ? 0.34 : 0.18,
    attack: 0.12,
  });
  playNoiseBurst(ctx, {
    duration: isUserGoal ? 2.4 : 1.4,
    filterType: 'lowpass',
    freqStart: 280,
    freqEnd: 180,
    volume: isUserGoal ? 0.24 : 0.12,
    attack: 0.14,
  });

  if (isUserGoal) {
    playTone(ctx, 392, 0.05, 0.24, 'triangle', 0.07);
    playTone(ctx, 493.88, 0.14, 0.28, 'triangle', 0.07);
    playTone(ctx, 587.33, 0.22, 0.48, 'triangle', 0.08);
    playTone(ctx, 783.99, 0.3, 0.62, 'sine', 0.06);
  } else {
    playTone(ctx, 311.13, 0.06, 0.28, 'triangle', 0.055);
    playTone(ctx, 261.63, 0.2, 0.42, 'triangle', 0.055);
  }
}

/** Save applause & brief keeper gasp. */
export function playSaveSound(): void {
  if (mutedState) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playNoiseBurst(ctx, {
    duration: 1.1,
    filterType: 'bandpass',
    freqStart: 900,
    freqEnd: 620,
    Q: 0.9,
    volume: 0.15,
    attack: 0.06,
  });
  playTone(ctx, 190, 0, 0.08, 'sine', 0.06, 95);
}

/** Post / crossbar metallic clang + crowd gasp. */
export function playWoodworkSound(): void {
  if (mutedState) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 420, 0, 0.32, 'square', 0.045, 360);
  playTone(ctx, 640, 0, 0.28, 'triangle', 0.06, 510);
  playNoiseBurst(ctx, {
    duration: 1.25,
    filterType: 'bandpass',
    freqStart: 1200,
    freqEnd: 550,
    Q: 1.1,
    volume: 0.16,
    attack: 0.05,
  });
}

/** Gentle double-ping chime when a starter crosses low stamina and needs a sub. */
export function playStaminaAlertSound(urgent = false): void {
  if (mutedState) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (urgent) {
    playTone(ctx, 680, 0, 0.12, 'triangle', 0.1);
    playTone(ctx, 540, 0.14, 0.12, 'triangle', 0.1);
    playTone(ctx, 680, 0.28, 0.18, 'triangle', 0.11);
  } else {
    playTone(ctx, 520, 0, 0.13, 'sine', 0.08);
    playTone(ctx, 660, 0.14, 0.2, 'sine', 0.08);
  }
}

/** Realistic referee pea-whistle with subtle trill for kick-off, fouls, and full time. */
export function playWhistleSound(mode: 'kickoff' | 'foul' | 'fulltime' = 'kickoff'): void {
  if (mutedState) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const trillWhistle = (startOffset: number, dur: number, vol = 0.048) => {
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2680, t0);
    osc.frequency.linearRampToValueAtTime(2820, t0 + dur * 0.6);

    lfo.type = 'sine';
    lfo.frequency.value = 34; // classic pea-whistle trill
    lfoGain.gain.value = 115;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.setValueAtTime(vol, t0 + Math.max(0.03, dur - 0.05));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + dur + 0.03);
    lfo.stop(t0 + dur + 0.03);
  };

  if (mode === 'kickoff') {
    trillWhistle(0, 0.34, 0.046);
  } else if (mode === 'foul') {
    trillWhistle(0, 0.24, 0.044);
    playNoiseBurst(ctx, { duration: 0.9, filterType: 'bandpass', freqStart: 560, freqEnd: 380, volume: 0.12, attack: 0.08 });
  } else {
    trillWhistle(0, 0.16, 0.044);
    trillWhistle(0.22, 0.16, 0.044);
    trillWhistle(0.44, 0.42, 0.052);
    playNoiseBurst(ctx, { duration: 2.1, filterType: 'bandpass', freqStart: 620, freqEnd: 820, volume: 0.16, attack: 0.15 });
  }
}

/** Confirmation chime + brief polite applause swell when making a substitution. */
export function playSubSound(): void {
  if (mutedState) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 440, 0, 0.08, 'sine', 0.07);
  playTone(ctx, 587, 0.09, 0.14, 'sine', 0.075);
  playNoiseBurst(ctx, { duration: 1.0, filterType: 'bandpass', freqStart: 1200, freqEnd: 950, Q: 0.8, volume: 0.09, attack: 0.12 });
}
