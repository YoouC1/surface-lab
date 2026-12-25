import { useSyncExternalStore } from 'react';
import { DEFAULT_STATE, type AppState, type Theme } from './state';
import { decodeState, structuredCloneState } from './urlState';

const THEME_KEY = 'sl-theme';

function readInitialState(): AppState {
  if (typeof window === 'undefined') return structuredCloneState(DEFAULT_STATE);
  const query = window.location.search;
  if (query && query.length > 1) {
    return decodeState(query);
  }
  const state = structuredCloneState(DEFAULT_STATE);
  const stored = window.localStorage.getItem(THEME_KEY);
  if (stored === 'light' || stored === 'dark') {
    state.theme = stored;
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    state.theme = 'dark';
  }
  return state;
}

let state: AppState = readInitialState();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getState(): AppState {
  return state;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function applyThemeToDom(theme: Theme) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }
}

function persistTheme(theme: Theme) {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* storage may be unavailable (private mode) */
  }
}

export function initStore() {
  applyThemeToDom(state.theme);
  if (typeof window !== 'undefined') {
    const query = window.location.search;
    if (query && query.length > 1) {
      // A shared link brings its own theme: keep it in storage too.
      persistTheme(state.theme);
    }
  }
}

export function setAppState(updater: (prev: AppState) => AppState) {
  const prev = state;
  const next = updater(prev);
  if (next === prev) return;
  state = next;
  if (next.theme !== prev.theme) {
    applyThemeToDom(next.theme);
  }
  emit();
}

export function setTheme(theme: Theme) {
  persistTheme(theme);
  setAppState((prev) => (prev.theme === theme ? prev : { ...prev, theme }));
}

export function setLab<K extends 'l1' | 'l2' | 'l3' | 'l4' | 'l5' | 'l6' | 'l7' | 'l8'>(
  key: K,
  patch: Partial<AppState[K]>,
) {
  setAppState((prev) => {
    let changed = false;
    const current = prev[key] as unknown as Record<string, unknown>;
    for (const [k, v] of Object.entries(patch)) {
      if (current[k] !== v) {
        changed = true;
        break;
      }
    }
    if (!changed) return prev;
    return { ...prev, [key]: { ...prev[key], ...patch } };
  });
}

export function resetLab(key: 'l1' | 'l2' | 'l3' | 'l4' | 'l5' | 'l6' | 'l7' | 'l8') {
  setAppState((prev) => ({ ...prev, [key]: { ...DEFAULT_STATE[key] } }));
}

export function loadState(next: AppState) {
  state = structuredCloneState(next);
  applyThemeToDom(state.theme);
  persistTheme(state.theme);
  emit();
}

export function resetAll(keepTheme = true) {
  const fresh = structuredCloneState(DEFAULT_STATE);
  if (keepTheme) fresh.theme = state.theme;
  state = { ...fresh, theme: keepTheme ? state.theme : fresh.theme };
  applyThemeToDom(state.theme);
  emit();
}

export function useAppState<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  );
}
