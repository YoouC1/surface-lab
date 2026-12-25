import { clamp, formatOklchLoose, oklchToHex, round } from './color';

export interface ShadowLayer {
  x: number;
  y: number;
  blur: number;
  spread: number;
  opacity: number;
  /** Opaque CSS colour (hex). Opacity is applied when serializing. */
  color: string;
}

export function layerToCss(layer: ShadowLayer): string {
  const hex = layer.color.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const alpha = round(clamp(layer.opacity, 0, 1), 3);
  return `${round(layer.x, 1)}px ${round(layer.y, 1)}px ${round(layer.blur, 1)}px ${round(layer.spread, 1)}px rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function layersToBoxShadow(layers: ShadowLayer[]): string {
  if (layers.length === 0) return 'none';
  return layers.map(layerToCss).join(',\n    ');
}

/* ------------------------------------------------------------------ */
/* Lab 1 — light source & shadow anatomy                               */
/* ------------------------------------------------------------------ */

export interface LightShadowInput {
  /** Direction from the object to the light, degrees. 0 = right, 90 = up. */
  angleDeg: number;
  /** 0..1 how high the light sits above the surface */
  height: number;
  /** px scale of the shadow throw */
  distance: number;
  /** 0..1 penumbra softness */
  softness: number;
  /** 0..1 shadow opacity multiplier */
  intensity: number;
}

export interface LightShadowResult {
  contact: ShadowLayer;
  ambient: ShadowLayer;
  /** Unit vector pointing from the light toward the shadow (away from the light) */
  away: { x: number; y: number };
  /** Same direction as a compass-like angle in degrees (0 = right, 90 = down) */
  shadowAngleDeg: number;
  /** px length of each shadow offset */
  contactOffset: number;
  ambientOffset: number;
}

/** Shadow cast direction for light coming from `angleDeg` (0 right, 90 up, 180 left, 270 down). */
export function shadowDirection(angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: -Math.cos(rad), y: Math.sin(rad) };
}

export function lightToShadow(input: LightShadowInput): LightShadowResult {
  const angle = ((input.angleDeg % 360) + 360) % 360;
  const height = clamp(input.height, 0, 1);
  const softness = clamp(input.softness, 0, 1);
  const intensity = clamp(input.intensity, 0, 1);
  const distance = Math.max(0, input.distance);
  const dir = shadowDirection(angle);

  const reach = distance * (0.45 + 0.55 * height);
  const contactOffset = reach * 0.32;
  const ambientOffset = reach;

  const contact: ShadowLayer = {
    x: dir.x * contactOffset,
    y: dir.y * contactOffset,
    blur: 1.5 + softness * 7,
    spread: -(1 + softness * 2),
    opacity: 0.36 * intensity,
    color: '#000000',
  };
  const ambient: ShadowLayer = {
    x: dir.x * ambientOffset,
    y: dir.y * ambientOffset,
    blur: 8 + softness * 34 + height * 14,
    spread: -(2 + height * 6),
    opacity: 0.2 * intensity * (1 - 0.35 * height),
    color: '#000000',
  };

  let shadowAngleDeg = (Math.atan2(dir.y, dir.x) * 180) / Math.PI;
  if (shadowAngleDeg < 0) shadowAngleDeg += 360;

  return { contact, ambient, away: dir, shadowAngleDeg, contactOffset, ambientOffset };
}

/* ------------------------------------------------------------------ */
/* Lab 2 — multi-layer exponential shadows                             */
/* ------------------------------------------------------------------ */

export interface MultiLayerInput {
  /** 0..1 perceived elevation */
  elevation: number;
  /** number of layers (1..6), default 4 */
  layers?: number;
  /** OKLCH hue for tinted shadows */
  hue?: number;
  /** OKLCH chroma for tinted shadows; 0 = pure black */
  chroma?: number;
  /** OKLCH lightness of the shadow colour */
  colorL?: number;
  /** style character defaults */
  blurScale?: number;
  offsetScale?: number;
  opacityBase?: number;
  opacityFalloff?: number;
  spread?: number;
}

/**
 * Physically-inspired exponential shadow: each deeper layer doubles its
 * offset and blur while fading its opacity.
 */
export function multiLayerShadow(input: MultiLayerInput): ShadowLayer[] {
  const e = clamp(input.elevation, 0, 1);
  const n = clamp(Math.round(input.layers ?? 4), 1, 6);
  const hue = input.hue ?? 250;
  const chroma = Math.max(0, input.chroma ?? 0);
  const colorL = clamp(input.colorL ?? 0.18, 0.02, 0.5);
  const blurScale = input.blurScale ?? 1;
  const offsetScale = input.offsetScale ?? 1;
  const opacityBase = input.opacityBase ?? 0.36;
  const opacityFalloff = input.opacityFalloff ?? 0.62;
  const spreadFactor = input.spread ?? 0.35;

  const color = chroma > 0.0005 ? oklchToHex({ l: colorL, c: chroma, h: hue }) : '#000000';

  if (e <= 0.0001) {
    return [{ x: 0, y: 0, blur: 0, spread: 0, opacity: 0, color }];
  }

  const out: ShadowLayer[] = [];
  for (let i = 0; i < n; i++) {
    const k = 2 ** i;
    const y = (0.6 + 2.6 * e) * offsetScale * k;
    const blur = (1.2 + 3.8 * e) * blurScale * k;
    const spread = -e * spreadFactor * i;
    const opacity = opacityBase * opacityFalloff ** i * (0.35 + 0.65 * e);
    out.push({
      x: 0,
      y: round(y, 1),
      blur: round(blur, 1),
      spread: round(spread, 1),
      opacity: round(clamp(opacity, 0, 1), 3),
      color,
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Presets (inspired by well-known products; our own approximations)   */
/* ------------------------------------------------------------------ */

export type PresetId = 'apple' | 'linear' | 'stripe' | 'notion';

export interface ElevationPreset {
  id: PresetId;
  blurScale: number;
  offsetScale: number;
  opacityBase: number;
  opacityFalloff: number;
  spread: number;
  /** 0 = untinted */
  tintChroma: number;
  tintHue: number;
  colorL: number;
  /** dark mode surface lightness step per elevation level */
  darkStep: number;
  /** rim-light alpha at level 0 */
  rimBase: number;
  rimStep: number;
  /** hairline border alpha multiplier */
  hairlineScale: number;
  /** light-mode border colour */
  borderLight: string;
}

export const ELEVATION_PRESETS: Record<PresetId, ElevationPreset> = {
  apple: {
    id: 'apple',
    blurScale: 1.45,
    offsetScale: 0.85,
    opacityBase: 0.26,
    opacityFalloff: 0.64,
    spread: 0.2,
    tintChroma: 0,
    tintHue: 250,
    colorL: 0.16,
    darkStep: 0.034,
    rimBase: 0.08,
    rimStep: 0.04,
    hairlineScale: 0.7,
    borderLight: 'rgba(0, 0, 0, 0.06)',
  },
  linear: {
    id: 'linear',
    blurScale: 0.62,
    offsetScale: 0.55,
    opacityBase: 0.42,
    opacityFalloff: 0.55,
    spread: 0.1,
    tintChroma: 0,
    tintHue: 255,
    colorL: 0.12,
    darkStep: 0.028,
    rimBase: 0.1,
    rimStep: 0.035,
    hairlineScale: 1.6,
    borderLight: 'rgba(0, 0, 0, 0.1)',
  },
  stripe: {
    id: 'stripe',
    blurScale: 1.05,
    offsetScale: 0.95,
    opacityBase: 0.3,
    opacityFalloff: 0.6,
    spread: 0.4,
    tintChroma: 0.045,
    tintHue: 255,
    colorL: 0.22,
    darkStep: 0.03,
    rimBase: 0.06,
    rimStep: 0.036,
    hairlineScale: 1.2,
    borderLight: 'rgba(15, 23, 42, 0.08)',
  },
  notion: {
    id: 'notion',
    blurScale: 0.9,
    offsetScale: 0.6,
    opacityBase: 0.18,
    opacityFalloff: 0.6,
    spread: 0.05,
    tintChroma: 0,
    tintHue: 80,
    colorL: 0.2,
    darkStep: 0.026,
    rimBase: 0.05,
    rimStep: 0.03,
    hairlineScale: 2.4,
    borderLight: 'rgba(55, 53, 47, 0.12)',
  },
};

export const PRESET_IDS: PresetId[] = ['apple', 'linear', 'stripe', 'notion'];

export function isPresetId(v: unknown): v is PresetId {
  return v === 'apple' || v === 'linear' || v === 'stripe' || v === 'notion';
}

/* ------------------------------------------------------------------ */
/* Lab 3 / 8 — elevation scale                                         */
/* ------------------------------------------------------------------ */

export interface DarkSurface {
  /** OKLCH lightness of the surface at this level */
  l: number;
  /** 1px top rim highlight alpha */
  rimAlpha: number;
  /** inner hairline alpha */
  hairlineAlpha: number;
  /** shadow opacity multiplier in dark mode */
  shadowMultiplier: number;
}

export function darkSurface(level: number, preset: ElevationPreset = ELEVATION_PRESETS.apple): DarkSurface {
  const lv = clamp(level, 0, 5);
  return {
    l: round(0.2 + lv * preset.darkStep, 4),
    rimAlpha: round(Math.min(0.42, preset.rimBase + lv * preset.rimStep), 3),
    hairlineAlpha: round(Math.min(0.2, 0.055 * preset.hairlineScale + lv * 0.016), 3),
    shadowMultiplier: round(Math.max(0.25, 1 - lv * 0.13), 3),
  };
}

export const ELEVATION_LEVELS = [0, 1, 2, 3, 4, 5] as const;

export function elevationFactor(level: number): number {
  const lv = clamp(Math.round(level), 0, 5);
  const table = [0, 0.24, 0.42, 0.62, 0.84, 1];
  return table[lv] ?? 0;
}

export interface ElevationTokens {
  level: number;
  mode: 'light' | 'dark';
  layers: ShadowLayer[];
  boxShadow: string;
  surfaceBg: string;
  border: string;
  dark: DarkSurface;
}

export function elevationScale(
  level: number,
  mode: 'light' | 'dark',
  preset: PresetId | ElevationPreset = 'apple',
): ElevationTokens {
  const p = typeof preset === 'string' ? ELEVATION_PRESETS[preset] : preset;
  const lv = clamp(Math.round(level), 0, 5);
  const dark = darkSurface(lv, p);
  const e = elevationFactor(lv);
  const layers = multiLayerShadow({
    elevation: e,
    layers: 4,
    hue: p.tintHue,
    chroma: p.tintChroma,
    colorL: p.colorL,
    blurScale: p.blurScale,
    offsetScale: p.offsetScale,
    opacityBase: p.opacityBase,
    opacityFalloff: p.opacityFalloff,
    spread: p.spread,
  }).map((layer) => ({
    ...layer,
    opacity: round(layer.opacity * (mode === 'dark' ? dark.shadowMultiplier : 1), 3),
  }));

  const boxShadow = lv === 0 ? 'none' : layersToBoxShadow(layers);

  if (mode === 'dark') {
    return {
      level: lv,
      mode,
      layers,
      boxShadow,
      surfaceBg: `oklch(${dark.l} 0.006 270)`,
      border: `oklch(1 0 0 / ${dark.hairlineAlpha})`,
      dark,
    };
  }
  const lightL = round(1 - lv * 0.004, 3);
  return {
    level: lv,
    mode,
    layers,
    boxShadow,
    surfaceBg: `oklch(${lightL} 0.002 90)`,
    border: p.borderLight,
    dark,
  };
}

/* ------------------------------------------------------------------ */
/* Lab 5 — coloured shadows                                            */
/* ------------------------------------------------------------------ */

export function shadowColorFor(hue: number, chroma: number, lightness = 0.18): { hex: string; oklch: string } {
  const h = ((hue % 360) + 360) % 360;
  const c = clamp(chroma, 0, 0.2);
  const l = clamp(lightness, 0.05, 0.6);
  return {
    hex: oklchToHex({ l, c, h }),
    oklch: formatOklchLoose({ l, c, h }),
  };
}
