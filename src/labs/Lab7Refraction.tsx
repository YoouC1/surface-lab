import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import { ContrastRow, LabFrame, LabSection, Slider, Switch } from '../components/ui';
import { buildLensMapDataUrl } from '../core/lens';
import { REDUCED_TRANSPARENCY_QUERY, useMediaQuery } from '../lib/useMediaQuery';
import { AnnoLabel } from '../components/annotations';

const GRAIN_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' seed='4'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const FILTER_ID = 'sl-lens-refraction';
const MAP_IMAGE_ID = 'sl-lens-map';

/**
 * Chromium is the only engine that renders SVG filters inside backdrop-filter today.
 * CSS.supports() only proves the syntax parses, so gate on the engine instead.
 * (Refs: defx.de/notes/liquid-glass, kube.io/blog/liquid-glass-css-svg)
 */
function detectSvgBackdrop(): boolean {
  try {
    if (typeof navigator === 'undefined' || typeof CSS === 'undefined' || !CSS.supports) return false;
    if (!CSS.supports('backdrop-filter', `url(#${FILTER_ID})`)) return false;
    const ua = navigator.userAgent || '';
    const brands = (navigator as Navigator & { userAgentData?: { brands?: Array<{ brand: string }> } }).userAgentData?.brands ?? [];
    const isChromium = brands.some((b) => /chromium/i.test(b.brand)) || /Chrome\/|Chromium\//.test(ua);
    const isFirefoxOrSafari = /Firefox\/|Safari\//.test(ua) && !/Chrome\/|Chromium\//.test(ua);
    return isChromium && !isFirefoxOrSafari;
  } catch {
    return false;
  }
}

const SCENE_LINES = [
  { top: '14%', left: '6%', width: '44%', h: 6 },
  { top: '22%', left: '6%', width: '30%', h: 6 },
  { top: '34%', left: '54%', width: '40%', h: 6 },
  { top: '42%', left: '54%', width: '26%', h: 6 },
  { top: '78%', left: '6%', width: '38%', h: 6 },
  { top: '86%', left: '6%', width: '24%', h: 6 },
  { top: '74%', left: '58%', width: '34%', h: 6 },
];

function BackdropScene({ id }: { id: string }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background:
          'linear-gradient(118deg, #1f2f86 0%, #6d3fd0 26%, #e0559a 52%, #ff8a4c 74%, #ffd070 100%)',
      }}
      aria-hidden="true"
    >
      {/* fine high-frequency grid so refraction is visible as bending */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.34) 0 1px, transparent 1px 14px), repeating-linear-gradient(90deg, rgba(255,255,255,0.34) 0 1px, transparent 1px 14px)',
        }}
      />
      {/* code-like text lines: bent and split by the lens */}
      {SCENE_LINES.map((l, i) => (
        <div
          key={i}
          className="absolute rounded-[2px]"
          style={{ top: l.top, left: l.left, width: l.width, height: l.h, background: 'rgba(255,255,255,0.78)' }}
        />
      ))}
      <div className="absolute left-[7%] top-[52%] h-14 w-14 rounded-full" style={{ background: '#ffe066' }} />
      <div className="absolute bottom-[10%] right-[9%] h-16 w-16 rotate-[18deg] rounded-[14px]" style={{ background: '#22d3ee' }} />
      <div className="absolute bottom-[58%] right-[14%] h-5 w-24 rounded-full" style={{ background: '#fb7185' }} />
      <svg className="absolute inset-0 h-full w-full opacity-70" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <g stroke="#ffffff" strokeWidth="0.4" fill="none" vectorEffect="non-scaling-stroke">
          <circle cx="50" cy="50" r="14" />
          <circle cx="50" cy="50" r="24" strokeDasharray="1.5 2.5" />
          <path d="M 0 58 L 100 58" strokeDasharray="1 4" />
        </g>
      </svg>
      <span className="sr-only">{id}</span>
    </div>
  );
}

function GlassPanel({
  variant,
  supported,
  showMap,
  mapUrl,
  panelRef,
  before,
  reduced,
  status,
}: {
  variant: 'frosted' | 'liquid';
  supported: boolean;
  showMap: boolean;
  mapUrl: string;
  panelRef: (el: HTMLDivElement | null) => void;
  before: boolean;
  reduced: boolean;
  status?: string;
}) {
  const { t } = useT();
  const c = t.labs.l7;
  const s = useAppState((st) => st.l7);
  const saturate = useAppState((st) => st.l6.saturate);

  const isLiquid = variant === 'liquid';
  const useRefraction = isLiquid && supported && !before && !reduced;

  const blurPx = useRefraction ? Math.round(s.blur / 3) : Math.round(s.blur);
  const filter = useRefraction
    ? `url(#${FILTER_ID}) blur(${blurPx}px) saturate(${saturate.toFixed(2)})`
    : `blur(${blurPx}px) saturate(${saturate.toFixed(2)})`;

  const spec = s.specular;
  const edge = s.edge;

  const style: CSSProperties = {
    borderRadius: 20,
    background: reduced
      ? 'var(--sl-specimen)'
      : 'linear-gradient(135deg, rgb(255 255 255 / 0.16), rgb(255 255 255 / 0.04))',
    backdropFilter: reduced ? undefined : filter,
    WebkitBackdropFilter: reduced ? undefined : supported ? filter : `blur(${blurPx}px) saturate(${saturate.toFixed(2)})`,
    border: `${1 + edge * 1.5}px solid rgb(255 255 255 / ${(0.16 + spec * 0.5).toFixed(2)})`,
    boxShadow: [
      `inset 0 1px 0 rgb(255 255 255 / ${(spec * 0.75).toFixed(2)})`,
      `inset 0 0 0 ${Math.round(edge * 2)}px rgb(255 255 255 / ${(edge * 0.12).toFixed(2)})`,
      `inset 0 -14px 22px -14px rgb(255 255 255 / ${(edge * 0.3).toFixed(2)})`,
      '0 18px 44px -16px rgb(0 0 0 / 0.45)',
    ].join(', '),
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="lab-stage relative h-[240px] overflow-hidden">
        <BackdropScene id={`scene-${variant}`} />
        <div ref={variant === 'liquid' ? panelRef : undefined} data-glass-panel={variant} className="absolute left-1/2 top-1/2 h-[136px] w-[66%] -translate-x-1/2 -translate-y-1/2" style={style}>
          {s.grain > 0 ? (
            <div
              className="pointer-events-none absolute inset-0 rounded-[20px]"
              style={{ backgroundImage: GRAIN_URI, opacity: s.grain, mixBlendMode: 'overlay' }}
              aria-hidden="true"
            />
          ) : null}
          <div className="relative flex h-full flex-col justify-center gap-1.5 px-5 text-white">
            <span className="text-[15px] font-semibold drop-shadow-sm">{isLiquid ? c.liquid : c.frosted}</span>
            <span className="text-[11.5px] text-white/85">
              {isLiquid ? `scale ${s.refraction} · blur ${s.blur}px · grain ${s.grain.toFixed(2)}` : `blur ${s.blur}px · saturate ${saturate.toFixed(2)}`}
            </span>
          </div>
          {isLiquid && showMap && mapUrl ? (
            <img
              src={mapUrl}
              alt={c.mapLabel}
              className="absolute inset-0 h-full w-full rounded-[20px]"
              style={{ imageRendering: 'pixelated' }}
            />
          ) : null}
        </div>
      </div>
      {/* captions sit below the plate in normal flow */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          {isLiquid ? (useRefraction ? c.liquid : before ? `${c.liquid} · ${t.ui.contrastBefore}` : `${c.liquid} · fallback`) : c.frosted}
        </span>
        {isLiquid && useRefraction ? (
          <AnnoLabel>
            {c.lens} · scale {s.refraction}
          </AnnoLabel>
        ) : null}
      </div>
      {status ? (
        <span className="anno anno-box anno-wrap" role="status" data-anno>
          {status}
        </span>
      ) : null}
    </div>
  );
}

export function Lab7Refraction() {
  const { t } = useT();
  const c = t.labs.l7;
  const s = useAppState((st) => st.l7);
  const [supported] = useState(detectSvgBackdrop);
  const [showMap, setShowMap] = useState(false);
  const [before, setBefore] = useState(false);
  const reduced = useMediaQuery(REDUCED_TRANSPARENCY_QUERY);

  const filterSnippet = useMemo(() => {
    return `backdrop-filter: ${supported ? `url(#${FILTER_ID}) ` : ''}blur(${Math.round(s.blur / 3)}px) saturate(1.6);\nbackground: linear-gradient(135deg, rgb(255 255 255 / 0.16), rgb(255 255 255 / 0.04));\nborder: 1px solid rgb(255 255 255 / ${(0.16 + s.specular * 0.5).toFixed(2)});\nbox-shadow: inset 0 1px 0 rgb(255 255 255 / ${(s.specular * 0.75).toFixed(2)});`;
  }, [s.blur, s.specular, supported]);

  // Measure the liquid panel and rebuild its SDF displacement map when it resizes or the bevel changes.
  const [panelEl, setPanelEl] = useState<HTMLDivElement | null>(null);
  const [panelBox, setPanelBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!panelEl) return;
    const update = () => {
      const r = panelEl.getBoundingClientRect();
      const next = { w: Math.round(r.width), h: Math.round(r.height) };
      setPanelBox((prev) => (prev.w === next.w && prev.h === next.h ? prev : next));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(panelEl);
    return () => ro.disconnect();
  }, [panelEl]);
  const mapUrl = useMemo(
    () => (supported ? buildLensMapDataUrl(Math.max(120, panelBox.w || 220), Math.max(90, panelBox.h || 136), s.edge) : ''),
    [supported, panelBox.w, panelBox.h, s.edge],
  );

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
        fig={c.fig}
        caption={c.caption}
        onReset={() => setLab('l7', { refraction: 18, blur: 8, grain: 0.12, edge: 0.5, specular: 0.6 })}
      >
        {/* Hidden SVG: SDF-map driven refraction with chromatic dispersion and a specular rim */}
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
          <defs>
            <filter id={FILTER_ID} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
              {mapUrl ? <feImage id={MAP_IMAGE_ID} href={mapUrl} x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" /> : null}
              {/* chromatic dispersion: three refraction passes at slightly different strengths */}
              <feDisplacementMap in="SourceGraphic" in2="map" scale={s.refraction * 1.08} xChannelSelector="R" yChannelSelector="G" result="dispR" />
              <feDisplacementMap in="SourceGraphic" in2="map" scale={s.refraction} xChannelSelector="R" yChannelSelector="G" result="dispG" />
              <feDisplacementMap in="SourceGraphic" in2="map" scale={s.refraction * 0.92} xChannelSelector="R" yChannelSelector="G" result="dispB" />
              <feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chR" />
              <feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chG" />
              <feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chB" />
              <feBlend in="chR" in2="chG" mode="screen" result="rg" />
              <feBlend in="rg" in2="chB" mode="screen" result="disp" />
              <feGaussianBlur in="disp" stdDeviation={Math.max(0, s.blur / 4)} result="refracted" />
              {/* specular rim from the bevel height stored in the map's blue channel */}
              <feColorMatrix in="map" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="heightA" />
              <feGaussianBlur in="heightA" stdDeviation="1.2" result="heightS" />
              <feSpecularLighting in="heightS" surfaceScale={2 + s.edge * 5} specularConstant={0.35 + s.specular * 0.75} specularExponent="26" lightingColor="#ffffff" result="spec">
                <feDistantLight azimuth="225" elevation="42" />
              </feSpecularLighting>
              <feComposite in="refracted" in2="spec" operator="arithmetic" k1="0" k2="1" k3="0.55" k4="0" />
            </filter>
          </defs>
        </svg>

        <ContrastRow before={before} onToggle={() => setBefore((v) => !v)} label={c.toggleLabel} note={before ? c.beforeNote : c.afterNote} />
        <div className="grid gap-4 sm:grid-cols-2" data-contrast={before ? 'before' : 'after'}>
          <GlassPanel variant="frosted" supported={supported} showMap={false} mapUrl="" panelRef={() => {}} before={before} reduced={reduced} />
          <GlassPanel variant="liquid" supported={supported} showMap={showMap} mapUrl={mapUrl} panelRef={setPanelEl} before={before} reduced={reduced} status={supported && !before ? c.nativeActive : !before ? c.fallbackActive : undefined} />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <Switch label={c.showMap} checked={showMap} onChange={setShowMap} />
        </div>
        {showMap ? <p className="mt-1.5 font-mono text-[10px] text-muted">{c.mapNote}</p> : null}
        {reduced ? <p className="depth-note">{c.reducedNote}</p> : null}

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
            <pre style={{ maxHeight: 260 }} tabIndex={0}>
              <code>{filterSnippet}</code>
            </pre>
          </div>
        </div>
      </LabFrame>
    </LabSection>
  );
}
