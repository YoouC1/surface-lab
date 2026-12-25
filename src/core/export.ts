import { formatOklchLoose, oklchToHex, round } from './color';
import {
  ELEVATION_PRESETS,
  elevationScale,
  multiLayerShadow,
  layerToCss,
  type PresetId,
  type ShadowLayer,
} from './shadow';
import type { AppState } from './state';
import { buildLensMapDataUrl, CANONICAL_LENS_MAP } from './lens';

const SURFACES_LIGHT = {
  page: 'oklch(0.985 0.002 90)',
  paper: 'oklch(1 0 0)',
  subtle: 'oklch(0.965 0.003 90)',
  hairline: 'oklch(0.9 0.003 90)',
  text: 'oklch(0.2 0.005 90)',
  muted: 'oklch(0.5 0.005 90)',
} as const;

const SURFACES_DARK = {
  page: 'oklch(0.16 0.004 270)',
  paper: 'oklch(0.2 0.004 270)',
  subtle: 'oklch(0.24 0.004 270)',
  hairline: 'oklch(0.3 0.004 270)',
  text: 'oklch(0.93 0.003 270)',
  muted: 'oklch(0.68 0.004 270)',
} as const;

function elevationSet(mode: 'light' | 'dark', preset: PresetId): Array<{ level: number; layers: ShadowLayer[]; css: string }> {
  const out: Array<{ level: number; layers: ShadowLayer[]; css: string }> = [];
  for (let level = 1; level <= 5; level++) {
    const tokens = elevationScale(level, mode, preset);
    out.push({ level, layers: tokens.layers, css: tokens.boxShadow });
  }
  return out;
}

function glassVars(state: AppState): string {
  return [
    `  --glass-blur: ${Math.round(state.l7.blur)}px;`,
    `  --glass-saturate: ${round(state.l6.saturate, 2)};`,
    `  --glass-refraction: ${Math.round(state.l7.refraction)};`,
    `  --glass-grain: ${round(state.l7.grain, 2)};`,
    `  --glass-specular: ${round(state.l7.specular, 2)};`,
    `  --glass-scrim: ${round(state.l6.scrim, 2)};`,
  ].join('\n');
}

export function generateCss(state: AppState): string {
  const preset = state.l3.preset;
  const light = elevationSet('light', preset);
  const dark = elevationSet('dark', preset);
  const shadowTint = state.l5.tinted && state.l5.chroma > 0
    ? formatOklchLoose({ l: 0.18, c: state.l5.chroma, h: state.l5.hue })
    : 'pure black';

  const lines: string[] = [];
  lines.push('/* Surface & Light Lab — design tokens generated from the live specimen */');
  lines.push(`/* Preset: ${preset} · elevation scale with 4-layer exponential shadows · tint: ${shadowTint} */`);
  lines.push('');
  lines.push(':root {');
  lines.push('  /* Surfaces — light */');
  for (const [k, v] of Object.entries(SURFACES_LIGHT)) lines.push(`  --surface-${k}: ${v};`);
  lines.push('');
  lines.push('  /* Elevation — light (0 = flat, 5 = highest) */');
  lines.push('  --elevation-0: none;');
  for (const e of light) lines.push(`  --elevation-${e.level}: ${e.css.replace(/\n\s+/g, ' ')};`);
  lines.push('');
  lines.push('  /* Glass */');
  lines.push(glassVars(state));
  lines.push('}');
  lines.push('');
  lines.push('[data-theme="dark"] {');
  lines.push('  /* Surfaces — dark: height is expressed by lightness, not black shadow */');
  for (const [k, v] of Object.entries(SURFACES_DARK)) lines.push(`  --surface-${k}: ${v};`);
  lines.push('');
  lines.push('  /* Elevation — dark */');
  lines.push('  --elevation-0: none;');
  for (const e of dark) lines.push(`  --elevation-${e.level}: ${e.css.replace(/\n\s+/g, ' ')};`);
  lines.push('}');
  lines.push('');
  lines.push('/* Usage */');
  lines.push('.card {');
  lines.push('  background: var(--surface-paper);');
  lines.push('  color: var(--surface-text);');
  lines.push('  border: 1px solid var(--surface-hairline);');
  lines.push('  box-shadow: var(--elevation-2);');
  lines.push('}');
  lines.push('');
  lines.push('.glass {');
  lines.push('  background: color-mix(in oklch, var(--surface-paper) 62%, transparent);');
  lines.push('  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));');
  lines.push('  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));');
  lines.push('  border: 1px solid color-mix(in oklch, white calc(var(--glass-specular) * 55%), transparent);');
  lines.push('  box-shadow: inset 0 1px 0 color-mix(in oklch, white calc(var(--glass-specular) * 70%), transparent);');
  lines.push('}');
  lines.push('');
  return lines.join('\n');
}

export function generateTailwindTheme(state: AppState): string {
  const preset = state.l3.preset;
  const light = elevationSet('light', preset);
  const dark = elevationSet('dark', preset);
  const lines: string[] = [];
  lines.push('/* Tailwind CSS v4 — paste into your stylesheet after @import "tailwindcss"; */');
  lines.push('@import "tailwindcss";');
  lines.push('');
  lines.push('@theme {');
  lines.push('  /* Surfaces */');
  lines.push('  --color-surface-page: oklch(0.985 0.002 90);');
  lines.push('  --color-surface-paper: oklch(1 0 0);');
  lines.push('  --color-surface-subtle: oklch(0.965 0.003 90);');
  lines.push('  --color-surface-hairline: oklch(0.9 0.003 90);');
  lines.push('  --color-ink: oklch(0.2 0.005 90);');
  lines.push('  --color-ink-muted: oklch(0.5 0.005 90);');
  lines.push('');
  lines.push('  /* Multi-layer elevation shadows */');
  lines.push('  --shadow-elevation-0: 0 0 0 0 transparent;');
  for (const e of light) lines.push(`  --shadow-elevation-${e.level}: ${e.css.replace(/\n\s+/g, ', ')};`);
  lines.push('');
  lines.push('  /* Glass */');
  lines.push(`  --blur-glass: ${Math.round(state.l7.blur)}px;`);
  lines.push(`  --radius-glass: ${round(18 + state.l7.edge * 10, 0)}px;`);
  lines.push('}');
  lines.push('');
  lines.push('[data-theme="dark"] {');
  lines.push('  --color-surface-page: oklch(0.16 0.004 270);');
  lines.push('  --color-surface-paper: oklch(0.2 0.004 270);');
  lines.push('  --color-surface-subtle: oklch(0.24 0.004 270);');
  lines.push('  --color-surface-hairline: oklch(0.3 0.004 270);');
  lines.push('  --color-ink: oklch(0.93 0.003 270);');
  lines.push('  --color-ink-muted: oklch(0.68 0.004 270);');
  for (const e of dark) lines.push(`  --shadow-elevation-${e.level}: ${e.css.replace(/\n\s+/g, ', ')};`);
  lines.push('}');
  lines.push('');
  lines.push('/* Example usage */');
  lines.push('<div class="bg-surface-paper text-ink rounded-2xl shadow-elevation-2">');
  lines.push('  <div class="bg-surface-subtle/70 backdrop-blur-[14px] shadow-elevation-4">…</div>');
  lines.push('</div>');
  return lines.join('\n');
}

function layerRgba(layer: ShadowLayer): string {
  const hex = layer.color.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${round(layer.opacity, 3)})`;
}

function dtcgShadow(layers: ShadowLayer[]) {
  return layers.map((layer) => ({
    color: layerRgba(layer),
    offsetX: `${round(layer.x, 1)}px`,
    offsetY: `${round(layer.y, 1)}px`,
    blur: `${round(layer.blur, 1)}px`,
    spread: `${round(layer.spread, 1)}px`,
  }));
}

export interface TokenDocument {
  $description: string;
  $extensions: { 'com.surface-light-lab': { generator: string; preset: string; version: 1 } };
  surface: Record<string, unknown>;
  elevation: Record<string, unknown>;
  glass: Record<string, unknown>;
}

export function generateTokens(state: AppState): TokenDocument {
  const preset = state.l3.preset;
  const light = elevationSet('light', preset);
  const dark = elevationSet('dark', preset);

  const colors = (set: Record<string, string>) => {
    const o: Record<string, unknown> = { $type: 'color' };
    for (const [k, v] of Object.entries(set)) o[k] = { $value: v };
    return o;
  };

  const elevationSetTokens = (set: Array<{ level: number; layers: ShadowLayer[] }>) => {
    const o: Record<string, unknown> = {};
    o['0'] = { $type: 'shadow', $value: { color: '#000000', offsetX: '0px', offsetY: '0px', blur: '0px', spread: '0px' } };
    for (const e of set) {
      o[String(e.level)] = {
        $type: 'shadow',
        $description: `Level ${e.level} · ${e.layers.length} layers`,
        $value: dtcgShadow(e.layers),
      };
    }
    return o;
  };

  const shadowRgb = state.l5.tinted && state.l5.chroma > 0
    ? { oklch: formatOklchLoose({ l: 0.18, c: state.l5.chroma, h: state.l5.hue }), hex: oklchToHex({ l: 0.18, c: state.l5.chroma, h: state.l5.hue }) }
    : { oklch: 'oklch(0 0 0)', hex: '#000000' };

  return {
    $description: 'Surface & Light Lab — elevation, surface and glass tokens in W3C Design Tokens (DTCG) format.',
    $extensions: {
      'com.surface-light-lab': {
        generator: 'Surface & Light Lab',
        preset,
        version: 1,
      },
    },
    surface: {
      $type: 'color',
      light: colors(SURFACES_LIGHT),
      dark: colors(SURFACES_DARK),
      shadowTint: {
        $type: 'color',
        $value: shadowRgb.oklch,
        $description: `Tinted shadow source colour (${shadowRgb.hex}) for a 4-layer exponential shadow.`,
      },
    },
    elevation: {
      light: elevationSetTokens(light),
      dark: elevationSetTokens(dark),
    },
    glass: {
      blur: { $type: 'dimension', $value: { value: Math.round(state.l7.blur), unit: 'px' } },
      refraction: { $type: 'number', $value: Math.round(state.l7.refraction) },
      grain: { $type: 'number', $value: round(state.l7.grain, 2) },
      specular: { $type: 'number', $value: round(state.l7.specular, 2) },
      edge: { $type: 'number', $value: round(state.l7.edge, 2) },
      scrim: { $type: 'number', $value: round(state.l6.scrim, 2) },
    },
  };
}

export function generateTokensJson(state: AppState): string {
  return JSON.stringify(generateTokens(state), null, 2);
}

/** Filter id used by the exported liquid-glass snippet (stable across versions). */
export const LIQUID_FILTER_ID = 'sl-liquid-refraction';

export function generateSvgFilter(state: AppState): string {
  const rf = Math.round(state.l7.refraction);
  const blur = state.l7.blur;
  const grain = round(state.l7.grain, 2);
  const mapUrl = buildLensMapDataUrl(CANONICAL_LENS_MAP.width, CANONICAL_LENS_MAP.height, state.l7.edge);
  const lines: string[] = [];
  lines.push('<!-- Surface & Light Lab — liquid-glass lens filter (same recipe as Lab 7) -->');
  lines.push(`<!-- Embedded SDF displacement map: ${CANONICAL_LENS_MAP.width}x${CANONICAL_LENS_MAP.height} PNG (R = x displacement, G = y displacement, B = bevel height).`);
  lines.push('     The map is stretched to the panel by preserveAspectRatio="none"; regenerate larger for big panels.');
  lines.push('     Chromium renders SVG filters in backdrop-filter; Safari & Firefox fall back to the frosted blur below. -->');
  lines.push('<svg width="0" height="0" style="position:absolute" aria-hidden="true">');
  lines.push(`  <filter id="${LIQUID_FILTER_ID}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">`);
  lines.push(`    <feImage href="${mapUrl}" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" />`);
  lines.push('    <!-- chromatic dispersion: three refraction passes at slightly different strengths -->');
  lines.push(`    <feDisplacementMap in="SourceGraphic" in2="map" scale="${round(rf * 1.08, 2)}" xChannelSelector="R" yChannelSelector="G" result="dispR" />`);
  lines.push(`    <feDisplacementMap in="SourceGraphic" in2="map" scale="${rf}" xChannelSelector="R" yChannelSelector="G" result="dispG" />`);
  lines.push(`    <feDisplacementMap in="SourceGraphic" in2="map" scale="${round(rf * 0.92, 2)}" xChannelSelector="R" yChannelSelector="G" result="dispB" />`);
  lines.push('    <feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chR" />');
  lines.push('    <feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chG" />');
  lines.push('    <feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chB" />');
  lines.push('    <feBlend in="chR" in2="chG" mode="screen" result="rg" />');
  lines.push('    <feBlend in="rg" in2="chB" mode="screen" result="disp" />');
  lines.push(`    <feGaussianBlur in="disp" stdDeviation="${round(Math.max(0, blur / 4), 2)}" result="refracted" />`);
  lines.push('    <!-- specular rim lit from the bevel height in the map’s blue channel -->');
  lines.push('    <feColorMatrix in="map" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="heightA" />');
  lines.push('    <feGaussianBlur in="heightA" stdDeviation="1.2" result="heightS" />');
  lines.push(`    <feSpecularLighting in="heightS" surfaceScale="${round(2 + state.l7.edge * 5, 2)}" specularConstant="${round(0.35 + state.l7.specular * 0.75, 2)}" specularExponent="26" lighting-color="#ffffff" result="spec">`);
  lines.push('      <feDistantLight azimuth="225" elevation="42" />');
  lines.push('    </feSpecularLighting>');
  lines.push('    <feComposite in="refracted" in2="spec" operator="arithmetic" k1="0" k2="1" k3="0.55" k4="0" />');
  lines.push('  </filter>');
  lines.push('  <!-- grain only: turbulence is used for the film-grain overlay, never for the lens map -->');
  lines.push('  <filter id="sl-glass-grain" x="0" y="0" width="100%" height="100%">');
  lines.push('    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="grain" />');
  lines.push('    <feColorMatrix in="grain" type="saturate" values="0" />');
  lines.push('  </filter>');
  lines.push('</svg>');
  lines.push('');
  lines.push('.glass--liquid {');
  lines.push(`  --glass-blur: ${Math.round(blur)}px;`);
  lines.push(`  --glass-grain: ${grain};`);
  lines.push(`  -webkit-backdrop-filter: blur(${Math.round(blur)}px) saturate(${round(state.l6.saturate, 2)});`);
  lines.push(`  backdrop-filter: url(#${LIQUID_FILTER_ID}) blur(${Math.round(blur / 3)}px) saturate(${round(state.l6.saturate, 2)});`);
  lines.push('  border-radius: 22px;');
  lines.push('  background: linear-gradient(135deg, rgb(255 255 255 / 0.16), rgb(255 255 255 / 0.04));');
  lines.push(`  border: 1px solid rgb(255 255 255 / ${round(0.16 + state.l7.specular * 0.5, 2)});`);
  lines.push(`  box-shadow: inset 0 1px 0 rgb(255 255 255 / ${round(state.l7.specular * 0.75, 2)}), inset 0 -1px 0 rgb(255 255 255 / 0.08);`);
  lines.push('}');
  lines.push('');
  lines.push('/* Fallback for Safari / Firefox (no SVG backdrop filters) */');
  lines.push('@supports not (backdrop-filter: url(#' + LIQUID_FILTER_ID + ')) {');
  lines.push('  .glass--liquid {');
  lines.push(`    -webkit-backdrop-filter: blur(${Math.round(blur)}px) saturate(${round(state.l6.saturate, 2)});`);
  lines.push(`    backdrop-filter: blur(${Math.round(blur)}px) saturate(${round(state.l6.saturate, 2)});`);
  lines.push('  }');
  lines.push('}');
  lines.push('');
  lines.push('/* Film grain as a tiny pseudo-element (turbulence used only here) */');
  lines.push('.glass--liquid::after {');
  lines.push('  content: "";');
  lines.push('  position: absolute;');
  lines.push('  inset: 0;');
  lines.push('  border-radius: inherit;');
  lines.push('  pointer-events: none;');
  lines.push('  opacity: var(--glass-grain);');
  lines.push('  background-image: url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'96\' height=\'96\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.85\' numOctaves=\'2\'/%3E%3CfeColorMatrix type=\'saturate\' values=\'0\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/%3E%3C/svg%3E");');
  lines.push('}');
  return lines.join('\n');
}

/** Convenience: shadow CSS for a given elevation used by the stage and PNG card */
export function stageShadow(level: number, mode: 'light' | 'dark', preset: PresetId, state: AppState): string {
  const tokens = elevationScale(level, mode, preset);
  const p = ELEVATION_PRESETS[preset];
  const tinted =
    state.l5.tinted && state.l5.chroma > 0
      ? multiLayerShadow({
          elevation: tokens.level <= 0 ? 0 : [0, 0.24, 0.42, 0.62, 0.84, 1][tokens.level] ?? 0,
          layers: 4,
          hue: state.l5.hue,
          chroma: state.l5.chroma,
          colorL: 0.18,
          blurScale: p.blurScale,
          offsetScale: p.offsetScale,
          opacityBase: p.opacityBase,
          opacityFalloff: p.opacityFalloff,
          spread: p.spread,
        }).map((l) => ({
          ...l,
          opacity: round(l.opacity * (mode === 'dark' ? (1 - tokens.level * 0.13) : 1), 3),
        }))
      : tokens.layers;
  return tokens.level === 0 ? 'none' : tinted.map(layerToCss).join(', ');
}

export { SURFACES_DARK, SURFACES_LIGHT };
