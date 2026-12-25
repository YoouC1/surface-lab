import { describe, expect, it } from 'vitest';
import {
  apcaLc,
  compositeRgb,
  contrastRatio,
  formatOklchLoose,
  hexToOklch,
  hexToRgb,
  oklchToHex,
  oklchToRgb,
  rgbToHex,
} from '../src/core/color';
import {
  darkSurface,
  elevationScale,
  lightToShadow,
  multiLayerShadow,
  shadowDirection,
} from '../src/core/shadow';
import { DEFAULT_STATE, type AppState } from '../src/core/state';
import { buildLensMapDataUrl, computeLensMap, encodePngDataUrl } from '../src/core/lens';
import { decodeState, encodeState, STATE_VERSION, structuredCloneState } from '../src/core/urlState';
import {
  generateCss,
  generateSvgFilter,
  generateTailwindTheme,
  generateTokens,
  generateTokensJson,
} from '../src/core/export';

describe('light → shadow direction', () => {
  const base = { height: 0.5, distance: 24, softness: 0.5, intensity: 1 };

  it('light from 0° (right) throws the shadow left', () => {
    const r = lightToShadow({ ...base, angleDeg: 0 });
    expect(r.contact.x).toBeLessThan(0);
    expect(Math.abs(r.contact.y)).toBeLessThan(1e-9);
    expect(r.ambient.x).toBeLessThan(0);
  });

  it('light from 90° (above) throws the shadow down', () => {
    const r = lightToShadow({ ...base, angleDeg: 90 });
    expect(Math.abs(r.contact.x)).toBeLessThan(1e-9);
    expect(r.contact.y).toBeGreaterThan(0);
    expect(r.ambient.y).toBeGreaterThan(0);
  });

  it('light from 180° (left) throws the shadow right', () => {
    const r = lightToShadow({ ...base, angleDeg: 180 });
    expect(r.contact.x).toBeGreaterThan(0);
    expect(Math.abs(r.contact.y)).toBeLessThan(1e-9);
  });

  it('light from 270° (below) throws the shadow up', () => {
    const r = lightToShadow({ ...base, angleDeg: 270 });
    expect(Math.abs(r.contact.x)).toBeLessThan(1e-9);
    expect(r.contact.y).toBeLessThan(0);
    expect(r.ambient.y).toBeLessThan(0);
  });

  it('shadow direction is exactly opposite the light vector', () => {
    const dir = shadowDirection(135);
    const back = shadowDirection(135 + 180);
    expect(dir.x).toBeCloseTo(-back.x, 10);
    expect(dir.y).toBeCloseTo(-back.y, 10);
  });

  it('higher light stretches and fades the ambient shadow', () => {
    const low = lightToShadow({ ...base, angleDeg: 135, height: 0.1 });
    const high = lightToShadow({ ...base, angleDeg: 135, height: 0.9 });
    expect(high.ambientOffset).toBeGreaterThan(low.ambientOffset);
    expect(high.ambient.blur).toBeGreaterThan(low.ambient.blur);
    expect(high.ambient.opacity).toBeLessThan(low.ambient.opacity);
  });
});

describe('multi-layer shadows', () => {
  it('produces the requested number of layers', () => {
    expect(multiLayerShadow({ elevation: 0.8, layers: 4 })).toHaveLength(4);
    expect(multiLayerShadow({ elevation: 0.8, layers: 6 })).toHaveLength(6);
    expect(multiLayerShadow({ elevation: 0.8 })).toHaveLength(4);
  });

  it('grows blur monotonically with elevation', () => {
    let prev = -1;
    for (const e of [0.1, 0.3, 0.5, 0.7, 1]) {
      const blur = multiLayerShadow({ elevation: e, layers: 4 })[0]!.blur;
      expect(blur).toBeGreaterThan(prev);
      prev = blur;
    }
  });

  it('doubles blur and offset between layers and decreases opacity', () => {
    const layers = multiLayerShadow({ elevation: 1, layers: 4 });
    for (let i = 1; i < layers.length; i++) {
      expect(layers[i]!.blur / layers[i - 1]!.blur).toBeCloseTo(2, 1);
      expect(layers[i]!.y / layers[i - 1]!.y).toBeCloseTo(2, 1);
      expect(layers[i]!.opacity).toBeLessThan(layers[i - 1]!.opacity);
    }
  });

  it('tints the shadow colour when chroma is provided', () => {
    const layers = multiLayerShadow({ elevation: 0.6, layers: 2, hue: 250, chroma: 0.08 });
    expect(layers[0]!.color).not.toBe('#000000');
    expect(layers[0]!.color).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('dark mode surfaces', () => {
  it('lightness increases with level', () => {
    let prev = -1;
    for (let lv = 0; lv <= 5; lv++) {
      const s = darkSurface(lv);
      expect(s.l).toBeGreaterThan(prev);
      prev = s.l;
    }
  });

  it('rim light alpha increases with level and stays bounded', () => {
    expect(darkSurface(3).rimAlpha).toBeGreaterThan(darkSurface(1).rimAlpha);
    expect(darkSurface(5).rimAlpha).toBeLessThanOrEqual(0.42);
  });

  it('elevationScale returns layers for levels 1..5 and none at 0', () => {
    expect(elevationScale(0, 'light', 'apple').boxShadow).toBe('none');
    for (let lv = 1; lv <= 5; lv++) {
      for (const mode of ['light', 'dark'] as const) {
        for (const preset of ['apple', 'linear', 'stripe', 'notion'] as const) {
          const t = elevationScale(lv, mode, preset);
          expect(t.layers).toHaveLength(4);
          expect(t.boxShadow).toContain('rgba(');
          expect(t.surfaceBg).toContain('oklch(');
        }
      }
    }
  });

  it('dark mode shadows are weaker than light mode for the same level', () => {
    const l = elevationScale(3, 'light', 'linear').layers[0]!.opacity;
    const d = elevationScale(3, 'dark', 'linear').layers[0]!.opacity;
    expect(d).toBeLessThan(l);
  });
});

describe('colour math', () => {
  it('converts hex to OKLCH and back within tolerance', () => {
    for (const hex of ['#000000', '#ffffff', '#e11d48', '#3b82f6', '#22c55e', '#f59e0b', '#7c3aed', '#808080']) {
      const back = oklchToHex(hexToOklch(hex));
      const a = hexToRgb(hex);
      const b = hexToRgb(back);
      expect(Math.abs(a.r - b.r)).toBeLessThanOrEqual(2);
      expect(Math.abs(a.g - b.g)).toBeLessThanOrEqual(2);
      expect(Math.abs(a.b - b.b)).toBeLessThanOrEqual(2);
    }
  });

  it('places the accent red near OKLCH 0.586 / 0.222 / 17.6', () => {
    const oc = hexToOklch('#e11d48');
    expect(oc.l).toBeCloseTo(0.586, 2);
    expect(oc.c).toBeCloseTo(0.222, 2);
    expect(oc.h).toBeCloseTo(17.6, 0);
  });

  it('maps white to OKLCH l = 1 and black to l = 0', () => {
    expect(hexToOklch('#ffffff').l).toBeCloseTo(1, 3);
    expect(hexToOklch('#ffffff').c).toBeLessThan(1e-4);
    expect(hexToOklch('#000000').l).toBeCloseTo(0, 3);
  });

  it('gamut-maps out-of-gamut colours by reducing chroma, staying valid', () => {
    const rgb = oklchToRgb({ l: 0.7, c: 0.4, h: 150 });
    expect(rgb.r).toBeGreaterThanOrEqual(0);
    expect(rgb.r).toBeLessThanOrEqual(255);
    expect(rgb.g).toBeGreaterThanOrEqual(0);
    expect(rgb.g).toBeLessThanOrEqual(255);
    expect(rgb.b).toBeGreaterThanOrEqual(0);
    expect(rgb.b).toBeLessThanOrEqual(255);
    expect(rgbToHex(rgb)).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('formats OKLCH strings', () => {
    expect(formatOklchLoose({ l: 0.586, c: 0.222, h: 17.6 })).toBe('oklch(0.586 0.222 17.6)');
  });
});

describe('contrast', () => {
  it('WCAG black on white is 21:1 and white on white is 1:1', () => {
    const black = { r: 0, g: 0, b: 0 };
    const white = { r: 255, g: 255, b: 255 };
    expect(contrastRatio(black, white)).toBeCloseTo(21, 5);
    expect(contrastRatio(white, white)).toBeCloseTo(1, 5);
    expect(contrastRatio(white, black)).toBeCloseTo(21, 5);
  });

  it('WCAG matches known pairs', () => {
    const white = { r: 255, g: 255, b: 255 };
    const gray = { r: 118, g: 118, b: 118 }; // #767676 = classic 4.54:1 on white
    expect(contrastRatio(gray, white)).toBeCloseTo(4.54, 1);
    const blue = { r: 0, g: 0, b: 255 };
    expect(contrastRatio(blue, white)).toBeCloseTo(8.59, 1);
  });

  it('APCA black text on white is about +106', () => {
    const lc = apcaLc({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 });
    expect(Math.round(lc)).toBe(106);
  });

  it('APCA white text on black is the negative counterpart', () => {
    const lc = apcaLc({ r: 255, g: 255, b: 255 }, { r: 0, g: 0, b: 0 });
    expect(lc).toBeLessThan(-100);
    expect(lc).toBeGreaterThan(-110);
  });

  it('APCA returns 0 for identical colours', () => {
    expect(apcaLc({ r: 128, g: 128, b: 128 }, { r: 128, g: 128, b: 128 })).toBe(0);
  });

  it('composites alpha correctly', () => {
    const c = compositeRgb({ r: 255, g: 255, b: 255 }, 0.5, { r: 0, g: 0, b: 0 });
    expect(c.r).toBeCloseTo(127.5, 3);
    expect(c.g).toBeCloseTo(127.5, 3);
  });
});

describe('URL state', () => {
  it('round-trips the default state exactly', () => {
    const encoded = encodeState(DEFAULT_STATE);
    expect(encoded).toContain(`v=${STATE_VERSION}`);
    expect(decodeState(encoded)).toEqual(DEFAULT_STATE);
  });

  it('round-trips a fully modified state for every lab', () => {
    const state: AppState = {
      theme: 'dark',
      l1: { angle: 271, height: 0.83, softness: 0.12, intensity: 0.44, contact: false, ambient: true },
      l2: { elevation: 4.4, isolated: 2 },
      l3: { level: 5, component: 'toast', preset: 'stripe' },
      l4: { step: 0.052, rim: 0.9, hairline: 0.2, shadow: false },
      l5: { hue: 144, chroma: 0.105, derive: true, backdrop: 'brand', tinted: true },
      l6: { blur: 33, saturate: 2.1, scrim: 0.72, scrimColor: 'dark', backdrop: 'photo', x: 71, y: 33 },
      l7: { refraction: 47, blur: 19, grain: 0.31, edge: 0.82, specular: 0.15 },
      l8: { mode: 'dark', glass: false },
    };
    const decoded = decodeState(encodeState(state));
    expect(decoded).toEqual(state);
  });

  it('ignores a leading question mark', () => {
    const q = '?' + encodeState({ ...DEFAULT_STATE, theme: 'dark' });
    expect(decodeState(q).theme).toBe('dark');
  });

  it('gracefully handles empty and malformed query strings', () => {
    for (const bad of ['', '???', 'v=99&an=abc&he=NaN&lvl=drop', 'is=99&lv=-4&hu=1000&ch=9&bk=nope&md=xyz&co=nope&pr=nope', 't=purple&gl=maybe']) {
      const s = decodeState(bad);
      expect(s.theme === 'light' || s.theme === 'dark').toBe(true);
      expect(s.l1.angle).toBeGreaterThanOrEqual(0);
      expect(s.l1.angle).toBeLessThanOrEqual(360);
      expect(s.l1.height).toBeGreaterThanOrEqual(0);
      expect(s.l1.height).toBeLessThanOrEqual(1);
      expect(s.l2.isolated).toBeGreaterThanOrEqual(-1);
      expect(s.l2.isolated).toBeLessThanOrEqual(3);
      expect(s.l3.level).toBeGreaterThanOrEqual(0);
      expect(s.l3.level).toBeLessThanOrEqual(5);
      expect(s.l5.chroma).toBeLessThanOrEqual(0.15);
      expect(s.l6.blur).toBeGreaterThanOrEqual(0);
      expect(s.l6.blur).toBeLessThanOrEqual(40);
    }
  });

  it('clamps out-of-range values instead of throwing', () => {
    const s = decodeState('an=9999&he=-5&lv=42&bl=500&sc=9&rf=999&gx=-50');
    expect(s.l1.angle).toBe(360);
    expect(s.l1.height).toBe(0);
    expect(s.l3.level).toBe(5);
    expect(s.l6.blur).toBe(40);
    expect(s.l6.scrim).toBe(0.9);
    expect(s.l7.refraction).toBe(60);
    expect(s.l6.x).toBe(0);
  });

  it('does not mutate the default state', () => {
    const copy = structuredCloneState(DEFAULT_STATE);
    const s = decodeState('t=d');
    s.l1.angle = 1;
    expect(DEFAULT_STATE.l1.angle).toBe(copy.l1.angle);
    expect(DEFAULT_STATE.theme).toBe('light');
  });
});

describe('export generators', () => {
  const state: AppState = { ...structuredCloneState(DEFAULT_STATE), theme: 'dark' };

  it('CSS has custom properties, light and dark elevation and glass', () => {
    const css = generateCss(state);
    expect(css).toContain(':root {');
    expect(css).toContain('[data-theme="dark"] {');
    expect(css).toContain('--surface-page: oklch(0.985 0.002 90);');
    expect(css).toContain('--elevation-5:');
    expect(css).toContain('--glass-blur:');
    expect(css).toContain('backdrop-filter');
    expect(css).toContain('box-shadow: var(--elevation-2)');
  });

  it('Tailwind theme has the @theme block and shadow utilities', () => {
    const tw = generateTailwindTheme(state);
    expect(tw).toContain('@theme {');
    expect(tw).toContain('--shadow-elevation-1:');
    expect(tw).toContain('--shadow-elevation-5:');
    expect(tw).toContain('--color-surface-paper:');
    expect(tw).toContain('shadow-elevation-2');
  });

  it('tokens JSON is valid DTCG with light + dark and $type shadow', () => {
    const json = generateTokensJson(state);
    const parsed = JSON.parse(json) as ReturnType<typeof generateTokens>;
    expect(parsed.$description).toBeTruthy();
    expect(parsed.surface.light).toBeTruthy();
    expect(parsed.surface.dark).toBeTruthy();
    const light = parsed.elevation.light as Record<string, { $type?: string; $value?: unknown }>;
    expect(light['3']?.$type).toBe('shadow');
    expect(Array.isArray(light['3']?.$value)).toBe(true);
    const dark = parsed.elevation.dark as Record<string, { $type?: string }>;
    expect(dark['5']?.$type).toBe('shadow');
    expect(json.length).toBeGreaterThan(500);
  });

  it('SVG filter snippet emits the SDF lens: feImage map, three displacement passes, specular and fallback', () => {
    const svg = generateSvgFilter(state);
    const refraction = svg.match(/<filter id="sl-liquid-refraction"[\s\S]*?<\/filter>/);
    expect(refraction).toBeTruthy();
    const filter = refraction![0];
    expect(filter).toContain('<feImage');
    expect(filter).toContain('data:image/png;base64,');
    expect((filter.match(/<feDisplacementMap/g) ?? []).length).toBe(3);
    expect(filter).toContain('feColorMatrix');
    expect(filter).toContain('<feBlend');
    expect(filter).toContain('<feSpecularLighting');
    // the displacement source must be the SDF map image, never turbulence
    expect(filter).not.toContain('feTurbulence');
    // grain may still use turbulence — only inside the grain filter
    const grain = svg.match(/<filter id="sl-glass-grain"[\s\S]*?<\/filter>/);
    expect(grain?.[0]).toContain('feTurbulence');
    expect(svg).toContain('backdrop-filter: url(#sl-liquid-refraction)');
    expect(svg).toContain('@supports not');
    // dispersion pass scales
    expect(filter).toMatch(/scale="[0-9.]+"/);
  });
});

describe('lens displacement map', () => {
  it('is deterministic and encodes a valid RGBA PNG data URL', () => {
    const a = encodePngDataUrl(computeLensMap(32, 20, 0.5).data, 32, 20);
    const b = buildLensMapDataUrl(32, 20, 0.5);
    expect(a).toBe(b);
    expect(a.startsWith('data:image/png;base64,')).toBe(true);
    const bytes = Uint8Array.from(atob(a.split(',')[1]!), (ch) => ch.charCodeAt(0));
    // PNG signature
    expect(Array.from(bytes.slice(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    // IHDR width/height
    const dv = new DataView(bytes.buffer);
    expect(dv.getUint32(16)).toBe(32);
    expect(dv.getUint32(20)).toBe(20);
  });

  it('keeps the centre neutral and displaces only the bevel rim', () => {
    const map = computeLensMap(64, 40, 0.5);
    const at = (x: number, y: number) => {
      const i = (y * 64 + x) * 4;
      return [map.data[i]!, map.data[i + 1]!, map.data[i + 2]!];
    };
    const centre = at(32, 20);
    expect(Math.abs(centre[0]! - 128)).toBeLessThanOrEqual(1);
    expect(Math.abs(centre[1]! - 128)).toBeLessThanOrEqual(1);
    expect(centre[2]).toBe(0);
    // a pixel on the rim carries a bevel height and a non-neutral offset
    const rim = at(1, 20);
    expect(rim[2]).toBeGreaterThan(10);
    expect(Math.abs(rim[0]! - 128)).toBeGreaterThan(4);
  });
});
