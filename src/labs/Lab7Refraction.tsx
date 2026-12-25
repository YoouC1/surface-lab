import { useMemo, useState, type CSSProperties } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import { LIQUID_FILTER_ID } from '../core/export';
import { LabFrame, LabSection, Slider } from '../components/ui';

const GRAIN_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' seed='4'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

function detectSvgBackdrop(): boolean {
  try {
    if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return false;
    return CSS.supports('backdrop-filter', `url(#${LIQUID_FILTER_ID})`);
  } catch {
    return false;
  }
}

function GlassPanel({
  variant,
  supported,
}: {
  variant: 'frosted' | 'liquid';
  supported: boolean;
}) {
  const { t } = useT();
  const c = t.labs.l7;
  const s = useAppState((st) => st.l7);
  const saturate = useAppState((st) => st.l6.saturate);

  const isLiquid = variant === 'liquid';
  const useRefraction = isLiquid && supported;

  const blurPx = useRefraction ? Math.round(s.blur / 3) : Math.round(s.blur);
  const filter = useRefraction
    ? `url(#${LIQUID_FILTER_ID}) blur(${blurPx}px) saturate(${saturate.toFixed(2)})`
    : `blur(${blurPx}px) saturate(${saturate.toFixed(2)})`;

  const spec = s.specular;
  const edge = s.edge;

  const style: CSSProperties = {
    borderRadius: 22,
    background: isLiquid
      ? 'linear-gradient(135deg, rgb(255 255 255 / 0.24), rgb(255 255 255 / 0.06))'
      : 'linear-gradient(135deg, rgb(255 255 255 / 0.18), rgb(255 255 255 / 0.04))',
    backdropFilter: filter,
    WebkitBackdropFilter: filter,
    border: `${1 + edge * 1.5}px solid rgb(255 255 255 / ${(0.16 + spec * 0.5).toFixed(2)})`,
    boxShadow: [
      `inset 0 1px 0 rgb(255 255 255 / ${(spec * 0.75).toFixed(2)})`,
      `inset 0 0 0 ${Math.round(edge * 2)}px rgb(255 255 255 / ${(edge * 0.12).toFixed(2)})`,
      `inset 0 -14px 22px -14px rgb(255 255 255 / ${(edge * 0.3).toFixed(2)})`,
      '0 18px 44px -16px rgb(0 0 0 / 0.45)',
    ].join(', '),
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="anno anno-chip self-start">{isLiquid ? (useRefraction ? c.liquid : `${c.liquid} · fallback`) : c.frosted}</span>
      <div className="relative h-[230px] overflow-hidden rounded-[22px]" style={{ background: 'linear-gradient(135deg, #27356e, #6b3fa0 45%, #e0628c 78%, #ffb36b)' }}>
        {/* vivid shapes behind the glass so refraction and blur have something to bend */}
        <div className="absolute inset-0" style={{ background: 'repeating-linear-gradient(115deg, transparent 0 22px, rgb(255 255 255 / 0.16) 22px 34px)' }} aria-hidden="true" />
        <div className="absolute left-5 top-5 h-16 w-16 rounded-full" style={{ background: '#ffd166' }} aria-hidden="true" />
        <div className="absolute bottom-4 right-6 h-20 w-20 rounded-[18px]" style={{ background: '#22d3ee', transform: 'rotate(18deg)' }} aria-hidden="true" />
        <div className="absolute left-1/2 top-4 h-6 w-28 -translate-x-1/2 rounded-full" style={{ background: '#fb7185' }} aria-hidden="true" />
        <div className="absolute bottom-5 left-6 font-mono text-[11px] tracking-wider text-white/85" aria-hidden="true">
          SURFACE · LIGHT · 0123456789
        </div>

        <div className="absolute left-1/2 top-1/2 h-[136px] w-[68%] -translate-x-1/2 -translate-y-1/2" style={style}>
          {s.grain > 0 ? (
            <div
              className="pointer-events-none absolute inset-0 rounded-[22px]"
              style={{ backgroundImage: GRAIN_URI, opacity: s.grain, mixBlendMode: 'overlay' }}
              aria-hidden="true"
            />
          ) : null}
          <div className="relative flex h-full flex-col justify-center gap-1.5 px-5 text-white">
            <span className="text-[15px] font-semibold drop-shadow-sm">{isLiquid ? c.liquid : c.frosted}</span>
            <span className="text-[11.5px] text-white/85">{isLiquid ? `scale ${s.refraction} · blur ${s.blur}px · grain ${s.grain.toFixed(2)}` : `blur ${s.blur}px · saturate ${saturate.toFixed(2)}`}</span>
          </div>
          {useRefraction ? <span className="anno anno-box absolute -bottom-2.5 left-4">{c.lens} · scale {s.refraction}</span> : null}
        </div>
      </div>
    </div>
  );
}

export function Lab7Refraction() {
  const { t } = useT();
  const c = t.labs.l7;
  const s = useAppState((st) => st.l7);
  const [supported] = useState(detectSvgBackdrop);

  const filterSnippet = useMemo(() => {
    return `backdrop-filter: ${supported ? `url(#${LIQUID_FILTER_ID}) ` : ''}blur(${Math.round(s.blur / 3)}px) saturate(1.6);\nbackground: linear-gradient(135deg, rgb(255 255 255 / 0.24), rgb(255 255 255 / 0.06));\nborder: 1px solid rgb(255 255 255 / ${(0.16 + s.specular * 0.5).toFixed(2)});\nbox-shadow: inset 0 1px 0 rgb(255 255 255 / ${(s.specular * 0.75).toFixed(2)});`;
  }, [s.blur, s.specular, supported]);

  return (
    <LabSection
      id="lab-7"
      kicker={c.kicker}
      title={c.title}
      lede={c.lede}
      paragraphs={c.paragraphs}
      takeaway={c.takeaway}
    >
      <LabFrame
        title={c.title}
        onReset={() => setLab('l7', { refraction: 18, blur: 8, grain: 0.12, edge: 0.5, specular: 0.6 })}
      >
        {/* hidden SVG filter used by the liquid glass panel */}
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
          <defs>
            <filter id={LIQUID_FILTER_ID} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves={2} seed={11} result="noise" />
              <feGaussianBlur in="noise" stdDeviation="1.2" result="smooth" />
              <feDisplacementMap in="SourceGraphic" in2="smooth" scale={s.refraction} xChannelSelector="R" yChannelSelector="G" result="refracted" />
              <feGaussianBlur in="refracted" stdDeviation={Math.max(0, s.blur / 4)} />
            </filter>
          </defs>
        </svg>

        <div className="grid gap-4 sm:grid-cols-2">
          <GlassPanel variant="frosted" supported={supported} />
          <GlassPanel variant="liquid" supported={supported} />
        </div>

        <p className="anno anno-box mt-4 whitespace-normal" role="status">
          {supported ? c.nativeActive : c.fallbackActive}
        </p>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="control-panel">
            <Slider label={c.refraction} value={s.refraction} min={0} max={60} step={1} onChange={(v) => setLab('l7', { refraction: Math.round(v) })} format={(v) => String(Math.round(v))} />
            <Slider label={c.blur} value={s.blur} min={0} max={24} step={1} onChange={(v) => setLab('l7', { blur: Math.round(v) })} format={(v) => `${v}px`} />
            <Slider label={c.grain} value={s.grain} min={0} max={0.4} step={0.01} onChange={(v) => setLab('l7', { grain: v })} format={(v) => v.toFixed(2)} />
            <Slider label={c.edge} value={s.edge} min={0} max={1} step={0.01} onChange={(v) => setLab('l7', { edge: v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label={c.specular} value={s.specular} min={0} max={1} step={0.01} onChange={(v) => setLab('l7', { specular: v })} format={(v) => `${Math.round(v * 100)}%`} />
          </div>
          <div className="codeblock self-start">
            <div className="codeblock-head">
              <span>{t.ui.liveOutput}</span>
            </div>
            <pre style={{ maxHeight: 230 }} tabIndex={0}>
              <code>{filterSnippet}</code>
            </pre>
          </div>
        </div>
      </LabFrame>
    </LabSection>
  );
}
