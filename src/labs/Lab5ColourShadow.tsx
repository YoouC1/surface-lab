import { useMemo, useState } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import { formatOklchLoose, hexToOklch, oklchToHex } from '../core/color';
import { layersToBoxShadow, multiLayerShadow } from '../core/shadow';
import { SHADOW_BACKDROPS, type ShadowBackdrop } from '../core/state';
import { ContrastRow, LabFrame, LabSection, Segmented, Slider, Switch } from '../components/ui';

interface BackdropDef {
  bg: string;
  card: string;
  text: string;
  muted: string;
  border: string;
  hex: string;
}

const BACKDROPS: Record<ShadowBackdrop, BackdropDef> = {
  white: { bg: 'oklch(1 0 0)', card: 'oklch(1 0 0)', text: 'oklch(0.2 0.005 90)', muted: 'oklch(0.5 0.005 90)', border: 'oklch(0.9 0.003 90)', hex: '#ffffff' },
  paper: { bg: 'oklch(0.895 0.016 86)', card: 'oklch(0.985 0.008 86)', text: 'oklch(0.22 0.01 86)', muted: 'oklch(0.5 0.01 86)', border: 'oklch(0.88 0.012 86)', hex: oklchToHex({ l: 0.955, c: 0.016, h: 86 }) },
  brand: { bg: 'oklch(0.55 0.16 265)', card: 'oklch(0.99 0.005 265)', text: 'oklch(0.2 0.01 265)', muted: 'oklch(0.5 0.01 265)', border: 'oklch(0.9 0.01 265)', hex: oklchToHex({ l: 0.55, c: 0.16, h: 265 }) },
  dark: { bg: 'oklch(0.17 0.012 270)', card: 'oklch(0.31 0.012 270)', text: 'oklch(0.95 0.004 270)', muted: 'oklch(0.74 0.006 270)', border: 'oklch(1 0 0 / 0.14)', hex: oklchToHex({ l: 0.17, c: 0.012, h: 270 }) },
};

export function Lab5ColourShadow() {
  const { t } = useT();
  const c = t.labs.l5;
  const s = useAppState((st) => st.l5);

  const backdrop = BACKDROPS[s.backdrop];
  const [before, setBefore] = useState(false);
  const derivedHue = useMemo(() => {
    const oc = hexToOklch(backdrop.hex);
    return oc.c < 0.012 ? 250 : oc.h;
  }, [backdrop.hex]);
  const hue = s.derive ? derivedHue : s.hue;
  const chroma = s.tinted ? s.chroma : 0;

  const tintedLayers = useMemo(
    () =>
      multiLayerShadow({
        elevation: 0.72,
        layers: 4,
        hue,
        chroma,
        colorL: 0.22,
        blurScale: 1.0,
        offsetScale: 0.95,
        opacityBase: 0.4,
        opacityFalloff: 0.62,
        spread: 0.3,
      }),
    [hue, chroma],
  );
  const blackLayers = useMemo(
    () =>
      multiLayerShadow({
        elevation: 0.72,
        layers: 4,
        chroma: 0,
        colorL: 0.1,
        blurScale: 1.0,
        offsetScale: 0.95,
        opacityBase: 0.38,
        opacityFalloff: 0.62,
        spread: 0.3,
      }),
    [],
  );
  const tintedCssAfter = layersToBoxShadow(tintedLayers);
  const blackCss = layersToBoxShadow(blackLayers);
  const tintedCss = before ? blackCss : tintedCssAfter;
  const oklchLabel = s.tinted ? formatOklchLoose({ l: 0.22, c: chroma, h: hue }) : 'oklch(0.10 0 0)';
  const swatch = s.tinted ? oklchToHex({ l: 0.22, c: chroma, h: hue }) : '#1a1a1a';

  function renderCard(kind: 'black' | 'tint') {
    const shadowCss = kind === 'black' ? blackCss : tintedCss;
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-4">
        <div
          data-specimen="card"
          className="flex h-[112px] w-[168px] flex-col justify-between rounded-2xl p-3"
          style={{
            background: backdrop.card,
            border: `1px solid ${backdrop.border}`,
            boxShadow: shadowCss,
            color: backdrop.text,
          }}
        >
          <span className="text-[11px] font-semibold">{kind === 'black' ? c.pure : c.okTint}</span>
          <div className="space-y-1.5">
            <div className="h-1.5 w-20 rounded-full" style={{ background: backdrop.muted, opacity: 0.35 }} />
            <div className="h-1.5 w-12 rounded-full" style={{ background: backdrop.muted, opacity: 0.25 }} />
          </div>
        </div>
        <span className="anno anno-box">{kind === 'tint' ? (before ? 'oklch(0.10 0 0)' : oklchLabel) : 'oklch(0.10 0 0)'}</span>
      </div>
    );
  }

  return (
    <LabSection
      id="lab-5"
      kicker={c.kicker}
      title={c.title}
      lede={c.lede}
      paragraphs={c.paragraphs}
      takeaway={c.takeaway}
    >
      <LabFrame
        fig={c.fig}
        caption={c.caption}
        onReset={() => setLab('l5', { hue: 250, chroma: 0.06, derive: true, backdrop: 'paper', tinted: true })}
      >
        <ContrastRow before={before} onToggle={() => setBefore((v) => !v)} label={c.toggleLabel} note={before ? c.beforeNote : c.afterNote} />
        <div className="grid gap-3 sm:grid-cols-2" data-contrast={before ? 'before' : 'after'}>
          <div className="relative overflow-hidden rounded-xl border border-hairline" style={{ background: backdrop.bg }}>
            <span className="anno anno-box absolute left-3 top-3" data-anno>{c.pure}</span>
            {renderCard('black')}
          </div>
          <div className="relative overflow-hidden rounded-xl border border-hairline" style={{ background: backdrop.bg }}>
            <span className="anno anno-box absolute left-3 top-3" data-anno>{s.tinted ? c.okTint : `${c.okTint} · off`}</span>
            {renderCard('tint')}
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="control-panel">
            <Segmented<ShadowBackdrop>
              label={c.backdrop}
              value={s.backdrop}
              options={SHADOW_BACKDROPS.map((id) => ({ value: id, label: c.backdrops[id] }))}
              onChange={(v) => setLab('l5', { backdrop: v })}
            />
            <Slider label={c.hue} value={hue} min={0} max={360} step={1} onChange={(v) => setLab('l5', { hue: v, derive: false })} format={(v) => `${Math.round(v)}°`} />
            <Slider label={c.chroma} value={s.chroma} min={0} max={0.15} step={0.005} onChange={(v) => setLab('l5', { chroma: v })} format={(v) => v.toFixed(3)} />
            <div className="flex flex-col gap-1">
              <Switch label={c.tinted} checked={s.tinted} onChange={(v) => setLab('l5', { tinted: v })} />
              <Switch label={c.derive} checked={s.derive} onChange={(v) => setLab('l5', { derive: v })} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-hairline bg-subtle px-3 py-2.5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{c.colorLabel}</div>
                <div className="mt-0.5 font-mono text-[11.5px] tabular text-ink">{oklchLabel}</div>
              </div>
              <span
                className="h-9 w-9 flex-none rounded-lg border border-hairline"
                style={{ background: swatch }}
                aria-hidden="true"
              />
            </div>
            <div
              className="relative h-2.5 w-full overflow-hidden rounded-full"
              style={{ background: backdrop.bg, border: '1px solid var(--sl-hairline)' }}
              aria-hidden="true"
            >
              <span className="absolute inset-y-0 left-0 w-1/2" style={{ background: 'rgba(0,0,0,0.4)' }} />
              <span
                className="absolute inset-y-0 right-0 w-1/2"
                style={{ background: s.tinted ? swatch : 'rgba(0,0,0,0.4)', opacity: 0.9 }}
              />
            </div>
            <div className="codeblock">
              <div className="codeblock-head">
                <span>box-shadow</span>
              </div>
              <pre style={{ maxHeight: 112 }} tabIndex={0}>
                <code>{`box-shadow:\n    ${tintedCss};`}</code>
              </pre>
            </div>
          </div>
        </div>
      </LabFrame>
    </LabSection>
  );
}
