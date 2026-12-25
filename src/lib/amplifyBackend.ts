import { createClient } from '@aws-amplifygen3/backend-client-js';
import type { AppState, Theme } from '../core/state';
import { encodeState } from '../core/urlState';

export interface PresetPreviewMeta {
  angle: number;
  elevation: number;
  blur: number;
  hue: number;
  preset: string;
}

export interface SurfacePreset {
  id: string;
  slug: string;
  title: string;
  author_name: string;
  note: string;
  theme: Theme;
  state_query: string;
  preview_meta: PresetPreviewMeta;
  likes_count: number;
  created_at: string;
}

export interface PublishPresetInput {
  title: string;
  authorName: string;
  note: string;
  state: AppState;
}

export type PresetSort = 'newest' | 'popular';

const LOCAL_STORAGE_KEY = 'sl-cloud-presets-fallback-v1';

export const CURATED_LOCAL_PRESETS: SurfacePreset[] = [
  {
    id: 'local-editorial-paper',
    slug: 'editorial-paper-light',
    title: 'Editorial Paper · Crisp Contact',
    author_name: 'Surface Lab',
    note: 'High overhead 112 deg key light with tight contact shadow and neutral paper elevation.',
    theme: 'light',
    state_query:
      'v=1&t=l&an=112&he=1.15&so=0.45&in=0.78&ct=1&am=1&el=2.4&is=0&lv=2&co=card&pr=apple&sp=0.055&ri=0.65&hr=0.45&sh=1&hu=220&ch=0.08&dv=1&bg=paper&tn=1&bl=16&sa=1.35&sc=0.58&sk=light&bk=photo&gx=48&gy=46&rf=18&rb=10&gr=0.14&ed=0.72&st=card&md=glass',
    preview_meta: { angle: 112, elevation: 2, blur: 16, hue: 220, preset: 'apple' },
    likes_count: 14,
    created_at: '2026-12-25T10:00:00.000Z',
  },
  {
    id: 'local-obsidian-rim',
    slug: 'obsidian-rim-dark',
    title: 'Obsidian Rim · Dark Step 0.07',
    author_name: 'Surface Lab',
    note: 'Tactile dark-mode depth driven by 7% luminance steps and specular top hairline.',
    theme: 'dark',
    state_query:
      'v=1&t=d&an=95&he=1.3&so=0.6&in=0.85&ct=1&am=1&el=3.2&is=0&lv=3&co=popover&pr=linear&sp=0.07&ri=0.88&hr=0.72&sh=1&hu=258&ch=0.14&dv=1&bg=ink&tn=1&bl=22&sa=1.5&sc=0.66&sk=dark&bk=mesh&gx=52&gy=44&rf=24&rb=12&gr=0.18&ed=0.85&st=dialog&md=elevated',
    preview_meta: { angle: 95, elevation: 3, blur: 22, hue: 258, preset: 'linear' },
    likes_count: 11,
    created_at: '2026-12-25T09:00:00.000Z',
  },
  {
    id: 'local-cobalt-glass',
    slug: 'cobalt-liquid-glass',
    title: 'Cobalt Liquid Glass · APCA Safe',
    author_name: 'Surface Lab',
    note: 'Saturated frosted glass with 26px blur, 0.72 scrim and chromatic cobalt shadow.',
    theme: 'light',
    state_query:
      'v=1&t=l&an=128&he=1.45&so=0.72&in=0.92&ct=1&am=1&el=3.8&is=0&lv=4&co=modal&pr=stripe&sp=0.05&ri=0.7&hr=0.55&sh=1&hu=236&ch=0.18&dv=1&bg=tint&tn=1&bl=26&sa=1.65&sc=0.72&sk=light&bk=photo&gx=50&gy=50&rf=30&rb=14&gr=0.12&ed=0.9&st=toast&md=glass',
    preview_meta: { angle: 128, elevation: 4, blur: 26, hue: 236, preset: 'stripe' },
    likes_count: 9,
    created_at: '2026-12-25T08:00:00.000Z',
  },
];

function getBackendEnv(): { url: string; key: string } {
  const url = (import.meta.env.AMPLIFY_BACKEND_URL ?? '').trim();
  const key = (import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '').trim();
  return { url, key };
}

export function isCloudBackendConfigured(): boolean {
  const { url, key } = getBackendEnv();
  return Boolean(url && key);
}

let cachedClient: ReturnType<typeof createClient> | undefined;

function getClient() {
  if (cachedClient) return cachedClient;
  const { url, key } = getBackendEnv();
  if (!url || !key) return undefined;
  cachedClient = createClient(url, key);
  return cachedClient;
}

export function makeSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const rand = Math.random().toString(36).slice(2, 6).replace(/[^a-z0-9]/g, 'a');
  const prefix = base.length >= 2 ? base : 'recipe';
  return `${prefix}-${rand}`.slice(0, 48);
}

export function extractPreviewMeta(state: AppState): PresetPreviewMeta {
  return {
    angle: Math.round(state.l1.angle),
    elevation: Math.round(state.l3.level),
    blur: Math.round(state.l6.blur),
    hue: Math.round(state.l5.hue),
    preset: state.l3.preset,
  };
}

function readLocalPresets(): SurfacePreset[] {
  if (typeof window === 'undefined') return [...CURATED_LOCAL_PRESETS];
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [...CURATED_LOCAL_PRESETS];
    const parsed = JSON.parse(raw) as SurfacePreset[];
    if (!Array.isArray(parsed) || parsed.length === 0) return [...CURATED_LOCAL_PRESETS];
    return parsed;
  } catch {
    return [...CURATED_LOCAL_PRESETS];
  }
}

function writeLocalPresets(items: SurfacePreset[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* ignore quota/private mode errors */
  }
}

function sortPresets(items: SurfacePreset[], sort: PresetSort): SurfacePreset[] {
  return [...items].sort((a, b) => {
    if (sort === 'popular') {
      if (b.likes_count !== a.likes_count) return b.likes_count - a.likes_count;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

export async function listPresets(
  sort: PresetSort = 'newest',
): Promise<{ items: SurfacePreset[]; mode: 'cloud' | 'local'; error?: string }> {
  const client = getClient();
  if (!client) {
    return { items: sortPresets(readLocalPresets(), sort), mode: 'local' };
  }

  try {
    const query = client
      .from('surface_presets')
      .select('id, slug, title, author_name, note, theme, state_query, preview_meta, likes_count, created_at')
      .order(sort === 'popular' ? 'likes_count' : 'created_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(24);

    const { data, error } = await query;
    if (error || !Array.isArray(data)) {
      return {
        items: sortPresets(readLocalPresets(), sort),
        mode: 'local',
        error: error?.message ?? 'Cloud query failed',
      };
    }
    return { items: data as unknown as SurfacePreset[], mode: 'cloud' };
  } catch (err) {
    return {
      items: sortPresets(readLocalPresets(), sort),
      mode: 'local',
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export async function getPresetBySlug(slug: string): Promise<SurfacePreset | null> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return null;

  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('surface_presets')
        .select('id, slug, title, author_name, note, theme, state_query, preview_meta, likes_count, created_at')
        .eq('slug', clean)
        .maybeSingle();
      if (!error && data) return data as unknown as SurfacePreset;
    } catch {
      /* fall through to local */
    }
  }
  return readLocalPresets().find((p) => p.slug === clean) ?? null;
}

export async function publishPreset(
  input: PublishPresetInput,
): Promise<{ preset: SurfacePreset; mode: 'cloud' | 'local'; error?: string }> {
  const title = input.title.trim().slice(0, 64);
  const author_name = (input.authorName.trim() || 'Anonymous').slice(0, 32);
  const note = input.note.trim().slice(0, 200);
  const slug = makeSlug(title);
  const state_query = encodeState(input.state);
  const preview_meta = extractPreviewMeta(input.state);
  const theme: Theme = input.state.theme;

  const client = getClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('surface_presets')
        .insert({
          slug,
          title,
          author_name,
          note,
          theme,
          state_query,
          preview_meta,
          likes_count: 0,
        })
        .select('id, slug, title, author_name, note, theme, state_query, preview_meta, likes_count, created_at')
        .single();

      if (!error && data) {
        return { preset: data as unknown as SurfacePreset, mode: 'cloud' };
      }
      const localPreset: SurfacePreset = {
        id: `local-${Date.now()}`,
        slug,
        title,
        author_name,
        note,
        theme,
        state_query,
        preview_meta,
        likes_count: 0,
        created_at: new Date().toISOString(),
      };
      const next = [localPreset, ...readLocalPresets()];
      writeLocalPresets(next);
      return { preset: localPreset, mode: 'local', error: error?.message ?? 'Cloud insert failed' };
    } catch (err) {
      const localPreset: SurfacePreset = {
        id: `local-${Date.now()}`,
        slug,
        title,
        author_name,
        note,
        theme,
        state_query,
        preview_meta,
        likes_count: 0,
        created_at: new Date().toISOString(),
      };
      const next = [localPreset, ...readLocalPresets()];
      writeLocalPresets(next);
      return {
        preset: localPreset,
        mode: 'local',
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  const localPreset: SurfacePreset = {
    id: `local-${Date.now()}`,
    slug,
    title,
    author_name,
    note,
    theme,
    state_query,
    preview_meta,
    likes_count: 0,
    created_at: new Date().toISOString(),
  };
  const next = [localPreset, ...readLocalPresets()];
  writeLocalPresets(next);
  return { preset: localPreset, mode: 'local' };
}

export async function upvotePreset(
  preset: SurfacePreset,
): Promise<{ likes_count: number; mode: 'cloud' | 'local'; error?: string }> {
  const nextLikes = Math.min(100000, (preset.likes_count || 0) + 1);
  const client = getClient();
  if (client && !preset.id.startsWith('local-')) {
    try {
      const { data, error } = await client
        .from('surface_presets')
        .update({ likes_count: nextLikes })
        .eq('id', preset.id)
        .select('likes_count')
        .single();
      if (!error && data && typeof (data as { likes_count?: number }).likes_count === 'number') {
        return { likes_count: (data as { likes_count: number }).likes_count, mode: 'cloud' };
      }
      return { likes_count: nextLikes, mode: 'local', error: error?.message ?? 'Upvote failed' };
    } catch (err) {
      return {
        likes_count: nextLikes,
        mode: 'local',
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  const items = readLocalPresets().map((p) => (p.id === preset.id ? { ...p, likes_count: nextLikes } : p));
  writeLocalPresets(items);
  return { likes_count: nextLikes, mode: 'local' };
}
