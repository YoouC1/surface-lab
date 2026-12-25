import { clamp, round } from './color';
import {
  DEFAULT_STATE,
  BLUR_BACKDROPS,
  SHADOW_BACKDROPS,
  STAGE_COMPONENTS,
  STAGE_MODES,
  type AppState,
  type BlurBackdrop,
  type ScrimColor,
  type ShadowBackdrop,
  type StageComponent,
  type StageMode,
  type Theme,
} from './state';
import { isPresetId } from './shadow';

export const STATE_VERSION = '1';

function bool(b: boolean): string {
  return b ? '1' : '0';
}

/**
 * Encode the full app state into a compact, stable, versioned query string.
 * Key names never change without bumping STATE_VERSION.
 */
export function encodeState(state: AppState): string {
  const { l1, l2, l3, l4, l5, l6, l7, l8 } = state;
  const parts: Array<[string, string]> = [
    ['v', STATE_VERSION],
    ['t', state.theme === 'dark' ? 'd' : 'l'],
    // Lab 1
    ['an', String(Math.round(l1.angle))],
    ['he', String(round(l1.height, 2))],
    ['so', String(round(l1.softness, 2))],
    ['in', String(round(l1.intensity, 2))],
    ['ct', bool(l1.contact)],
    ['am', bool(l1.ambient)],
    // Lab 2
    ['el', String(round(l2.elevation, 1))],
    ['is', String(Math.round(l2.isolated))],
    // Lab 3
    ['lv', String(Math.round(l3.level))],
    ['co', l3.component],
    ['pr', l3.preset],
    // Lab 4
    ['sp', String(round(l4.step, 3))],
    ['ri', String(round(l4.rim, 2))],
    ['hr', String(round(l4.hairline, 2))],
    ['sh', bool(l4.shadow)],
    // Lab 5
    ['hu', String(Math.round(l5.hue))],
    ['ch', String(round(l5.chroma, 3))],
    ['dv', bool(l5.derive)],
    ['bg', l5.backdrop],
    ['tn', bool(l5.tinted)],
    // Lab 6
    ['bl', String(Math.round(l6.blur))],
    ['sa', String(round(l6.saturate, 2))],
    ['sc', String(round(l6.scrim, 2))],
    ['sk', l6.scrimColor],
    ['bk', l6.backdrop],
    ['gx', String(Math.round(l6.x))],
    ['gy', String(Math.round(l6.y))],
    // Lab 7
    ['rf', String(Math.round(l7.refraction))],
    ['rb', String(Math.round(l7.blur))],
    ['gr', String(round(l7.grain, 2))],
    ['ed', String(round(l7.edge, 2))],
    ['pc', String(round(l7.specular, 2))],
    // Lab 8
    ['md', l8.mode],
    ['gl', bool(l8.glass)],
  ];
  return parts.map(([k, v]) => `${k}=${v}`).join('&');
}

function num(raw: string | null, min: number, max: number, fallback: number): number {
  if (raw === null || raw.trim() === '') return fallback;
  const v = Number(raw);
  if (!Number.isFinite(v)) return fallback;
  return clamp(v, min, max);
}

function flag(raw: string | null, fallback: boolean): boolean {
  if (raw === '1' || raw === 'true') return true;
  if (raw === '0' || raw === 'false') return false;
  return fallback;
}

function decodeTheme(raw: string | null, fallback: Theme): Theme {
  if (raw === 'd' || raw === 'dark') return 'dark';
  if (raw === 'l' || raw === 'light') return 'light';
  return fallback;
}

function oneOf<T extends string>(raw: string | null, allowed: readonly T[], fallback: T): T {
  return raw !== null && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
}

/**
 * Decode a query string (with or without leading "?") into a full AppState.
 * Unknown keys are ignored; invalid values fall back to defaults; nothing throws.
 */
export function decodeState(query: string): AppState {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
  } catch {
    return structuredCloneState(DEFAULT_STATE);
  }
  const get = (k: string) => params.get(k);
  const d = DEFAULT_STATE;
  const state: AppState = {
    theme: decodeTheme(get('t'), d.theme),
    l1: {
      angle: num(get('an'), 0, 360, d.l1.angle),
      height: num(get('he'), 0, 1, d.l1.height),
      softness: num(get('so'), 0, 1, d.l1.softness),
      intensity: num(get('in'), 0, 1, d.l1.intensity),
      contact: flag(get('ct'), d.l1.contact),
      ambient: flag(get('am'), d.l1.ambient),
    },
    l2: {
      elevation: num(get('el'), 0, 5, d.l2.elevation),
      isolated: Math.round(num(get('is'), -1, 3, d.l2.isolated)),
    },
    l3: {
      level: Math.round(num(get('lv'), 0, 5, d.l3.level)),
      component: oneOf<StageComponent>(get('co'), STAGE_COMPONENTS, d.l3.component),
      preset: isPresetId(get('pr')) ? (get('pr') as AppState['l3']['preset']) : d.l3.preset,
    },
    l4: {
      step: num(get('sp'), 0.01, 0.06, d.l4.step),
      rim: num(get('ri'), 0, 1, d.l4.rim),
      hairline: num(get('hr'), 0, 1, d.l4.hairline),
      shadow: flag(get('sh'), d.l4.shadow),
    },
    l5: {
      hue: num(get('hu'), 0, 360, d.l5.hue),
      chroma: num(get('ch'), 0, 0.15, d.l5.chroma),
      derive: flag(get('dv'), d.l5.derive),
      backdrop: oneOf<ShadowBackdrop>(get('bg'), SHADOW_BACKDROPS, d.l5.backdrop),
      tinted: flag(get('tn'), d.l5.tinted),
    },
    l6: {
      blur: num(get('bl'), 0, 40, d.l6.blur),
      saturate: num(get('sa'), 0.5, 2.5, d.l6.saturate),
      scrim: num(get('sc'), 0, 0.9, d.l6.scrim),
      scrimColor: oneOf<ScrimColor>(get('sk'), ['light', 'dark'], d.l6.scrimColor),
      backdrop: oneOf<BlurBackdrop>(get('bk'), BLUR_BACKDROPS, d.l6.backdrop),
      x: num(get('gx'), 0, 100, d.l6.x),
      y: num(get('gy'), 0, 100, d.l6.y),
    },
    l7: {
      refraction: num(get('rf'), 0, 60, d.l7.refraction),
      blur: num(get('rb'), 0, 24, d.l7.blur),
      grain: num(get('gr'), 0, 0.4, d.l7.grain),
      edge: num(get('ed'), 0, 1, d.l7.edge),
      specular: num(get('pc'), 0, 1, d.l7.specular),
    },
    l8: {
      mode: oneOf<StageMode>(get('md'), STAGE_MODES, d.l8.mode),
      glass: flag(get('gl'), d.l8.glass),
    },
  };
  return state;
}

export function structuredCloneState(state: AppState): AppState {
  return {
    ...state,
    l1: { ...state.l1 },
    l2: { ...state.l2 },
    l3: { ...state.l3 },
    l4: { ...state.l4 },
    l5: { ...state.l5 },
    l6: { ...state.l6 },
    l7: { ...state.l7 },
    l8: { ...state.l8 },
  };
}

export function buildShareUrl(state: AppState, origin?: string, lang?: 'en' | 'zh'): string {
  const orig = (
    origin ??
    (typeof window !== 'undefined' && window.location ? window.location.origin : 'https://surface-light-lab.vercel.app')
  ).replace(/\/$/, '');
  const inferredLang =
    lang ??
    (typeof window !== 'undefined' && window.location && /^\/zh(\/|$)/i.test(window.location.pathname) ? 'zh' : 'en');
  const path = inferredLang === 'zh' ? '/zh/' : '/';
  return `${orig}${path}?${encodeState(state)}`;
}
