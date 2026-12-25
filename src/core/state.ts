import type { PresetId } from './shadow';

export type Theme = 'light' | 'dark';
export type StageComponent = 'card' | 'dropdown' | 'popover' | 'modal' | 'toast';
export type ShadowBackdrop = 'white' | 'paper' | 'brand' | 'dark';
export type BlurBackdrop = 'stripes' | 'checker' | 'gradient' | 'photo';
export type ScrimColor = 'light' | 'dark';
export type StageMode = 'split' | 'light' | 'dark';

export interface Lab1State {
  angle: number; // 0..360
  height: number; // 0..1
  softness: number; // 0..1
  intensity: number; // 0..1
  contact: boolean;
  ambient: boolean;
}

export interface Lab2State {
  elevation: number; // 0..5
  isolated: number; // -1 = none, 0..3 = layer index
}

export interface Lab3State {
  level: number; // 0..5
  component: StageComponent;
  preset: PresetId;
}

export interface Lab4State {
  step: number; // OKLCH L step per level, 0.01..0.06
  rim: number; // 0..1
  hairline: number; // 0..1
  shadow: boolean;
}

export interface Lab5State {
  hue: number; // 0..360
  chroma: number; // 0..0.15
  derive: boolean;
  backdrop: ShadowBackdrop;
  tinted: boolean;
}

export interface Lab6State {
  blur: number; // 0..40 px
  saturate: number; // 0.5..2.5
  scrim: number; // 0..0.9
  scrimColor: ScrimColor;
  backdrop: BlurBackdrop;
  x: number; // 0..100 (% position of the glass panel)
  y: number; // 0..100
}

export interface Lab7State {
  refraction: number; // 0..60
  blur: number; // 0..24
  grain: number; // 0..0.4
  edge: number; // 0..1
  specular: number; // 0..1
}

export interface Lab8State {
  mode: StageMode;
  glass: boolean;
}

export interface AppState {
  theme: Theme;
  l1: Lab1State;
  l2: Lab2State;
  l3: Lab3State;
  l4: Lab4State;
  l5: Lab5State;
  l6: Lab6State;
  l7: Lab7State;
  l8: Lab8State;
}

export const DEFAULT_STATE: AppState = {
  theme: 'light',
  l1: { angle: 135, height: 0.5, softness: 0.5, intensity: 0.75, contact: true, ambient: true },
  l2: { elevation: 3, isolated: -1 },
  l3: { level: 2, component: 'card', preset: 'apple' },
  l4: { step: 0.035, rim: 0.5, hairline: 0.5, shadow: true },
  l5: { hue: 250, chroma: 0.06, derive: true, backdrop: 'paper', tinted: true },
  l6: { blur: 14, saturate: 1.6, scrim: 0.35, scrimColor: 'light', backdrop: 'gradient', x: 50, y: 50 },
  l7: { refraction: 18, blur: 8, grain: 0.12, edge: 0.5, specular: 0.6 },
  l8: { mode: 'split', glass: true },
};

export const STAGE_COMPONENTS: StageComponent[] = ['card', 'dropdown', 'popover', 'modal', 'toast'];
export const SHADOW_BACKDROPS: ShadowBackdrop[] = ['white', 'paper', 'brand', 'dark'];
export const BLUR_BACKDROPS: BlurBackdrop[] = ['stripes', 'checker', 'gradient', 'photo'];
export const STAGE_MODES: StageMode[] = ['split', 'light', 'dark'];
