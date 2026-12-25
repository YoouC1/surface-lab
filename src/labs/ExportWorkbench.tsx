import { useMemo, useState, type ReactNode } from 'react';
import { useT } from '../i18n';
import { useAppState } from '../core/store';
import { generateCss, generateSvgFilter, generateTailwindTheme, generateTokensJson } from '../core/export';
import { buildShareUrl } from '../core/urlState';
import { copyText, downloadBlob } from '../lib/clipboard';
import { renderSpecimenCard } from '../lib/pngCard';
import { useToast } from '../components/Toast';
import { IconCopy, IconDownload } from '../components/icons';

type FormatId = 'css' | 'tailwind' | 'tokens' | 'svg' | 'share' | 'png';

const FORMATS: FormatId[] = ['css', 'tailwind', 'tokens', 'svg', 'share', 'png'];

export function ExportWorkbench() {
  const { t, lang } = useT();
  const state = useAppState((st) => st);
  const toast = useToast();
  const e = t.exportRoom;
  const [active, setActive] = useState<FormatId>('css');

  const css = useMemo(() => generateCss(state), [state]);
  const tailwind = useMemo(() => generateTailwindTheme(state), [state]);
  const tokens = useMemo(() => generateTokensJson(state), [state]);
  const svg = useMemo(() => generateSvgFilter(state), [state]);
  const shareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://surface-light-lab.vercel.app';
    return buildShareUrl(state, origin, lang);
  }, [state, lang]);

  const previews: Record<FormatId, string> = {
    css,
    tailwind,
    tokens,
    svg,
    share: shareUrl,
    png: '',
  };

  async function copy(kind: keyof typeof e.toast, text: string) {
    const ok = await copyText(text);
    toast.show(ok ? e.toast[kind] : t.ui.copyFailed);
  }

  function downloadTokens() {
    downloadBlob(new Blob([tokens], { type: 'application/json' }), 'surface-light-tokens.json');
    toast.show(e.toast.download);
  }

  function exportPng() {
    try {
      const canvas = renderSpecimenCard(state, lang, t);
      canvas.toBlob((blob) => {
        if (blob) {
          downloadBlob(blob, 'surface-light-lab-specimen.png');
          toast.show(e.toast.png);
        }
      }, 'image/png');
    } catch {
      toast.show(t.ui.copyFailed);
    }
  }

  function actionsFor(id: FormatId): ReactNode {
    switch (id) {
      case 'css':
        return (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => copy('css', css)}>
            <IconCopy width={13} height={13} />
            {e.items.css.copy}
          </button>
        );
      case 'tailwind':
        return (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => copy('tailwind', tailwind)}>
            <IconCopy width={13} height={13} />
            {e.items.tailwind.copy}
          </button>
        );
      case 'tokens':
        return (
          <>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => copy('tokens', tokens)}>
              <IconCopy width={13} height={13} />
              {e.items.tokens.copy}
            </button>
            <button type="button" className="btn btn-sm" onClick={downloadTokens}>
              <IconDownload width={13} height={13} />
              {e.items.tokens.download}
            </button>
          </>
        );
      case 'svg':
        return (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => copy('svg', svg)}>
            <IconCopy width={13} height={13} />
            {e.items.svg.copy}
          </button>
        );
      case 'share':
        return (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => copy('share', shareUrl)}>
            <IconCopy width={13} height={13} />
            {e.items.share.copy}
          </button>
        );
      case 'png':
        return (
          <button type="button" className="btn btn-primary btn-sm" onClick={exportPng}>
            <IconDownload width={13} height={13} />
            {e.items.png.download}
          </button>
        );
    }
  }

  const item = e.items[active];

  return (
    <section id="export" aria-labelledby="export-title" className="scroll-mt-24 pt-20 lg:pt-28">
      <div className="essay-col">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">{e.eyebrow}</p>
        <h2 id="export-title" className="essay-h2 mt-3 text-[1.9rem] sm:text-[2.35rem]">
          {e.title}
        </h2>
        <p className="mt-4 text-[1.1rem] leading-relaxed text-ink-soft">{e.lede}</p>
      </div>

      <div className="specimen-col mt-8">
        <div className="lab-frame">
          <div className="lab-body">
            <div className="mb-3 flex flex-wrap gap-1.5">
              <span className="anno anno-box" data-anno>
                {e.preset} · {t.presets[state.l3.preset]}
              </span>
              <span className="anno anno-box" data-anno>
                {e.level} · L{state.l3.level}
              </span>
              <span className="anno anno-box" data-anno>
                {e.tint} · {state.l5.tinted ? `oklch(0.18 ${state.l5.chroma.toFixed(3)} ${Math.round(state.l5.hue)})` : e.tintBlack}
              </span>
              <span className="anno anno-box" data-anno>
                {e.glass} · {Math.round(state.l7.blur)}px
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-[168px_minmax(0,1fr)]">
              {/* Format index */}
              <div role="tablist" aria-label={e.fileLabel} aria-orientation="vertical" className="flex flex-row flex-wrap gap-1 sm:flex-col">
                {FORMATS.map((id, i) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`export-tab-${id}`}
                    aria-selected={active === id}
                    aria-controls={`export-pane-${id}`}
                    data-format-tab={id}
                    onClick={() => setActive(id)}
                    className="flex items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[12.5px] transition-colors"
                    style={{
                      background: active === id ? 'var(--sl-specimen)' : 'transparent',
                      color: active === id ? 'var(--sl-ink)' : 'var(--sl-muted)',
                      border: `1px solid ${active === id ? 'var(--sl-hairline-strong)' : 'transparent'}`,
                      fontWeight: active === id ? 600 : 450,
                    }}
                  >
                    <span className="font-mono text-[10px] tabular text-muted">0{i + 1}</span>
                    <span>{e.formatNames[id]}</span>
                  </button>
                ))}
              </div>

              {/* Code pane */}
              <div
                role="tabpanel"
                id={`export-pane-${active}`}
                aria-labelledby={`export-tab-${active}`}
                className="min-w-0 rounded-[10px] border border-hairline"
                style={{ background: 'var(--sl-specimen)' }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-hairline px-4 py-3">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold">{item.title}</h3>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{item.body}</p>
                  </div>
                </div>
                {active === 'png' ? (
                  <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 px-4 py-8 text-center">
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">1600 × 900 · PNG</span>
                    <p className="max-w-[360px] text-[12.5px] leading-relaxed text-muted">{e.items.png.body}</p>
                  </div>
                ) : (
                  <pre className="overflow-auto whitespace-pre-wrap break-words px-4 py-3 font-mono text-[11.5px] leading-relaxed text-ink-soft" style={{ maxHeight: 420, overflowWrap: 'anywhere' }} tabIndex={0} aria-label={item.title}>
                    <code>{previews[active]}</code>
                  </pre>
                )}
                <div className="flex flex-wrap gap-2 border-t border-hairline px-4 py-3">{actionsFor(active)}</div>
              </div>
            </div>
          </div>
          <div className="plate-foot">
            <p className="plate-caption">
              <b>{e.appendix}</b>
              {e.liveState} · {t.presets[state.l3.preset]} · L{state.l3.level} · {e.glass} {Math.round(state.l7.blur)}px
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
