/**
 * Colour math for Surface & Light Lab.
 * Pure, framework-free: sRGB ↔ OKLab ↔ OKLCH, WCAG 2.x contrast, APCA-W3 0.1.9.
 */

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface OKLCH {
  /** Perceptual lightness, 0..1 */
  l: number;
  /** Chroma, 0..0.4 */
  c: number;
  /** Hue angle in degrees, 0..360 */
  h: number;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function round(v: number, digits = 3): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

/* ------------------------------------------------------------------ */
/* sRGB transfer functions                                             */
/* ------------------------------------------------------------------ */

export function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function linearToSrgb(c: number): number {
  const v = clamp(c, 0, 1);
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
  return s * 255;
}

/* ------------------------------------------------------------------ */
/* OKLab / OKLCH (Björn Ottosson's matrices)                           */
/* ------------------------------------------------------------------ */

export interface LinearRGB {
  r: number;
  g: number;
  b: number;
}

export function linearRgbToOklab(rgb: LinearRGB): { L: number; a: number; b: number } {
  const l = 0.4122214708 * rgb.r + 0.5363325363 * rgb.g + 0.0514459929 * rgb.b;
  const m = 0.2119034982 * rgb.r + 0.6806995451 * rgb.g + 0.1073969566 * rgb.b;
  const s = 0.0883024619 * rgb.r + 0.2817188376 * rgb.g + 0.6299787005 * rgb.b;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

export function oklabToLinearRgb(L: number, a: number, b: number): LinearRGB {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

export function oklabToOklch(L: number, a: number, b: number): OKLCH {
  const c = Math.sqrt(a * a + b * b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l: L, c, h };
}

export function oklchToOklab(color: OKLCH): { L: number; a: number; b: number } {
  const hr = (color.h * Math.PI) / 180;
  return { L: color.l, a: color.c * Math.cos(hr), b: color.c * Math.sin(hr) };
}

function inGamut(rgb: LinearRGB, eps = 1e-4): boolean {
  return (
    rgb.r >= -eps &&
    rgb.r <= 1 + eps &&
    rgb.g >= -eps &&
    rgb.g <= 1 + eps &&
    rgb.b >= -eps &&
    rgb.b <= 1 + eps
  );
}

function isInSrgbGamut(color: OKLCH): boolean {
  const { L, a, b } = oklchToOklab(color);
  return inGamut(oklabToLinearRgb(L, a, b));
}

/**
 * Convert OKLCH to sRGB, reducing chroma (binary search) when the colour
 * falls outside the sRGB gamut. Hue and lightness are preserved.
 */
export function oklchToRgb(color: OKLCH): RGB {
  const l = clamp(color.l, 0, 1);
  const h = ((color.h % 360) + 360) % 360;
  const c = Math.max(0, color.c);
  let candidate: OKLCH = { l, c, h };
  if (!isInSrgbGamut(candidate)) {
    let lo = 0;
    let hi = c;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) / 2;
      if (isInSrgbGamut({ l, c: mid, h })) lo = mid;
      else hi = mid;
    }
    candidate = { l, c: lo, h };
  }
  const { L, a, b } = oklchToOklab(candidate);
  const lin = oklabToLinearRgb(L, a, b);
  return {
    r: Math.round(linearToSrgb(lin.r)),
    g: Math.round(linearToSrgb(lin.g)),
    b: Math.round(linearToSrgb(lin.b)),
  };
}

export function oklchToHex(color: OKLCH): string {
  return rgbToHex(oklchToRgb(color));
}

export function rgbToHex({ r, g, b }: RGB): string {
  const h = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return { r: 0, g: 0, b: 0 };
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function rgbToOklch(rgb: RGB): OKLCH {
  const lin: LinearRGB = {
    r: srgbToLinear(rgb.r),
    g: srgbToLinear(rgb.g),
    b: srgbToLinear(rgb.b),
  };
  const { L, a, b } = linearRgbToOklab(lin);
  return oklabToOklch(L, a, b);
}

export function hexToOklch(hex: string): OKLCH {
  return rgbToOklch(hexToRgb(hex));
}

export function formatOklch(color: OKLCH, digits = 3): string {
  const h = ((color.h % 360) + 360) % 360;
  return `oklch(${round(clamp(color.l, 0, 1), digits)} ${round(Math.max(0, color.c), digits)} ${round(h, Math.max(1, digits - 1))})`;
}

export function formatOklchLoose(color: OKLCH): string {
  const h = ((color.h % 360) + 360) % 360;
  return `oklch(${round(clamp(color.l, 0, 1), 3)} ${round(Math.max(0, color.c), 3)} ${round(h, 1)})`;
}

export function rgbToCss({ r, g, b }: RGB, alpha = 1): string {
  if (alpha >= 0.999) return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${round(alpha, 3)})`;
}

export function compositeRgb(fg: RGB, alpha: number, bg: RGB): RGB {
  const a = clamp(alpha, 0, 1);
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
  };
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = clamp(t, 0, 1);
  return {
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
  };
}

/* ------------------------------------------------------------------ */
/* WCAG 2.x contrast                                                   */
/* ------------------------------------------------------------------ */

export function relativeLuminance(rgb: RGB): number {
  return (
    0.2126 * srgbToLinear(rgb.r) + 0.7152 * srgbToLinear(rgb.g) + 0.0722 * srgbToLinear(rgb.b)
  );
}

/** WCAG 2.x contrast ratio, 1..21 */
export function contrastRatio(a: RGB, b: RGB): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

/* ------------------------------------------------------------------ */
/* APCA-W3 0.1.9                                                       */
/* ------------------------------------------------------------------ */

const APCA = {
  mainTRC: 2.4,
  Rco: 0.2126729,
  Gco: 0.7151522,
  Bco: 0.072175,
  normBG: 0.56,
  normTXT: 0.57,
  revTXT: 0.62,
  revBG: 0.65,
  blkThrs: 0.022,
  blkClmp: 1.414,
  scaleBoW: 1.14,
  scaleWoB: 1.14,
  loBoWoffset: 0.027,
  loWoBoffset: 0.027,
  deltaYmin: 0.0005,
  loClip: 0.1,
} as const;

function apcaY(rgb: RGB): number {
  const lin = (v: number) => (clamp(v, 0, 255) / 255) ** APCA.mainTRC;
  let y = APCA.Rco * lin(rgb.r) + APCA.Gco * lin(rgb.g) + APCA.Bco * lin(rgb.b);
  if (y < APCA.blkThrs) {
    y += (APCA.blkThrs - y) ** APCA.blkClmp;
  }
  return y;
}

/**
 * APCA-W3 0.1.9 lightness contrast (Lc).
 * Positive values: dark text on light background. Negative: light text on dark.
 */
export function apcaLc(text: RGB, background: RGB): number {
  const txtY = apcaY(text);
  const bgY = apcaY(background);
  if (Math.abs(bgY - txtY) < APCA.deltaYmin) return 0;
  let sapc: number;
  let output: number;
  if (bgY > txtY) {
    sapc = (bgY ** APCA.normBG - txtY ** APCA.normTXT) * APCA.scaleBoW;
    output = sapc < APCA.loClip ? 0 : (sapc - APCA.loBoWoffset) * 100;
  } else {
    sapc = (bgY ** APCA.revBG - txtY ** APCA.revTXT) * APCA.scaleWoB;
    output = sapc > -APCA.loClip ? 0 : (sapc + APCA.loWoBoffset) * 100;
  }
  return output;
}

/** Compute a perceptual "sampled" average RGB from an array of pixels. */
export function averageRgb(samples: RGB[]): RGB {
  if (samples.length === 0) return { r: 128, g: 128, b: 128 };
  let r = 0;
  let g = 0;
  let b = 0;
  for (const s of samples) {
    r += s.r;
    g += s.g;
    b += s.b;
  }
  const n = samples.length;
  return { r: r / n, g: g / n, b: b / n };
}
