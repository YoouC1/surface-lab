import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_STATE } from '../src/core/state';
import { getState, loadState, resetAll } from '../src/core/store';
import { decodeState } from '../src/core/urlState';
import {
  CURATED_LOCAL_PRESETS,
  extractPreviewMeta,
  getPresetBySlug,
  isCloudBackendConfigured,
  listPresets,
  makeSlug,
  publishPreset,
  upvotePreset,
} from '../src/lib/amplifyBackend';

describe('Cloud Surface Preset Gallery backend client', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetAll(false);
  });

  it('generates valid lowercase slugs matching Postgres check constraint', () => {
    const slug = makeSlug('Editorial Paper · Crisp Contact!');
    expect(slug).toMatch(/^[a-z0-9][a-z0-9-]{2,47}$/);
    const zhSlug = makeSlug('暖纸张柔和阴影');
    expect(zhSlug).toMatch(/^recipe-[a-z0-9]{4}$/);
  });

  it('extracts preview metadata from app state', () => {
    const meta = extractPreviewMeta(DEFAULT_STATE);
    expect(meta.angle).toBe(Math.round(DEFAULT_STATE.l1.angle));
    expect(meta.elevation).toBe(Math.round(DEFAULT_STATE.l3.level));
    expect(meta.blur).toBe(Math.round(DEFAULT_STATE.l6.blur));
    expect(meta.hue).toBe(Math.round(DEFAULT_STATE.l5.hue));
    expect(meta.preset).toBe(DEFAULT_STATE.l3.preset);
  });

  it('falls back gracefully to curated local presets when backend env is unset', async () => {
    expect(isCloudBackendConfigured()).toBe(false);
    const res = await listPresets('popular');
    expect(res.mode).toBe('local');
    expect(res.items.length).toBe(CURATED_LOCAL_PRESETS.length);
    expect(res.items[0]!.likes_count).toBeGreaterThanOrEqual(res.items[1]!.likes_count);
  });

  it('publishes, fetches by slug, upvotes, and loads state round-trip in fallback mode', async () => {
    const customState = {
      ...DEFAULT_STATE,
      theme: 'dark' as const,
      l1: { ...DEFAULT_STATE.l1, angle: 142 },
      l6: { ...DEFAULT_STATE.l6, blur: 28 },
    };
    const pub = await publishPreset({
      title: 'Midnight Glass Test',
      authorName: 'Tester',
      note: 'High blur dark glass',
      state: customState,
    });
    expect(pub.mode).toBe('local');
    expect(pub.preset.title).toBe('Midnight Glass Test');
    expect(pub.preset.preview_meta.angle).toBe(142);

    const fetched = await getPresetBySlug(pub.preset.slug);
    expect(fetched).not.toBeNull();
    expect(fetched?.slug).toBe(pub.preset.slug);

    const up = await upvotePreset(pub.preset);
    expect(up.likes_count).toBe(1);

    const decoded = decodeState(`?${fetched!.state_query}`);
    loadState(decoded);
    expect(getState().theme).toBe('dark');
    expect(Math.round(getState().l1.angle)).toBe(142);
    expect(Math.round(getState().l6.blur)).toBe(28);
  });
});
