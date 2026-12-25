import { useCallback, useEffect, useMemo, useRef, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import { lightToShadow, layersToBoxShadow } from '../core/shadow';
import { useElementSize } from '../lib/useElementSize';
import { LabFrame, LabSection, Slider, Switch } from '../components/ui';

function normalizeAngle(a: number): number {
  return ((a % 360) + 360) % 360;
}

function polar(cx: number, cy: number, radius: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + Math.cos(rad) * radius, y: cy - Math.sin(rad) * radius };
}

function arcPath(cx: number, cy: number, r: number, fromDeg: number, toDeg: number): string {
  const start = polar(cx, cy, r, fromDeg);
  const end = polar(cx, cy, r, toDeg);
  const delta = toDeg - fromDeg;
  const large = Math.abs(delta) > 180 ? 1 : 0;
  const sweep = delta >= 0 ? 0 : 1;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${large} ${sweep} ${end.x} ${end.y}`;
}

export function Lab1Light() {
  const { t } = useT();
  const c = t.labs.l1;
  const s = useAppState((st) => st.l1);
  const [boxRef, size] = useElementSize<HTMLDivElement>();
  const orbRef = useRef<HTMLButtonElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const draggingRef = useRef(false);

  const w = size.w || 640;
  const h = size.h || 360;
  const cx = w / 2;
  const cy = h / 2;
  const orbit = Math.min(w, h) * (0.27 + 0.17 * s.height);
  const orb = polar(cx, cy, orbit, s.angle);
  const shadow = useMemo(
    () =>
      lightToShadow({
        angleDeg: s.angle,
        height: s.height,
        distance: 22 + 16 * s.height,
        softness: s.softness,
        intensity: s.intensity,
      }),
    [s.angle, s.height, s.softness, s.intensity],
  );

  const layers = [];
  if (s.contact) layers.push(shadow.contact);
  if (s.ambient) layers.push(shadow.ambient);
  const boxShadow = layersToBoxShadow(layers);

  const commitAngle = useCallback((angle: number) => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      setLab('l1', { angle: Math.round(normalizeAngle(angle)) });
    });
  }, []);

  useEffect(
    () => () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  function angleFromPointer(clientX: number, clientY: number): number | null {
    const el = boxRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const dx = clientX - rect.left - rect.width / 2;
    const dy = clientY - rect.top - rect.height / 2;
    if (Math.abs(dx) + Math.abs(dy) < 4) return null;
    return normalizeAngle((Math.atan2(-dy, dx) * 180) / Math.PI);
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer capture is best-effort */
    }
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    if (!draggingRef.current) return;
    const a = angleFromPointer(e.clientX, e.clientY);
    if (a !== null) commitAngle(a);
  }

  function handlePointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }

  function handleKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>) {
    const step = e.shiftKey ? 15 : 5;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (e.key === 'ArrowLeft') setLab('l1', { angle: Math.round(normalizeAngle(s.angle + step)) });
      else setLab('l1', { height: Math.max(0, Math.round((s.height - 0.05) * 100) / 100) });
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (e.key === 'ArrowRight') setLab('l1', { angle: Math.round(normalizeAngle(s.angle - step)) });
      else setLab('l1', { height: Math.min(1, Math.round((s.height + 0.05) * 100) / 100) });
    }
  }

  const arrowLen = shadow.ambientOffset + 26;
  const arrowEnd = {
    x: cx + shadow.away.x * arrowLen,
    y: cy + shadow.away.y * arrowLen,
  };
  const cardW = Math.min(180, w * 0.32);
  const cardH = cardW * 0.66;

  return (
    <LabSection
      id="lab-1"
      kicker={c.kicker}
      title={c.title}
      lede={c.lede}
      paragraphs={c.paragraphs}
      takeaway={c.takeaway}
    >
      <LabFrame title={c.title} onReset={() => setLab('l1', { angle: 135, height: 0.5, softness: 0.5, intensity: 0.75, contact: true, ambient: true })}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div
            ref={boxRef}
            className="relative w-full overflow-hidden rounded-xl border border-hairline bg-subtle hairline-grid"
            style={{ height: 380 }}
          >
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox={`0 0 ${w} ${h}`}
              aria-hidden="true"
            >
              <defs>
                <marker id="l1-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--sl-red)" />
                </marker>
              </defs>
              {/* vector from card to light */}
              <line x1={cx} y1={cy} x2={orb.x} y2={orb.y} stroke="var(--sl-red)" strokeWidth="1.2" strokeDasharray="3 4" />
              {/* angle arc */}
              <path d={arcPath(cx, cy, 46, 0, s.angle)} fill="none" stroke="var(--sl-red)" strokeWidth="1.2" />
              <line x1={cx} y1={cy} x2={cx + 62} y2={cy} stroke="var(--sl-red)" strokeWidth="1" strokeDasharray="2 4" opacity="0.5" />
              {/* shadow direction arrow */}
              <line
                x1={cx}
                y1={cy}
                x2={arrowEnd.x}
                y2={arrowEnd.y}
                stroke="var(--sl-red)"
                strokeWidth="1.3"
                strokeDasharray="4 3"
                markerEnd="url(#l1-arrow)"
                opacity="0.9"
              />
              {/* offset dimension: horizontal + vertical from center */}
              {s.ambient ? (
                <g opacity="0.85">
                  <line
                    x1={cx}
                    y1={cy + arrowEnd.y - cy + 12}
                    x2={cx + shadow.ambient.x}
                    y2={cy + arrowEnd.y - cy + 12}
                    stroke="var(--sl-red)"
                    strokeWidth="1"
                    strokeDasharray="2 3"
                  />
                  <line
                    x1={cx + arrowEnd.x - cx + 12}
                    y1={cy}
                    x2={cx + arrowEnd.x - cx + 12}
                    y2={cy + shadow.ambient.y}
                    stroke="var(--sl-red)"
                    strokeWidth="1"
                    strokeDasharray="2 3"
                  />
                </g>
              ) : null}
            </svg>

            {/* specimen card */}
            <div
              className="absolute left-1/2 top-1/2 rounded-2xl border border-hairline bg-paper"
              style={{
                width: cardW,
                height: cardH,
                transform: 'translate(-50%, -50%)',
                boxShadow: boxShadow === 'none' ? 'none' : boxShadow,
              }}
            >
              <div className="flex h-full flex-col justify-between p-3">
                <div className="h-2 w-10 rounded-full bg-subtle-2" />
                <div>
                  <div className="h-1.5 w-3/4 rounded-full bg-subtle-2" />
                  <div className="mt-1.5 h-1.5 w-1/2 rounded-full bg-subtle" />
                </div>
              </div>
            </div>

            {/* light orb */}
            <button
              ref={orbRef}
              type="button"
              role="slider"
              aria-label={c.orbAria}
              aria-valuemin={0}
              aria-valuemax={360}
              aria-valuenow={Math.round(s.angle)}
              aria-valuetext={`${Math.round(s.angle)}°, ${t.labs.l1.height} ${Math.round(s.height * 100)}%`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleKeyDown}
              className="grab absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-red-anno bg-paper"
              style={{ left: orb.x, top: orb.y, boxShadow: '0 0 0 6px color-mix(in oklch, var(--sl-red) 14%, transparent)' }}
            >
              <span className="block h-3 w-3 rounded-full bg-red-anno" aria-hidden="true" />
            </button>

            {/* live annotations */}
            <span className="anno anno-box absolute" style={{ left: Math.min(Math.max(orb.x + 14, 6), w - 64), top: Math.max(orb.y - 26, 6) }}>
              {c.lightMarker} · {Math.round(s.angle)}°
            </span>
            <span className="anno anno-box absolute" style={{ left: cx + 56, top: cy - 10 }}>
              θ {Math.round(s.angle)}°
            </span>
            <span
              className="anno anno-box absolute"
              style={{
                left: Math.min(Math.max(cx + shadow.away.x * (arrowLen + 28) - 30, 6), w - 132),
                top: Math.min(Math.max(cy + shadow.away.y * (arrowLen + 28) + 6, 6), h - 26),
              }}
            >
              {c.shadowArrow} {Math.round(shadow.shadowAngleDeg)}°
            </span>
            {s.ambient ? (
              <span className="anno absolute" style={{ left: Math.min(Math.max(cx - cardW / 2, 6), w - 140), top: Math.min(Math.max(cy + cardH / 2 + 30, 6), h - 22) }}>
                {c.ambientTag} {c.offsetLabel} {Math.round(shadow.ambientOffset)}px
              </span>
            ) : null}
            {s.contact ? (
              <span
                className="anno absolute"
                style={{
                  left: Math.min(Math.max(cx - cardW / 2, 6), w - 140),
                  top: Math.min(Math.max(cy + cardH / 2 + 10, 6), h - 22),
                }}
              >
                {c.contactTag} {c.offsetLabel} {Math.round(shadow.contactOffset)}px
              </span>
            ) : null}
            <span className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-muted">{c.orbHint}</span>
          </div>

          <div className="control-panel">
            <Slider label={c.angle} value={Math.round(s.angle)} min={0} max={360} step={1} onChange={(v) => setLab('l1', { angle: v })} format={(v) => `${v}°`} />
            <Slider label={c.height} value={s.height} min={0} max={1} step={0.01} onChange={(v) => setLab('l1', { height: v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label={c.softness} value={s.softness} min={0} max={1} step={0.01} onChange={(v) => setLab('l1', { softness: v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label={c.intensity} value={s.intensity} min={0} max={1} step={0.01} onChange={(v) => setLab('l1', { intensity: v })} format={(v) => `${Math.round(v * 100)}%`} />
            <div className="flex flex-col gap-1">
              <Switch label={c.contact} checked={s.contact} onChange={(v) => setLab('l1', { contact: v })} />
              <Switch label={c.ambient} checked={s.ambient} onChange={(v) => setLab('l1', { ambient: v })} />
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-hairline bg-subtle p-3">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
              <span>{c.contactTag}</span>
              <span className="tabular text-ink">{Math.round(shadow.contact.x)}px / {Math.round(shadow.contact.y)}px / {Math.round(shadow.contact.blur)}px</span>
            </div>
            <div className="mt-1 font-mono text-[10.5px] leading-relaxed text-muted">
              offset {Math.round(shadow.contactOffset)}px · blur {Math.round(shadow.contact.blur)}px · α {shadow.contact.opacity.toFixed(2)}
            </div>
          </div>
          <div className="rounded-xl border border-hairline bg-subtle p-3">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
              <span>{c.ambientTag}</span>
              <span className="tabular text-ink">{Math.round(shadow.ambient.x)}px / {Math.round(shadow.ambient.y)}px / {Math.round(shadow.ambient.blur)}px</span>
            </div>
            <div className="mt-1 font-mono text-[10.5px] leading-relaxed text-muted">
              offset {Math.round(shadow.ambientOffset)}px · blur {Math.round(shadow.ambient.blur)}px · α {shadow.ambient.opacity.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="codeblock mt-4">
          <div className="codeblock-head">
            <span>box-shadow</span>
          </div>
          <pre style={{ maxHeight: 140 }} tabIndex={0}>
            <code>{boxShadow === 'none' ? 'box-shadow: none;' : `box-shadow:\n    ${boxShadow};`}</code>
          </pre>
        </div>
      </LabFrame>
    </LabSection>
  );
}
