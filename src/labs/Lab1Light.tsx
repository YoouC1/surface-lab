import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import { lightToShadow, layersToBoxShadow } from '../core/shadow';
import { useElementSize } from '../lib/useElementSize';
import { ContrastRow, LabFrame, LabSection, Slider, Switch } from '../components/ui';
import { AnnoLabel, DimLine } from '../components/annotations';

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
  const [before, setBefore] = useState(false);
  const rafRef = useRef<number | null>(null);
  const draggingRef = useRef(false);

  const w = size.w || 640;
  const h = size.h || 340;
  const compact = w > 0 && w < 480;
  const cx = w / 2;
  const cy = h / 2;
  const cardW = Math.min(180, w * 0.32);
  const cardH = cardW * 0.66;
  const orbit = Math.min(w, h) * (0.26 + 0.17 * s.height);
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
  const afterShadow = layersToBoxShadow(layers);
  const singleShadow = useMemo(
    () =>
      layersToBoxShadow([
        {
          x: shadow.away.x * shadow.ambientOffset,
          y: shadow.away.y * shadow.ambientOffset,
          blur: 20 + s.softness * 16,
          spread: 0,
          opacity: 0.26 * s.intensity,
          color: '#000000',
        },
      ]),
    [shadow.away.x, shadow.away.y, shadow.ambientOffset, s.softness, s.intensity],
  );
  const boxShadow = before ? singleShadow : afterShadow;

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
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setLab('l1', { angle: Math.round(normalizeAngle(s.angle + step)) });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setLab('l1', { angle: Math.round(normalizeAngle(s.angle - step)) });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setLab('l1', { height: Math.max(0, Math.round((s.height - 0.05) * 100) / 100) });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setLab('l1', { height: Math.min(1, Math.round((s.height + 0.05) * 100) / 100) });
    }
  }

  const arrowLen = shadow.ambientOffset + 24;
  const arrowEnd = {
    x: cx + shadow.away.x * arrowLen,
    y: cy + shadow.away.y * arrowLen,
  };

  return (
    <LabSection
      id="lab-1"
      kicker={c.kicker}
      title={c.title}
      lede={c.lede}
      paragraphs={c.paragraphs}
      takeaway={c.takeaway}
    >
      <LabFrame
        fig={c.fig}
        caption={c.caption}
        onReset={() => setLab('l1', { angle: 135, height: 0.5, softness: 0.5, intensity: 0.75, contact: true, ambient: true })}
      >
        <ContrastRow before={before} onToggle={() => setBefore((v) => !v)} label={c.toggleLabel} note={before ? c.beforeNote : c.afterNote} />
        <div
          ref={boxRef}
          data-contrast={before ? 'before' : 'after'}
          className="lab-stage relative w-full overflow-hidden"
          style={{ height: compact ? 300 : 360 }}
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
              <marker id="l1-ray" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--sl-red)" opacity="0.85" />
              </marker>
            </defs>
            {/* light vector: card centre → light, with arrowhead at the light */}
            <line
              x1={cx}
              y1={cy}
              x2={orb.x}
              y2={orb.y}
              stroke="var(--sl-red)"
              strokeWidth="1"
              strokeOpacity="0.8"
              strokeDasharray="4 3"
              markerEnd="url(#l1-ray)"
            />
            {/* angle arc from the +x axis to the light vector */}
            <path d={arcPath(cx, cy, 42, 0, s.angle)} fill="none" stroke="var(--sl-red)" strokeWidth="1" strokeOpacity="0.8" />
            <line x1={cx} y1={cy} x2={cx + 54} y2={cy} stroke="var(--sl-red)" strokeWidth="1" strokeOpacity="0.4" strokeDasharray="2 4" />
            {/* shadow direction arrow */}
            <line
              x1={cx}
              y1={cy}
              x2={arrowEnd.x}
              y2={arrowEnd.y}
              stroke="var(--sl-red)"
              strokeWidth="1"
              strokeDasharray="4 3"
              markerEnd="url(#l1-arrow)"
            />
            {/* offset dimension lines: horizontal & vertical components of the ambient offset */}
            {s.ambient ? (
              <>
                <DimLine
                  orientation="v"
                  at={cx + shadow.ambient.x + 34}
                  from={cy}
                  to={cy + shadow.ambient.y}
                  extensionLines={[{ from: { x: cx, y: cy + shadow.ambient.y }, to: { x: cx + shadow.ambient.x + 34, y: cy + shadow.ambient.y } }]}
                />
              </>
            ) : null}
          </svg>

          {/* specimen card */}
          <div
            className="specimen-surface absolute left-1/2 top-1/2 rounded-2xl"
            data-specimen="card"
            style={{
              width: cardW,
              height: cardH,
              transform: 'translate(-50%, -50%)',
              boxShadow: boxShadow === 'none' ? undefined : boxShadow,
            }}
          >
            <div className="flex h-full flex-col justify-between p-3">
              <div className="h-2 w-10 rounded-full" style={{ background: 'var(--sl-subtle-2)' }} />
              <div>
                <div className="h-1.5 w-3/4 rounded-full" style={{ background: 'var(--sl-subtle-2)' }} />
                <div className="mt-1.5 h-1.5 w-1/2 rounded-full" style={{ background: 'var(--sl-subtle)' }} />
              </div>
            </div>
          </div>

          {/* light orb */}
          <button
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
            className="grab absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-red-anno"
            style={{
              left: orb.x,
              top: orb.y,
              background: 'var(--sl-specimen)',
              boxShadow: '0 0 0 6px color-mix(in oklch, var(--sl-red) 14%, transparent)',
            }}
          >
            <span className="block h-3 w-3 rounded-full bg-red-anno" aria-hidden="true" />
          </button>

          {/* margin annotations — fixed corner slots so they can never collide */}
          {!compact ? (
            <>
              <AnnoLabel className="anno anno-box absolute left-3 top-3">
                {c.lightMarker} · {Math.round(s.angle)}°
              </AnnoLabel>
              <AnnoLabel className="anno anno-box absolute right-3 top-3">
                θ {Math.round(s.angle)}°
              </AnnoLabel>
              <AnnoLabel className="anno anno-box absolute right-3 bottom-3">
                {c.shadowArrow} {Math.round(shadow.shadowAngleDeg)}°
              </AnnoLabel>
              <div className="absolute bottom-3 left-3 flex flex-col items-start gap-1">
                {s.contact ? (
                  <AnnoLabel>
                    {c.contactTag} {c.offsetLabel} {Math.round(shadow.contactOffset)}px
                  </AnnoLabel>
                ) : null}
                {s.ambient ? (
                  <AnnoLabel>
                    {c.ambientTag} {c.offsetLabel} {Math.round(shadow.ambientOffset)}px
                  </AnnoLabel>
                ) : null}
              </div>
            </>
          ) : (
            <AnnoLabel className="anno anno-box absolute left-3 top-3">
              {c.lightMarker} · {Math.round(s.angle)}°
            </AnnoLabel>
          )}
          {!compact ? (
            <span className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 font-mono text-[10px] text-muted">
              {c.orbHint}
            </span>
          ) : null}
        </div>

        {/* Mobile caption row: readouts live outside the stage in normal flow */}
        {compact ? (
          <div className="mt-2 flex flex-wrap gap-1.5" data-anno-row>
            <AnnoLabel>θ {Math.round(s.angle)}°</AnnoLabel>
            <AnnoLabel>
              {c.shadowArrow} {Math.round(shadow.shadowAngleDeg)}°
            </AnnoLabel>
            {s.contact ? (
              <AnnoLabel>
                {c.contactTag} {c.offsetLabel} {Math.round(shadow.contactOffset)}px
              </AnnoLabel>
            ) : null}
            {s.ambient ? (
              <AnnoLabel>
                {c.ambientTag} {c.offsetLabel} {Math.round(shadow.ambientOffset)}px
              </AnnoLabel>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_220px]">
          <div className="grid grid-cols-2 gap-3 self-start">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{c.contactTag}</div>
              <div className="mt-1 font-mono text-[10.5px] tabular leading-relaxed text-ink-soft">
                offset {Math.round(shadow.contactOffset)}px · blur {Math.round(shadow.contact.blur)}px · α {shadow.contact.opacity.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{c.ambientTag}</div>
              <div className="mt-1 font-mono text-[10.5px] tabular leading-relaxed text-ink-soft">
                offset {Math.round(shadow.ambientOffset)}px · blur {Math.round(shadow.ambient.blur)}px · α {shadow.ambient.opacity.toFixed(2)}
              </div>
            </div>
            <div className="codeblock col-span-2">
              <div className="codeblock-head">
                <span>box-shadow</span>
              </div>
              <pre style={{ maxHeight: 140 }} tabIndex={0}>
                <code>{boxShadow === 'none' ? 'box-shadow: none;' : `box-shadow:\n    ${boxShadow};`}</code>
              </pre>
            </div>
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
      </LabFrame>
    </LabSection>
  );
}
