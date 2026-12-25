import type { SurfacePreset } from '../lib/amplifyBackend';

/**
 * Cloud preset deep links (Phase 3).
 *
 * A saved cloud preset is shared as `?preset=<slug>`. `?recipe=<slug>` is accepted
 * as an alias on load. Both are independent of the encoded lab state query
 * (`v=1&t=...`), which keeps working unchanged.
 */

export type PresetLinkKey = 'preset' | 'recipe';

export type PresetLink =
  | { kind: 'none' }
  | { kind: 'invalid'; raw: string; key: PresetLinkKey }
  | { kind: 'slug'; slug: string; key: PresetLinkKey };

export type PresetHydration =
  | { status: 'none' }
  | { status: 'loaded'; slug: string; preset: SurfacePreset }
  | { status: 'missing'; slug: string };

/** Mirrors the `slug` CHECK constraint on `public.surface_presets`. */
export const PRESET_SLUG_RE = /^[a-z0-9][a-z0-9-]{2,47}$/;

export const PRESET_LINK_KEYS: readonly PresetLinkKey[] = ['preset', 'recipe'];

export function normalizePresetSlug(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidPresetSlug(slug: string): boolean {
  return PRESET_SLUG_RE.test(slug);
}

/**
 * Read a cloud preset deep link from a query string (with or without "?").
 * `preset` wins when both keys are present. Never throws.
 */
export function readPresetLink(search: string): PresetLink {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  } catch {
    return { kind: 'none' };
  }
  for (const key of PRESET_LINK_KEYS) {
    const raw = params.get(key);
    if (raw === null) continue;
    const slug = normalizePresetSlug(raw);
    if (!isValidPresetSlug(slug)) return { kind: 'invalid', raw, key };
    return { kind: 'slug', slug, key };
  }
  return { kind: 'none' };
}

export function localePath(lang: 'en' | 'zh'): string {
  return lang === 'zh' ? '/zh/' : '/';
}

/** Build the one-click share URL for a saved cloud preset, keeping the locale path. */
export function buildPresetShareUrl(slug: string, lang: 'en' | 'zh', origin?: string): string {
  const orig = (
    origin ?? (typeof window !== 'undefined' && window.location ? window.location.origin : '')
  ).replace(/\/$/, '');
  return `${orig}${localePath(lang)}?preset=${encodeURIComponent(normalizePresetSlug(slug))}#cloud-gallery`;
}

/**
 * Resolve a deep link against a preset lookup (Amplify Gen 3 Postgres, with the
 * local fallback inside `getPresetBySlug`). Unknown, malformed or failing
 * lookups resolve to `missing` so the caller can show a graceful notice.
 */
export async function hydratePresetFromSearch(
  search: string,
  lookup: (slug: string) => Promise<SurfacePreset | null>,
): Promise<PresetHydration> {
  const link = readPresetLink(search);
  if (link.kind === 'none') return { status: 'none' };
  if (link.kind === 'invalid') {
    return { status: 'missing', slug: link.raw.trim().slice(0, 48) };
  }
  try {
    const preset = await lookup(link.slug);
    if (!preset || typeof preset.state_query !== 'string') {
      return { status: 'missing', slug: link.slug };
    }
    return { status: 'loaded', slug: preset.slug, preset };
  } catch {
    return { status: 'missing', slug: link.slug };
  }
}
