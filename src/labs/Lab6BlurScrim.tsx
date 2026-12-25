import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import { apcaLc, clamp, contrastRatio, mixRgb, rgbToCss, type RGB } from '../core/color';
import { BLUR_BACKDROPS, type BlurBackdrop } from '../core/state';
import { ContrastRow, LabFrame, LabSection, Segmented, Slider } from '../components/ui';
import { useElementSize } from '../lib/useElementSize';
import { REDUCED_TRANSPARENCY_QUERY, useMediaQuery } from '../lib/useMediaQuery';
import { AnnoLabel } from '../components/annotations';

const CW = 640;
const CH = 360;
const PANEL_W = 0.46;
const PANEL_H = 0.44;

function paintBackdrop(ctx: CanvasRenderingContext2D, kind: BlurBackdrop, w: number, h: number) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  if (kind === 'stripes') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0b0b0d';
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 5);
    for (let x = -w * 1.5; x < w * 1.5; x += 26) {
      ctx.fillRect(x, -h, 13, h * 2);
    }
  } else if (kind === 'checker') {
    const cell = 30;
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        ctx.fillStyle = ((x / cell + y / cell) & 1) === 0 ? '#f7f7f8' : '#101014';
        ctx.fillRect(x, y, cell, cell);
      }
    }
  } else if (kind === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#ff3d6e');
    g.addColorStop(0.35, '#ff9f43');
    g.addColorStop(0.62, '#4f8cff');
    g.addColorStop(1, '#1b1f5e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const blob = (x: number, y: number, r: number, color: string) => {
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    };
    blob(w * 0.22, h * 0.28, 170, 'rgba(255, 236, 140, 0.95)');
    blob(w * 0.78, h * 0.25, 150, 'rgba(120, 255, 214, 0.8)');
    blob(w * 0.68, h * 0.82, 190, 'rgba(255, 93, 177, 0.85)');
    blob(w * 0.18, h * 0.85, 120, 'rgba(84, 120, 255, 0.8)');
  } else {
    // procedural photographic scene: dusk sky, sun, layered hills, lake
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#1c2a55');
    sky.addColorStop(0.45, '#b34d6e');
    sky.addColorStop(0.8, '#ff9a52');
    sky.addColorStop(1, '#ffd089');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    const sun = ctx.createRadialGradient(w * 0.68, h * 0.46, 4, w * 0.68, h * 0.46, 90);
    sun.addColorStop(0, 'rgba(255, 246, 214, 1)');
    sun.addColorStop(0.25, 'rgba(255, 214, 140, 0.95)');
    sun.addColorStop(1, 'rgba(255, 170, 90, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffe9c4';
    ctx.beginPath();
    ctx.arc(w * 0.68, h * 0.46, 26, 0, Math.PI * 2);
    ctx.fill();
    // hills
    ctx.fillStyle = '#2a1f45';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.lineTo(w * 0.14, h * 0.48);
    ctx.lineTo(w * 0.28, h * 0.6);
    ctx.lineTo(w * 0.42, h * 0.44);
    ctx.lineTo(w * 0.56, h * 0.62);
    ctx.lineTo(w * 0.72, h * 0.52);
    ctx.lineTo(w * 0.88, h * 0.64);
    ctx.lineTo(w, h * 0.55);
    ctx.lineTo(w, h * 0.62);
    ctx.closePath();
    ctx.fill();
    // water
    const water = ctx.createLinearGradient(0, h * 0.62, 0, h);
    water.addColorStop(0, '#3a2c66');
    water.addColorStop(0.5, '#1d2650');
    water.addColorStop(1, '#0d1430');
    ctx.fillStyle = water;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    // sun reflection
    ctx.fillStyle = 'rgba(255, 200, 130, 0.55)';
    for (let i = 0; i < 9; i++) {
      const y = h * 0.64 + i * 13;
      const halfW = 48 - i * 4;
      ctx.fillRect(w * 0.68 - halfW, y, halfW * 2, 4);
    }
    // foreground reeds
    ctx.strokeStyle = '#0b0f24';
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const x = 20 + i * 17;
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.quadraticCurveTo(x + 6, h * 0.82, x + 14, h * 0.7 + (i % 3) * 8);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function averageRegion(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): RGB {
  const left = Math.max(0, Math.floor(x0 * CW));
  const top = Math.max(0, Math.floor(y0 * CH));
  const right = Math.min(CW, Math.ceil(x1 * CW));
  const bottom = Math.min(CH, Math.ceil(y1 * CH));
  const w = Math.max(1, right - left);
  const h = Math.max(1, bottom - top);
  const data = ctx.getImageData(left, top, w, h).data;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  const step = 4;
  for (let i = 0; i < data.length; i += 4 * step) {
    r += data[i] ?? 0;
    g += data[i + 1] ?? 0;
    b += data[i + 2] ?? 0;
    n++;
  }
  if (n === 0) return { r: 128, g: 128, b: 128 };
  return { r: r / n, g: g / n, b: b / n };
}

function saturateRgb(c: RGB, s: number): RGB {
  const luma = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return {
    r: clamp(luma + (c.r - luma) * s, 0, 255),
    g: clamp(luma + (c.g - luma) * s, 0, 255),
    b: clamp(luma + (c.b - luma) * s, 0, 255),
  };
}

export function Lab6BlurScrim() {
  const { t } = useT();
  const c = t.labs.l6;
  const s = useAppState((st) => st.l6);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const rafRef = useRef<number | null>(null);
  const [before, setBefore] = useState(false);
  const reduced = useMediaQuery(REDUCED_TRANSPARENCY_QUERY);
  const [stageRef, stageSize] = useElementSize<HTMLDivElement>();
  const effScrim = before || reduced ? 0 : s.scrim;
  const draggingRef = useRef(false);
  const startRef = useRef({ px: 0, py: 0, x: 50, y: 50 });

  const metrics = useMemo(() => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    paintBackdrop(ctx, s.backdrop, CW, CH);
    const cx = s.x / 100;
    const cy = s.y / 100;
    const region = averageRegion(ctx, cx - PANEL_W / 2, cy - PANEL_H / 2, cx + PANEL_W / 2, cy + PANEL_H / 2);
    const scene = averageRegion(ctx, 0, 0, 1, 1);
    // Blur approximation: blend the sampled region toward the scene average as the blur radius grows.
    const blurPull = clamp(s.blur / 40, 0, 1) * 0.45;
    let composited = mixRgb(region, scene, blurPull);
    composited = saturateRgb(composited, s.saturate);
    const scrimRgb: RGB = s.scrimColor === 'light' ? { r: 255, g: 255, b: 255 } : { r: 10, g: 10, b: 12 };
    composited = mixRgb(composited, scrimRgb, effScrim);
    const textRgb: RGB = s.scrimColor === 'light' ? { r: 17, g: 17, b: 19 } : { r: 248, g: 248, b: 250 };
    const wcag = contrastRatio(textRgb, composited);
    const lc = apcaLc(textRgb, composited);
    return { region, scene, composited, textRgb, wcag, lc };
  }, [mounted, s.backdrop, s.x, s.y, s.blur, s.saturate, effScrim, s.scrimColor]);

  useEffect(() => {
    // The canvas ref is only available after mount; the memo repaints and samples it.
    setMounted(true);
  }, []);

  const wcag = metrics?.wcag ?? 0;
  const lc = metrics?.lc ?? 0;
  const pass = wcag >= 4.5;

  const clampPos = (v: number, min: number, max: number) => Math.round(clamp(v, min, max));

  const commit = useCallback((x: number, y: number) => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      setLab('l6', { x, y });
    });
  }, []);

  useEffect(
    () => () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    draggingRef.current = true;
    startRef.current = { px: e.clientX, py: e.clientY, x: s.x, y: s.y };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    const stage = e.currentTarget.parentElement;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const dx = ((e.clientX - startRef.current.px) / rect.width) * 100;
    const dy = ((e.clientY - startRef.current.py) / rect.height) * 100;
    commit(clampPos(startRef.current.x + dx, 24, 76), clampPos(startRef.current.y + dy, 26, 74));
  }

  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }

  function onKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? 8 : 3;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;
    e.preventDefault();
    setLab('l6', { x: clampPos(s.x + dx, 24, 76), y: clampPos(s.y + dy, 26, 74) });
  }

  const sceneBg = s.backdrop === 'stripes' ? '#fff' : s.backdrop === 'checker' ? '#f7f7f8' : '#1c2a55';
  const panelWpx = (stageSize.w || 640) * PANEL_W;
  const panelHpx = (stageSize.h || 360) * PANEL_H;
  // Chromium grows the captured backdrop by roughly 3× the blur radius per side (Will Chan, 2026 — author approximation).
  const costW = Math.round(panelWpx + 6 * s.blur);
  const costH = Math.round(panelHpx + 6 * s.blur);

  return (
    <LabSection
      id="lab-6"
      kicker={c.kicker}
      title={c.title}
      lede={c.lede}
      paragraphs={c.paragraphs}
      takeaway={c.takeaway}
    >
      <LabFrame
        fig={c.fig}
        caption={c.caption}
        onReset={() => setLab('l6', { blur: 14, saturate: 1.6, scrim: 0.35, scrimColor: 'light', backdrop: 'gradient', x: 50, y: 50 })}
      >
        <ContrastRow before={before} onToggle={() => setBefore((v) => !v)} label={c.toggleLabel} note={before ? c.beforeNote : c.afterNote.replace('{n}', String(Math.round(effScrim * 100)))} />
        <div
          ref={stageRef}
          data-contrast={before ? 'before' : 'after'}
          className="lab-stage relative w-full overflow-hidden"
          style={{ height: 360, background: sceneBg }}
        >
          <canvas ref={canvasRef} width={CW} height={CH} className="absolute inset-0 h-full w-full" aria-hidden="true" />

          {/* red sampled region outline */}
          <div
            className="pointer-events-none absolute"
            style={{
              left: `${s.x - (PANEL_W * 100) / 2}%`,
              top: `${s.y - (PANEL_H * 100) / 2}%`,
              width: `${PANEL_W * 100}%`,
              height: `${PANEL_H * 100}%`,
              border: '1px dashed var(--sl-red)',
              borderRadius: 20,
            }}
            aria-hidden="true"
          />
          <span
            className="anno anno-box pointer-events-none absolute left-3 top-3"
            data-anno
            aria-hidden="true"
          >
            {c.sampleRegion} {metrics ? rgbToCss(metrics.region) : '—'}
          </span>

          {/* draggable glass panel */}
          <div
            role="slider"
            tabIndex={0}
            aria-label={c.panelAria}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={s.x}
            aria-valuetext={`x ${s.x}%, y ${s.y}%`}
            className="grab absolute flex flex-col justify-center rounded-[20px] border border-white/40 px-4 py-3 outline-none"
            style={{
              left: `${s.x}%`,
              top: `${s.y}%`,
              width: `${PANEL_W * 100}%`,
              minWidth: 200,
              height: `${PANEL_H * 100}%`,
              transform: 'translate(-50%, -50%)',
              background: reduced
                ? 'var(--sl-specimen)'
                : s.scrimColor === 'light'
                  ? `rgba(255,255,255,${effScrim})`
                  : `rgba(10,10,12,${effScrim})`,
              backdropFilter: reduced ? undefined : `blur(${s.blur}px) saturate(${s.saturate})`,
              WebkitBackdropFilter: reduced ? undefined : `blur(${s.blur}px) saturate(${s.saturate})`,
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55), 0 14px 36px -12px rgba(0,0,0,0.45)',
              color: reduced ? 'var(--sl-ink)' : s.scrimColor === 'light' ? '#111113' : '#f8f8fa',
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          >
            <div className="text-[17px] font-semibold leading-tight sm:text-[19px]">{c.panelTitle}</div>
            <p className="mt-1 text-[12px] leading-snug sm:text-[13px]">{c.panelBody}</p>
            <div className="pointer-events-none absolute right-2 top-2 opacity-70" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 14 14">
                <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </div>
          </div>
        </div>

        {/* Readouts — margin annotations, not KPI cards */}
        <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3 border-t border-hairline pt-3">
          <div>
            <AnnoLabel>{c.wcag}</AnnoLabel>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-[22px] font-semibold leading-none tabular">{wcag.toFixed(2)}:1</span>
              <span className="anno">{pass ? c.pass : c.fail}</span>
            </div>
          </div>
          <div>
            <AnnoLabel>{c.apca}</AnnoLabel>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-[22px] font-semibold leading-none tabular">{lc.toFixed(0)}</span>
              <span className="anno">{Math.abs(lc) >= 60 ? c.pass : c.fail}</span>
            </div>
          </div>
          <div>
            <AnnoLabel>{c.composited ?? c.sampleRegion}</AnnoLabel>
            <div className="mt-1 flex items-center gap-2">
              <span
                className="h-5 w-5 flex-none rounded-[3px] border border-hairline"
                style={{ background: metrics ? rgbToCss(metrics.composited) : 'transparent' }}
                aria-hidden="true"
              />
              <span className="font-mono text-[10.5px] tabular text-muted">
                {metrics ? rgbToCss(metrics.composited) : '—'}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <p className="font-mono text-[10px] text-muted">{c.thresholdNote}</p>
          <AnnoLabel>
            {c.costTitle}: {c.costLabel.replace('{w}', String(costW)).replace('{h}', String(costH))}
          </AnnoLabel>
        </div>
        <p className="depth-note">{c.costNote}</p>
        {reduced ? <p className="depth-note">{c.reducedNote}</p> : null}

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="control-panel">
            <Slider label={c.blur} value={s.blur} min={0} max={40} step={1} onChange={(v) => setLab('l6', { blur: Math.round(v) })} format={(v) => `${v}px`} />
            <Slider label={c.saturate} value={s.saturate} min={0.5} max={2.5} step={0.05} onChange={(v) => setLab('l6', { saturate: v })} format={(v) => `${v.toFixed(2)}×`} />
            <Slider label={c.scrim} value={s.scrim} min={0} max={0.9} step={0.01} onChange={(v) => setLab('l6', { scrim: v })} format={(v) => `${Math.round(v * 100)}%`} />
          </div>
          <div className="control-panel">
            <Segmented<BlurBackdrop>
              label={c.backdrop}
              value={s.backdrop}
              options={BLUR_BACKDROPS.map((id) => ({ value: id, label: c.backdrops[id] }))}
              onChange={(v) => setLab('l6', { backdrop: v })}
            />
            <Segmented<'light' | 'dark'>
              label={c.scrimColor}
              value={s.scrimColor}
              options={[
                { value: 'light', label: c.scrimLight },
                { value: 'dark', label: c.scrimDark },
              ]}
              onChange={(v) => setLab('l6', { scrimColor: v })}
            />
          </div>
        </div>
      </LabFrame>
    </LabSection>
  );
}
