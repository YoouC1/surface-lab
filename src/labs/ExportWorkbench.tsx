import { useMemo, type ReactNode } from 'react';
import { useT } from '../i18n';
import { useAppState } from '../core/store';
import {
  generateCss,
  generateSvgFilter,
  generateTailwindTheme,
  generateTokensJson,
} from '../core/export';
import { buildShareUrl } from '../core/urlState';
import { copyText, downloadBlob } from '../lib/clipboard';
import { renderSpecimenCard } from '../lib/pngCard';
import { useToast } from '../components/Toast';
import { IconCopy, IconDownload } from '../components/icons';

interface ExportCardProps {
  title: string;
  body: string;
  preview?: string;
  previewHeight?: number;
  actions: ReactNode;
}

function ExportCard({ title, body, preview, previewHeight = 150, actions }: ExportCardProps) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-hairline bg-paper p-4">
      <h3 className="text-[15px] font-semibold">{title}</h3>
      <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{body}</p>
      {preview ? (
        <pre
          className="mt-3 overflow-auto rounded-lg border border-hairline bg-subtle p-2.5 font-mono text-[10.5px] leading-relaxed text-ink-soft"
          style={{ maxHeight: previewHeight }}
          tabIndex={0}
          aria-label={title}
        >
          <code>{preview}</code>
        </pre>
      ) : null}
      <div className="mt-auto flex flex-wrap gap-2 pt-3">{actions}</div>
    </div>
  );
}

export function ExportWorkbench() {
  const { t, lang } = useT();
  const state = useAppState((st) => st);
  const toast = useToast();
  const e = t.exportRoom;

  const css = useMemo(() => generateCss(state), [state]);
  const tailwind = useMemo(() => generateTailwindTheme(state), [state]);
  const tokens = useMemo(() => generateTokensJson(state), [state]);
  const svg = useMemo(() => generateSvgFilter(state), [state]);
  const shareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://surface-light-lab.vercel.app';
    return buildShareUrl(state, origin, lang);
  }, [state, lang]);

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
          <div className="lab-head">
            <span className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
              <span className="red-pill" aria-hidden="true" />
              {e.liveState}
            </span>
            <span className="font-mono text-[10.5px] tabular text-muted">
              {t.presets[state.l3.preset]} · L{state.l3.level} · {e.glass} {Math.round(state.l7.blur)}px
            </span>
          </div>
          <div className="lab-body">
            <div className="mb-4 flex flex-wrap gap-1.5">
              <span className="anno-chip">
                {e.preset} · {t.presets[state.l3.preset]}
              </span>
              <span className="anno-chip">
                {e.level} · L{state.l3.level}
              </span>
              <span className="anno-chip">
                {e.tint} · {state.l5.tinted ? `oklch(0.18 ${state.l5.chroma.toFixed(3)} ${Math.round(state.l5.hue)})` : e.tintBlack}
              </span>
              <span className="anno-chip">
                {e.glass} · {Math.round(state.l7.blur)}px
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <ExportCard
                title={e.items.css.title}
                body={e.items.css.body}
                preview={css}
                actions={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => copy('css', css)}>
                    <IconCopy width={13} height={13} />
                    {e.items.css.copy}
                  </button>
                }
              />
              <ExportCard
                title={e.items.tailwind.title}
                body={e.items.tailwind.body}
                preview={tailwind}
                actions={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => copy('tailwind', tailwind)}>
                    <IconCopy width={13} height={13} />
                    {e.items.tailwind.copy}
                  </button>
                }
              />
              <ExportCard
                title={e.items.tokens.title}
                body={e.items.tokens.body}
                preview={tokens}
                actions={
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
                }
              />
              <ExportCard
                title={e.items.svg.title}
                body={e.items.svg.body}
                preview={svg}
                actions={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => copy('svg', svg)}>
                    <IconCopy width={13} height={13} />
                    {e.items.svg.copy}
                  </button>
                }
              />
              <ExportCard
                title={e.items.share.title}
                body={e.items.share.body}
                preview={shareUrl}
                previewHeight={90}
                actions={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => copy('share', shareUrl)}>
                    <IconCopy width={13} height={13} />
                    {e.items.share.copy}
                  </button>
                }
              />
              <ExportCard
                title={e.items.png.title}
                body={e.items.png.body}
                actions={
                  <button type="button" className="btn btn-primary btn-sm" onClick={exportPng}>
                    <IconDownload width={13} height={13} />
                    {e.items.png.download}
                  </button>
                }
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
