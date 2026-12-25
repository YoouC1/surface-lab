import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import { LabFrame, LabSection, Slider, Switch } from '../components/ui';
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

/** Signed distance to a rounded rectangle centred on the origin. */
function roundedRectSdf(px: number, py: number, hw: number, hh: number, radius: number): number {
  const qx = Math.abs(px) - (hw - radius);
  const qy = Math.abs(py) - (hh - radius);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - radius;
}

/**
 * Build the lens displacement map for the panel: a rounded-rect SDF with a
 * convex bevel profile. R encodes x displacement, G encodes y displacement
 * (neutral 0.5), B encodes bevel height for the specular rim.
 */
export function buildLensMap(width: number, height: number, edge: number): string {
  const W = 200;
  const H = Math.max(72, Math.round((W * Math.max(1, height)) / Math.max(1, width)));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(W, H);
  const data = img.data;
  const hw = W / 2;
  const hh = H / 2;
  const radius = Math.min(hw, hh) * (0.18 + 0.22 * edge);
  const bevel = Math.max(6, Math.min(hw, hh) * (0.12 + 0.22 * edge));
  const sdf = (x: number, y: number) => roundedRectSdf(x - hw, y - hh, hw, hh, radius);
  const eps = 0.75;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const d = sdf(px, py);
      const gx = sdf(px + eps, py) - sdf(px - eps, py);
      const gy = sdf(px, py + eps) - sdf(px, py - eps);
      const gl = Math.hypot(gx, gy) || 1;
      const nx = gx / gl;
      const ny = gy / gl;
      let h = 0;
      if (d < 0 && -d < bevel) {
        const t = Math.min(1, -d / bevel); // 0 at the outer rim → 1 at the inner bevel edge
        h = Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)));
      }
      // Convex lens: rays bend inward, so sample from closer to the centre.
      const mag = h * 0.62 * (h > 0 ? 1 : 0);
      const r = Math.min(1, Math.max(0, 0.5 - nx * mag * 0.5));
      const g = Math.min(1, Math.max(0, 0.5 - ny * mag * 0.5));
      const b = Math.min(1, h);
      const i = (y * W + x) * 4;
      data[i] = Math.round(r * 255);
      data[i + 1] = Math.round(g * 255);
      data[i + 2] = Math.round(b * 255);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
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
}: {
  variant: 'frosted' | 'liquid';
  supported: boolean;
  showMap: boolean;
  mapUrl: string;
  panelRef: (el: HTMLDivElement | null) => void;
}) {
  const { t } = useT();
  const c = t.labs.l7;
  const s = useAppState((st) => st.l7);
  const saturate = useAppState((st) => st.l6.saturate);

  const isLiquid = variant === 'liquid';
  const useRefraction = isLiquid && supported;

  const blurPx = useRefraction ? Math.round(s.blur / 3) : Math.round(s.blur);
  const filter = useRefraction
    ? `url(#${FILTER_ID}) blur(${blurPx}px) saturate(${saturate.toFixed(2)})`
    : `blur(${blurPx}px) saturate(${saturate.toFixed(2)})`;

  const spec = s.specular;
  const edge = s.edge;

  const style: CSSProperties = {
    borderRadius: 20,
    background: isLiquid
      ? 'linear-gradient(135deg, rgb(255 255 255 / 0.16), rgb(255 255 255 / 0.04))'
      : 'linear-gradient(135deg, rgb(255 255 255 / 0.16), rgb(255 255 255 / 0.04))',
    backdropFilter: filter,
    WebkitBackdropFilter: supported ? filter : `blur(${blurPx}px) saturate(${saturate.toFixed(2)})`,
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
          {isLiquid ? (useRefraction ? c.liquid : `${c.liquid} · fallback`) : c.frosted}
        </span>
        {isLiquid && useRefraction ? (
          <AnnoLabel>
            {c.lens} · scale {s.refraction}
          </AnnoLabel>
        ) : null}
      </div>
    </div>
  );
}

export function Lab7Refraction() {
  const { t } = useT();
  const c = t.labs.l7;
  const s = useAppState((st) => st.l7);
  const [supported] = useState(detectSvgBackdrop);
  const [showMap, setShowMap] = useState(false);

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
    () => (supported ? buildLensMap(Math.max(120, panelBox.w || 220), Math.max(90, panelBox.h || 136), s.edge) : ''),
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

        <div className="grid gap-4 sm:grid-cols-2">
          <GlassPanel variant="frosted" supported={supported} showMap={false} mapUrl="" panelRef={() => {}} />
          <GlassPanel variant="liquid" supported={supported} showMap={showMap} mapUrl={mapUrl} panelRef={setPanelEl} />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="anno anno-box anno-wrap" role="status" data-anno>
            {supported ? c.nativeActive : c.fallbackActive}
          </span>
          <Switch label={c.showMap} checked={showMap} onChange={setShowMap} />
        </div>
        {showMap ? <p className="mt-1.5 font-mono text-[10px] text-muted">{c.mapNote}</p> : null}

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
