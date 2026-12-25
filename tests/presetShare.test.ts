import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildPresetShareUrl,
  hydratePresetFromSearch,
  isValidPresetSlug,
  localePath,
  readPresetLink,
} from '../src/core/presetShare';
import { CURATED_LOCAL_PRESETS, getPresetBySlug } from '../src/lib/amplifyBackend';
import { buildShareUrl, decodeState, encodeState } from '../src/core/urlState';
import { DEFAULT_STATE } from '../src/core/state';
import { getState, loadState } from '../src/core/store';

const ORIGIN = 'https://preview-p7ul--surface-lab.amplify.app';

describe('cloud preset share link generation', () => {
  it('builds an EN share URL with ?preset=<slug> and the gallery hash', () => {
    expect(buildPresetShareUrl('obsidian-rim-dark', 'en', ORIGIN)).toBe(
      ORIGIN + '/?preset=obsidian-rim-dark#cloud-gallery',
    );
  });

  it('preserves the /zh/ locale path when copied from the Chinese page', () => {
    expect(buildPresetShareUrl('obsidian-rim-dark', 'zh', ORIGIN)).toBe(
      ORIGIN + '/zh/?preset=obsidian-rim-dark#cloud-gallery',
    );
    expect(localePath('zh')).toBe('/zh/');
    expect(localePath('en')).toBe('/');
  });

  it('normalises slug case and strips a trailing slash from the origin', () => {
    expect(buildPresetShareUrl('  Cobalt-Liquid-Glass ', 'en', ORIGIN + '/')).toBe(
      ORIGIN + '/?preset=cobalt-liquid-glass#cloud-gallery',
    );
  });

  it('round-trips every curated preset slug through the share URL parser', () => {
    for (const preset of CURATED_LOCAL_PRESETS) {
      for (const lang of ['en', 'zh'] as const) {
        const url = new URL(buildPresetShareUrl(preset.slug, lang, ORIGIN));
        expect(url.pathname).toBe(localePath(lang));
        expect(readPresetLink(url.search)).toEqual({ kind: 'slug', slug: preset.slug, key: 'preset' });
      }
    }
  });
});

describe('cloud preset deep link parsing', () => {
  it('reads ?preset=<slug>', () => {
    expect(readPresetLink('?preset=editorial-paper-light')).toEqual({
      kind: 'slug',
      slug: 'editorial-paper-light',
      key: 'preset',
    });
    expect(readPresetLink('preset=editorial-paper-light')).toMatchObject({ kind: 'slug' });
  });

  it('accepts ?recipe=<slug> as an alias', () => {
    expect(readPresetLink('?recipe=cobalt-liquid-glass')).toEqual({
      kind: 'slug',
      slug: 'cobalt-liquid-glass',
      key: 'recipe',
    });
  });

  it('prefers preset when both keys are present', () => {
    expect(readPresetLink('?recipe=cobalt-liquid-glass&preset=obsidian-rim-dark')).toMatchObject({
      slug: 'obsidian-rim-dark',
      key: 'preset',
    });
  });

  it('returns none when no preset key is present', () => {
    expect(readPresetLink('')).toEqual({ kind: 'none' });
    expect(readPresetLink('?' + encodeState(DEFAULT_STATE))).toEqual({ kind: 'none' });
  });

  it('flags malformed slugs as invalid instead of throwing', () => {
    expect(readPresetLink('?preset=')).toMatchObject({ kind: 'invalid' });
    expect(readPresetLink('?preset=%3Cscript%3E')).toMatchObject({ kind: 'invalid' });
    expect(readPresetLink('?recipe=ab')).toMatchObject({ kind: 'invalid', key: 'recipe' });
    expect(isValidPresetSlug('obsidian-rim-dark')).toBe(true);
    expect(isValidPresetSlug('-bad')).toBe(false);
  });
});

describe('cloud preset URL hydration', () => {
  beforeEach(() => {
    loadState(DEFAULT_STATE);
  });

  it('hydrates a saved preset from the lookup and applies it to every lab', async () => {
    const result = await hydratePresetFromSearch('?preset=obsidian-rim-dark', getPresetBySlug);
    expect(result.status).toBe('loaded');
    if (result.status !== 'loaded') throw new Error('expected loaded');
    loadState(decodeState('?' + result.preset.state_query));
    expect(getState().theme).toBe('dark');
    expect(Math.round(getState().l1.angle)).toBe(95);
    expect(Math.round(getState().l6.blur)).toBe(22);
  });

  it('hydrates through the ?recipe= alias too', async () => {
    const result = await hydratePresetFromSearch('?recipe=cobalt-liquid-glass', getPresetBySlug);
    expect(result.status).toBe('loaded');
    if (result.status !== 'loaded') throw new Error('expected loaded');
    expect(result.preset.slug).toBe('cobalt-liquid-glass');
  });

  it('falls back gracefully when the preset is not found', async () => {
    const before = encodeState(getState());
    const result = await hydratePresetFromSearch('?preset=does-not-exist-xyz', getPresetBySlug);
    expect(result).toEqual({ status: 'missing', slug: 'does-not-exist-xyz' });
    expect(encodeState(getState())).toBe(before);
  });

  it('falls back gracefully when the lookup rejects (network failure)', async () => {
    const lookup = vi.fn(async () => {
      throw new Error('offline');
    });
    await expect(hydratePresetFromSearch('?preset=obsidian-rim-dark', lookup)).resolves.toEqual({
      status: 'missing',
      slug: 'obsidian-rim-dark',
    });
  });

  it('treats malformed deep links as missing without calling the lookup', async () => {
    const lookup = vi.fn(async () => null);
    const result = await hydratePresetFromSearch('?preset=%3Cb%3E', lookup);
    expect(result.status).toBe('missing');
    expect(lookup).not.toHaveBeenCalled();
  });

  it('does nothing for URLs without a preset key', async () => {
    const lookup = vi.fn(async () => null);
    expect(await hydratePresetFromSearch('?v=1&t=d', lookup)).toEqual({ status: 'none' });
    expect(lookup).not.toHaveBeenCalled();
  });
});

describe('existing encoded share URL state stays backwards-compatible', () => {
  it('keeps the encoded lab-state share URL format and decoding unchanged', () => {
    const state = { ...DEFAULT_STATE, theme: 'dark' as const, l1: { ...DEFAULT_STATE.l1, angle: 142 } };
    const url = new URL(buildShareUrl(state, ORIGIN, 'zh'));
    expect(url.pathname).toBe('/zh/');
    expect(url.searchParams.get('v')).toBe('1');
    expect(url.searchParams.get('preset')).toBeNull();
    const decoded = decodeState(url.search);
    expect(decoded.theme).toBe('dark');
    expect(decoded.l1.angle).toBe(142);
  });

  it('ignores the preset key when decoding lab state (defaults, no throw)', () => {
    expect(decodeState('?preset=obsidian-rim-dark')).toEqual(decodeState(''));
  });
});
