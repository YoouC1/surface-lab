import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import {
  ELEVATION_PRESETS,
  layerToCss,
  layersToBoxShadow,
  multiLayerShadow,
  type ShadowLayer,
} from '../core/shadow';
import { ContrastRow, LabFrame, LabSection, PresetPicker, Slider } from '../components/ui';

function naiveShadow(elevation: number): string {
  const e = elevation / 5;
  if (e <= 0) return 'none';
  return `0px ${(3 + e * 16).toFixed(1)}px ${(6 + e * 30).toFixed(1)}px 0px rgba(0, 0, 0, ${(0.12 + e * 0.14).toFixed(2)})`;
}


function PaintProbe() {
  const { t } = useT();
  const c = t.labs.l2;
  const [res, setRes] = useState<{ shadow: number; opacity: number; n: number } | null>(null);
  const aRef = useRef<HTMLDivElement | null>(null);
  const bRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const raf = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
    const run = async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      if (cancelled) return;
      const frames = 26;
      for (let i = 0; i < 4; i++) await raf();
      let prev = await raf();
      let sumA = 0;
      let nA = 0;
      for (let i = 0; i < frames; i++) {
        const now = await raf();
        if (i > 0) {
          sumA += now - prev;
          nA++;
        }
        prev = now;
        if (aRef.current) {
          aRef.current.style.boxShadow =
            i % 2 === 0
              ? '0 6px 12px rgba(0,0,0,.2), 0 18px 34px -8px rgba(0,0,0,.18)'
              : '0 10px 22px rgba(0,0,0,.26), 0 30px 50px -10px rgba(0,0,0,.22)';
        }
      }
      prev = await raf();
      let sumB = 0;
      let nB = 0;
      for (let i = 0; i < frames; i++) {
        const now = await raf();
        if (i > 0) {
          sumB += now - prev;
          nB++;
        }
        prev = now;
        if (bRef.current) bRef.current.style.opacity = i % 2 === 0 ? '1' : '0.35';
      }
      if (!cancelled) {
        setRes({ shadow: sumA / Math.max(1, nA), opacity: sumB / Math.max(1, nB), n: frames - 1 });
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="depth-note" data-paint-probe>
      <p>
        <b>{c.probeTitle}</b> — {c.paintNote}
      </p>
      <div className="relative mt-2 flex items-center gap-3" aria-hidden="true">
        <div className="relative flex h-7 w-7 items-center justify-center">
          <div ref={aRef} className="h-4 w-4 rounded-[4px]" style={{ background: 'var(--sl-specimen)' }} />
        </div>
        <div className="relative flex h-7 w-7 items-center justify-center">
          <div
            className="absolute inset-[6px] rounded-[4px]"
            style={{ background: 'var(--sl-specimen)', boxShadow: '0 3px 6px rgba(0,0,0,.18), 0 10px 18px -6px rgba(0,0,0,.22)' }}
          />
          <div ref={bRef} className="relative h-4 w-4 rounded-[4px]" style={{ background: 'var(--sl-specimen)' }} />
        </div>
        <div className="probe-readout flex-1">
          <span>
            <em className="not-italic text-muted">{c.probeShadow}</em>
            <b className="font-medium text-ink">{res ? `${res.shadow.toFixed(1)} ms/frame` : '—'}</b>
          </span>
          <span>
            <em className="not-italic text-muted">{c.probeOpacity}</em>
            <b className="font-medium text-ink">{res ? `${res.opacity.toFixed(1)} ms/frame` : '—'}</b>
          </span>
        </div>
      </div>
      <p className="mt-1.5 font-mono text-[10px] text-muted">{res ? c.probeNote.replace('{n}', String(res.n)) : c.probeRunning}</p>
    </div>
  );
}

const RECIPE_SNIPPET = `.card::after {
  content: ""; position: absolute; inset: 0; z-index: -1;
  box-shadow: 0 1px 2px rgb(0 0 0 / .26), 0 3px 6px rgb(0 0 0 / .16),
              0 12px 24px -8px rgb(0 0 0 / .16), 0 24px 48px -12px rgb(0 0 0 / .12);
  opacity: 0; transition: opacity .25s ease;
}
.card:hover::after { opacity: 1; } /* cross-fade — never animate box-shadow */`;

function Specimen({ boxShadow, label, dark }: { boxShadow: string; label: string; dark: boolean }) {
  return (
    <div className="lab-stage relative flex h-[210px] flex-col items-center justify-center overflow-hidden hairline-grid">
      {dark ? (
        <div
          className="absolute left-1/2 top-1/2 h-[132px] w-[216px] -translate-x-1/2 -translate-y-1/2 rounded-2xl"
          style={{ background: 'oklch(0.62 0.004 270)' }}
          aria-hidden="true"
        />
      ) : null}
      <div
        data-specimen="card" className="specimen-surface relative flex h-[92px] w-[164px] items-center justify-center rounded-2xl"
        style={{ boxShadow }}
      >
        <div className="space-y-1.5">
          <div className="h-1.5 w-16 rounded-full bg-subtle-2" />
          <div className="h-1.5 w-10 rounded-full bg-subtle" />
        </div>
      </div>
      <span className="absolute left-3 top-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{label}</span>
    </div>
  );
}

export function Lab2Layers() {
  const { t } = useT();
  const c = t.labs.l2;
  const s = useAppState((st) => st.l2);
  const presetId = useAppState((st) => st.l3.preset);
  const theme = useAppState((st) => st.theme);
  const tint = useAppState((st) => st.l5);
  const preset = ELEVATION_PRESETS[presetId];
  const [before, setBefore] = useState(false);

  const layers = useMemo<ShadowLayer[]>(
    () =>
      multiLayerShadow({
        elevation: s.elevation / 5,
        layers: 4,
        hue: tint.tinted ? tint.hue : preset.tintHue,
        chroma: tint.tinted ? tint.chroma : preset.tintChroma,
        colorL: tint.tinted ? 0.18 : preset.colorL,
        blurScale: preset.blurScale,
        offsetScale: preset.offsetScale,
        opacityBase: preset.opacityBase,
        opacityFalloff: preset.opacityFalloff,
        spread: preset.spread,
      }),
    [s.elevation, preset, tint.tinted, tint.hue, tint.chroma],
  );

  const isolated = s.isolated;
  const visibleLayers = isolated >= 0 ? layers.filter((_, i) => i === isolated) : layers;
  const multiCss = s.elevation <= 0 ? 'none' : layersToBoxShadow(visibleLayers);
  const naiveCss = naiveShadow(s.elevation);

  function selectLayer(i: number) {
    setLab('l2', { isolated: isolated === i ? -1 : i });
  }

  return (
    <LabSection
      id="lab-2"
      kicker={c.kicker}
      title={c.title}
      lede={c.lede}
      paragraphs={c.paragraphs}
      takeaway={c.takeaway}
    >
      <LabFrame fig={c.fig} caption={c.caption} onReset={() => setLab('l2', { elevation: 3, isolated: -1 })}>
        <ContrastRow before={before} onToggle={() => setBefore((v) => !v)} label={c.toggleLabel} note={before ? c.beforeNote : c.afterNote} />
        <div className="grid gap-3 sm:grid-cols-2" data-contrast={before ? 'before' : 'after'}>
          <Specimen boxShadow={naiveCss} label={c.naive} dark={theme === 'dark'} />
          <Specimen boxShadow={before ? naiveCss : multiCss || 'none'} label={c.physical} dark={theme === 'dark'} />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="control-panel">
            <Slider label={c.elevation} value={s.elevation} min={0} max={5} step={0.1} onChange={(v) => setLab('l2', { elevation: Math.round(v * 10) / 10 })} format={(v) => `L${v.toFixed(1)}`} />
            <PresetPicker />
            <div>
              <p className="mb-1.5 text-[12px] font-medium text-muted">{c.inspector}</p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  className="anno-chip"
                  aria-pressed={isolated < 0}
                  onClick={() => setLab('l2', { isolated: -1 })}
                  style={{ opacity: isolated < 0 ? 1 : 0.55 }}
                >
                  {c.allLayers}
                </button>
                {layers.map((layer, i) => (
                  <button
                    key={i}
                    type="button"
                    className="anno-chip"
                    aria-pressed={isolated === i}
                    aria-label={`${c.isolate} ${i + 1}`}
                    onClick={() => selectLayer(i)}
                    style={{ opacity: isolated < 0 || isolated === i ? 1 : 0.45 }}
                  >
                    L{i + 1} · {Math.round(layer.opacity * 100)}%
                  </button>
                ))}
              </div>
            </div>
            <div className="codeblock">
              <div className="codeblock-head">
                <span>box-shadow</span>
              </div>
              <pre style={{ maxHeight: 128 }} tabIndex={0}>
                <code>{multiCss === 'none' ? 'box-shadow: none;' : `box-shadow:\n    ${multiCss};`}</code>
              </pre>
            </div>
          </div>

          {/* Layer inspector table */}
          <div className="overflow-hidden rounded-xl border border-hairline">
            <div className="grid grid-cols-[42px_repeat(4,minmax(0,1fr))] gap-2 border-b border-hairline bg-subtle px-3 py-2 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
              <span>#</span>
              <span>{c.offset}</span>
              <span>{c.blur}</span>
              <span>{c.spread}</span>
              <span>{c.opacity}</span>
            </div>
            {layers.map((layer, i) => (
              <button
                key={i}
                type="button"
                onClick={() => selectLayer(i)}
                aria-pressed={isolated === i}
                className="grid w-full grid-cols-[42px_repeat(4,minmax(0,1fr))] gap-2 px-3 py-2 text-left font-mono text-[11px] tabular text-ink-soft transition-colors hover:bg-subtle"
                style={{
                  background: isolated === i ? 'var(--sl-red-wash)' : undefined,
                  borderBottom: i < layers.length - 1 ? '1px solid var(--sl-hairline)' : undefined,
                }}
              >
                <span className="anno">L{i + 1}</span>
                <span>{layer.y.toFixed(1)}px</span>
                <span>{layer.blur.toFixed(1)}px</span>
                <span>{layer.spread.toFixed(1)}px</span>
                <span>{layer.opacity.toFixed(2)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Exploded view */}
        <div className="mt-5">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{c.exploded}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {layers.map((layer, i) => (
              <button
                key={i}
                type="button"
                onClick={() => selectLayer(i)}
                aria-label={`${c.isolate} ${i + 1}`}
                aria-pressed={isolated === i}
                className="lab-stage relative flex h-[104px] flex-col items-center justify-center overflow-hidden"
                style={{
                  borderColor: isolated === i ? 'var(--sl-red)' : 'var(--sl-hairline)',
                }}
              >
                <div
                  className="specimen-surface h-9 w-16 rounded-lg"
                  style={{ boxShadow: layerToCss(layer), transform: 'translateY(-8px)' }}
                />
                <span className="anno absolute left-1.5 top-1 font-mono">L{i + 1}</span>
              </button>
            ))}
          </div>
        </div>

        <PaintProbe />

        <div className="codeblock mt-3">
          <div className="codeblock-head">
            <span>{c.recipeTitle}</span>
          </div>
          <pre style={{ maxHeight: 190 }} tabIndex={0}>
            <code>{RECIPE_SNIPPET}</code>
          </pre>
        </div>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{c.recipeCaption}</p>
      </LabFrame>
    </LabSection>
  );
}
