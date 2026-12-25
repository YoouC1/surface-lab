import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getState, loadState, useAppState } from '../core/store';
import { decodeState } from '../core/urlState';
import { useT } from '../i18n';
import { useToast } from '../components/Toast';
import { copyText } from '../lib/clipboard';
import { layersToBoxShadow, multiLayerShadow } from '../core/shadow';
import {
  getPresetBySlug,
  listPresets,
  publishPreset,
  upvotePreset,
  type PresetSort,
  type SurfacePreset,
} from '../lib/amplifyBackend';

function presetShareUrl(slug: string, lang: 'en' | 'zh'): string {
  const origin = typeof window !== 'undefined' && window.location ? window.location.origin : '';
  const path = lang === 'zh' ? '/zh/' : '/';
  return `${origin}${path}?preset=${encodeURIComponent(slug)}#cloud-gallery`;
}

function PresetMiniSpecimen({ preset }: { preset: SurfacePreset }) {
  const dark = preset.theme === 'dark';
  const angle = preset.preview_meta?.angle ?? 110;
  const elevation = preset.preview_meta?.elevation ?? 2;
  const blur = preset.preview_meta?.blur ?? 16;
  const hue = preset.preview_meta?.hue ?? 220;
  const layers = multiLayerShadow({
    elevation: Math.min(1, Math.max(0.18, elevation / 5)),
    layers: 4,
    hue,
    chroma: dark ? 0.03 : 0.04,
    colorL: dark ? 0.1 : 0.22,
    blurScale: 0.85,
    offsetScale: 0.75,
    opacityBase: dark ? 0.5 : 0.32,
    opacityFalloff: 0.62,
    spread: 0.3,
  });
  const shadowCss = layersToBoxShadow(layers);

  return (
    <div
      className="relative flex h-[112px] items-center justify-center overflow-hidden rounded-[10px] border border-hairline"
      style={{
        background: dark
          ? `radial-gradient(circle at 22% 18%, oklch(0.3 0.03 ${hue} / 0.5), transparent 62%), oklch(0.2 0.006 270)`
          : `radial-gradient(circle at 22% 18%, oklch(0.92 0.04 ${hue} / 0.7), transparent 62%), oklch(0.9 0.003 90)`,
      }}
      aria-hidden="true"
    >
      <div
        className="flex h-[56px] w-[124px] items-center justify-between rounded-[12px] px-3"
        style={{
          background: dark ? 'oklch(0.31 0.006 270)' : '#ffffff',
          border: dark ? '1px solid oklch(1 0 0 / 0.1)' : '1px solid oklch(0 0 0 / 0.08)',
          boxShadow: dark ? `inset 0 1px 0 oklch(1 0 0 / 0.1), ${shadowCss}` : shadowCss,
          backdropFilter: `blur(${Math.min(18, Math.max(4, Math.round(blur * 0.4)))}px)`,
        }}
      >
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: `oklch(0.62 0.16 ${hue})` }} />
        <span
          className="font-mono text-[10px] tracking-[0.08em]"
          style={{ color: dark ? 'oklch(0.86 0.004 270)' : 'oklch(0.24 0.006 270)' }}
        >
          L{elevation} · {angle}°
        </span>
      </div>
    </div>
  );
}

export function CloudPresetGallery() {
  const { t, lang } = useT();
  const c = t.cloudGallery;
  const toast = useToast();
  const currentTheme = useAppState((s) => s.theme);
  const currentAngle = useAppState((s) => Math.round(s.l1.angle));
  const currentLevel = useAppState((s) => Math.round(s.l3.level));
  const currentBlur = useAppState((s) => Math.round(s.l6.blur));

  const [items, setItems] = useState<SurfacePreset[]>([]);
  const [mode, setMode] = useState<'cloud' | 'local'>('cloud');
  const [sort, setSort] = useState<PresetSort>('newest');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [upvotingId, setUpvotingId] = useState<string | null>(null);
  const [activeSlug, setActiveSlug] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const refresh = useCallback(async (nextSort: PresetSort) => {
    setLoading(true);
    const res = await listPresets(nextSort);
    setItems(res.items);
    setMode(res.mode);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh(sort);
  }, [refresh, sort]);

  // Auto-load ?preset=<slug> deep links if present in URL
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('preset');
    if (!slug) return;
    let cancelled = false;
    void (async () => {
      const preset = await getPresetBySlug(slug);
      if (cancelled || !preset) return;
      loadState(decodeState(`?${preset.state_query}`));
      setActiveSlug(preset.slug);
      toast.show(`${c.loadedToast}: ${preset.title}`);
    })();
    return () => {
      cancelled = true;
    };
  }, [c.loadedToast, toast]);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (trimmed.length < 2) {
      setFormError(c.titleError);
      return;
    }
    setFormError(null);
    setSubmitting(true);
    const res = await publishPreset({
      title: trimmed,
      authorName,
      note,
      state: getState(),
    });
    setSubmitting(false);
    setMode(res.mode);
    setItems((prev) => [res.preset, ...prev.filter((p) => p.slug !== res.preset.slug)]);
    setActiveSlug(res.preset.slug);
    setTitle('');
    setNote('');
    toast.show(res.mode === 'cloud' ? c.publishedCloudToast : c.publishedLocalToast);
  };

  const handleApply = (preset: SurfacePreset) => {
    const decoded = decodeState(`?${preset.state_query}`);
    loadState(decoded);
    setActiveSlug(preset.slug);
    try {
      const path = lang === 'zh' ? '/zh/' : '/';
      window.history.replaceState(null, '', `${path}?preset=${encodeURIComponent(preset.slug)}#cloud-gallery`);
    } catch {
      /* ignore history restrictions */
    }
    toast.show(`${c.loadedToast}: ${preset.title}`);
  };

  const handleCopyShare = async (preset: SurfacePreset) => {
    const ok = await copyText(presetShareUrl(preset.slug, lang));
    toast.show(ok ? c.copiedLinkToast : c.copyFailedToast);
  };

  const handleUpvote = async (preset: SurfacePreset) => {
    if (upvotingId === preset.id) return;
    setUpvotingId(preset.id);
    const res = await upvotePreset(preset);
    setUpvotingId(null);
    setItems((prev) =>
      prev.map((p) => (p.id === preset.id ? { ...p, likes_count: res.likes_count } : p)),
    );
  };

  return (
    <section
      id="cloud-gallery"
      aria-labelledby="cloud-gallery-title"
      className="scroll-mt-24 pt-20 lg:pt-28"
    >
      <div className="essay-col">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">{c.eyebrow}</p>
          <span
            data-testid="cloud-backend-badge"
            className="inline-flex items-center gap-2 rounded-full border border-hairline bg-paper px-3 py-1 font-mono text-[10.5px] tracking-[0.06em] text-ink-soft"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ background: mode === 'cloud' ? '#16a34a' : '#d97706' }}
              aria-hidden="true"
            />
            {mode === 'cloud' ? c.badgeCloud : c.badgeLocal}
          </span>
        </div>

        <h2 id="cloud-gallery-title" className="essay-h2 mt-3 text-[1.9rem] sm:text-[2.35rem]">
          {c.title}
        </h2>
        <p className="mt-4 text-[1.05rem] leading-relaxed text-ink-soft">{c.lede}</p>

        {/* Publish form */}
        <form
          onSubmit={handlePublish}
          className="mt-7 rounded-2xl border border-hairline bg-paper p-5 sm:p-6"
          aria-label={c.publishHeading}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="red-pill" aria-hidden="true" />
              <h3 className="text-[14.5px] font-semibold">{c.publishHeading}</h3>
            </div>
            <span className="font-mono text-[11px] tabular text-muted">
              {currentTheme === 'dark' ? t.ui.themeDark : t.ui.themeLight} · {currentAngle}° · L{currentLevel} · blur {currentBlur}px
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
                {c.titleLabel}
              </span>
              <input
                type="text"
                name="presetTitle"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={c.titlePlaceholder}
                maxLength={64}
                required
                className="mt-1.5 w-full rounded-xl border border-hairline bg-subtle px-3 py-2 text-[13.5px] text-ink outline-none focus:border-ink"
              />
            </label>
            <label className="block">
              <span className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
                {c.authorLabel}
              </span>
              <input
                type="text"
                name="presetAuthor"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder={c.authorPlaceholder}
                maxLength={32}
                className="mt-1.5 w-full rounded-xl border border-hairline bg-subtle px-3 py-2 text-[13.5px] text-ink outline-none focus:border-ink"
              />
            </label>
          </div>

          <label className="mt-3 block">
            <span className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
              {c.noteLabel}
            </span>
            <input
              type="text"
              name="presetNote"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={c.notePlaceholder}
              maxLength={200}
              className="mt-1.5 w-full rounded-xl border border-hairline bg-subtle px-3 py-2 text-[13.5px] text-ink outline-none focus:border-ink"
            />
          </label>

          {formError ? (
            <p className="mt-2 text-[12px] text-red-600" role="alert">
              {formError}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12px] text-muted">{c.publishHint}</p>
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary"
              data-testid="publish-preset-btn"
            >
              {submitting ? c.publishing : c.publishBtn}
            </button>
          </div>
        </form>

        {/* Gallery header & sort */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            {c.galleryCount.replace('{n}', String(items.length))}
          </p>
          <div className="segmented" role="group" aria-label={c.sortAria}>
            <button
              type="button"
              aria-pressed={sort === 'newest'}
              onClick={() => setSort('newest')}
            >
              {c.sortNewest}
            </button>
            <button
              type="button"
              aria-pressed={sort === 'popular'}
              onClick={() => setSort('popular')}
            >
              {c.sortPopular}
            </button>
          </div>
        </div>

        {/* Preset cards */}
        {loading ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-56 animate-pulse rounded-2xl border border-hairline bg-paper p-4"
              />
            ))}
          </div>
        ) : (
          <div
            className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            data-testid="cloud-preset-list"
          >
            {items.map((preset, index) => {
              const isLoaded = activeSlug === preset.slug;
              return (
                <article
                  key={preset.id}
                  data-testid="cloud-preset-card"
                  className="lab-frame flex min-w-0 flex-col"
                  style={isLoaded ? { borderColor: 'var(--sl-ink)' } : undefined}
                >
                  <div className="lab-body">
                    <PresetMiniSpecimen preset={preset} />
                    <h4 className="mt-3 text-[13.5px] font-semibold leading-snug text-ink" style={{ textWrap: 'balance' } as React.CSSProperties}>
                      {preset.title}
                    </h4>
                    <p
                      className="mt-1 truncate font-mono text-[10px] text-muted"
                      title={`${preset.author_name} · #${preset.slug} · ${preset.theme}`}
                    >
                      No. {String(index + 1).padStart(2, '0')} · {preset.author_name} · #{preset.slug} · {preset.theme}
                    </p>
                    {preset.note ? (
                      <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">{preset.note}</p>
                    ) : null}
                  </div>
                  <div className="mt-auto flex flex-wrap items-center gap-2 px-4 pb-3 sm:px-[22px]">
                    <button
                      type="button"
                      className="btn btn-sm btn-primary flex-1 justify-center"
                      onClick={() => handleApply(preset)}
                    >
                      {isLoaded ? c.loadedBtn : c.loadBtn}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void handleCopyShare(preset)}
                      title={c.shareBtn}
                    >
                      {c.shareBtn}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm font-mono tabular"
                      disabled={upvotingId === preset.id}
                      onClick={() => void handleUpvote(preset)}
                      aria-label={`${c.upvoteAria} ${preset.title}`}
                    >
                      ▲ {preset.likes_count}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
