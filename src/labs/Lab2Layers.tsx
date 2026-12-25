import { useMemo } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import {
  ELEVATION_PRESETS,
  layerToCss,
  layersToBoxShadow,
  multiLayerShadow,
  type ShadowLayer,
} from '../core/shadow';
import { LabFrame, LabSection, PresetPicker, Slider } from '../components/ui';

function naiveShadow(elevation: number): string {
  const e = elevation / 5;
  if (e <= 0) return 'none';
  return `0px ${(3 + e * 16).toFixed(1)}px ${(6 + e * 30).toFixed(1)}px 0px rgba(0, 0, 0, ${(0.12 + e * 0.14).toFixed(2)})`;
}

function Specimen({ boxShadow, label }: { boxShadow: string; label: string }) {
  return (
    <div className="relative flex h-[210px] flex-col items-center justify-center overflow-hidden rounded-xl border border-hairline bg-subtle hairline-grid">
      <div
        className="flex h-[92px] w-[164px] items-center justify-center rounded-2xl border border-hairline bg-paper"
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
  const tint = useAppState((st) => st.l5);
  const preset = ELEVATION_PRESETS[presetId];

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
      <LabFrame title={c.title} onReset={() => setLab('l2', { elevation: 3, isolated: -1 })}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Specimen boxShadow={naiveCss} label={c.naive} />
          <Specimen boxShadow={multiCss || 'none'} label={c.physical} />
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
                className="relative flex h-[92px] flex-col items-center justify-center overflow-hidden rounded-lg border bg-subtle"
                style={{
                  borderColor: isolated === i ? 'var(--sl-red)' : 'var(--sl-hairline)',
                }}
              >
                <div
                  className="h-8 w-14 rounded-lg border border-hairline bg-paper"
                  style={{ boxShadow: layerToCss(layer) }}
                />
                <span className="anno absolute left-1.5 top-1 font-mono">L{i + 1}</span>
              </button>
            ))}
          </div>
        </div>
      </LabFrame>
    </LabSection>
  );
}
