import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import { elevationScale } from '../core/shadow';
import { round } from '../core/color';
import { ContrastRow, LabFrame, LabSection, Slider, Switch } from '../components/ui';
import { AnnoLabel, Leader } from '../components/annotations';

const LEVELS = [0, 1, 2, 3, 4, 5];

export function Lab4DarkDepth() {
  const { t } = useT();
  const c = t.labs.l4;
  const s = useAppState((st) => st.l4);
  const preset = useAppState((st) => st.l3.preset);
  const [before, setBefore] = useState(false);

  const darkL = (i: number) => round(0.3 + i * s.step, 4);
  const rimAlpha = (i: number) => round(Math.min(0.65, (0.025 + 0.055 * i) * s.rim), 3);
  const hairlineAlpha = (i: number) => round(Math.min(0.28, (0.05 + 0.022 * i) * s.hairline), 3);

  const darkPanelRef = useRef<HTMLDivElement | null>(null);
  const l5Ref = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const [leader, setLeader] = useState<{ from: { x: number; y: number }; to: { x: number; y: number }; w: number; h: number } | null>(null);

  const measure = useCallback(() => {
    const panel = darkPanelRef.current;
    const tile = l5Ref.current;
    const label = labelRef.current;
    if (!panel || !tile || !label) return;
    const pr = panel.getBoundingClientRect();
    const tr = tile.getBoundingClientRect();
    const lr = label.getBoundingClientRect();
    const next = {
      w: Math.round(pr.width),
      h: Math.round(pr.height),
      from: { x: tr.left - pr.left + tr.width / 2, y: tr.top - pr.top },
      to: { x: lr.left - pr.left + Math.min(22, lr.width / 2), y: lr.bottom - pr.top },
    };
    setLeader((prev) =>
      prev && prev.w === next.w && prev.h === next.h && Math.abs(prev.from.x - next.from.x) < 0.6 && Math.abs(prev.from.y - next.from.y) < 0.6 && Math.abs(prev.to.x - next.to.x) < 0.6 && Math.abs(prev.to.y - next.to.y) < 0.6
        ? prev
        : next,
    );
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const panel = darkPanelRef.current;
    if (!panel || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(panel);
    const t = window.setTimeout(measure, 120);
    return () => {
      ro.disconnect();
      window.clearTimeout(t);
    };
  }, [measure]);

  return (
    <LabSection
      id="lab-4"
      kicker={c.kicker}
      title={c.title}
      lede={c.lede}
      paragraphs={c.paragraphs}
      takeaway={c.takeaway}
    >
      <LabFrame fig={c.fig} caption={c.caption} onReset={() => setLab('l4', { step: 0.035, rim: 0.5, hairline: 0.5, shadow: true })}>
        <ContrastRow before={before} onToggle={() => setBefore((v) => !v)} label={c.toggleLabel} note={before ? c.beforeNote : c.afterNote} />
        <div className="grid gap-4 lg:grid-cols-2" data-contrast={before ? 'before' : 'after'}>
          {/* Light side */}
          <div className="relative overflow-hidden rounded-[10px] border border-hairline p-4" style={{ background: 'oklch(0.92 0.003 90)' }}>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em]" style={{ color: 'oklch(0.5 0.005 90)' }}>
              {c.lightSide}
            </span>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {LEVELS.map((i) => {
                const tokens = elevationScale(i, 'light', preset);
                return (
                  <div key={i} className="flex flex-col items-center gap-1.5">
                    <div
                      className="flex h-[74px] w-full flex-col justify-between rounded-xl p-2"
                      style={{
                        background: tokens.surfaceBg,
                        border: `1px solid ${tokens.border}`,
                        boxShadow: tokens.boxShadow === 'none' ? undefined : tokens.boxShadow,
                        color: 'oklch(0.2 0.005 90)',
                      }}
                    >
                      <span
                        className="h-1.5 w-8 rounded-full"
                        style={{ background: `oklch(0.86 0.003 90 / ${round(0.9 - i * 0.08, 2)})` }}
                      />
                      <span className="font-mono text-[9px] tabular" style={{ color: 'oklch(0.5 0.005 90)' }}>
                        L{i}
                      </span>
                    </div>
                    <span className="font-mono text-[9.5px] tabular" style={{ color: 'oklch(0.5 0.005 90)' }}>
                      y {tokens.level === 0 ? 0 : tokens.layers[0]?.y.toFixed(0)}px
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dark side */}
          <div ref={darkPanelRef} className="relative overflow-hidden rounded-[10px] border border-hairline p-4" style={{ background: 'oklch(0.2 0.004 270)' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em]" style={{ color: 'oklch(0.68 0.004 270)' }}>
                {c.darkSide}
              </span>
              {!before ? (
                <AnnoLabel className="anno anno-box" style={{ opacity: 1 }}>
                  <span ref={labelRef}>{c.rimCallout}</span>
                </AnnoLabel>
              ) : null}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {LEVELS.map((i) => {
                const ra = rimAlpha(i);
                const ha = hairlineAlpha(i);
                return (
                  <div key={i} className="flex flex-col items-center gap-1.5">
                    <div
                      ref={i === 5 ? l5Ref : undefined}
                      data-specimen="dark-tile"
                      className="relative flex h-[74px] w-full flex-col justify-between rounded-xl p-2"
                      style={
                        before
                          ? {
                              // Before: the flipped light-mode recipe — no lightness step, no rim, just a black shadow
                              background: 'oklch(0.3 0.004 270)',
                              border: '1px solid oklch(1 0 0 / 0.06)',
                              boxShadow: i === 0 ? 'none' : `0 ${4 + i * 2}px ${14 + i * 5}px ${round(0.28 + i * 0.04, 2)}px rgb(0 0 0 / 0.55)`,
                            }
                          : {
                              background: `oklch(${darkL(i)} 0.006 270)`,
                              border: `1px solid oklch(1 0 0 / ${round(ha + 0.04, 3)})`,
                              boxShadow: s.shadow
                                ? `inset 0 1px 0 oklch(1 0 0 / ${ra}), inset 0 0 0 1px oklch(1 0 0 / 0.04), 0 ${4 + i * 2}px ${10 + i * 4}px -2px rgb(0 0 0 / ${round(0.5 * (1 - i * 0.1), 2)})`
                                : `inset 0 1px 0 oklch(1 0 0 / ${ra}), inset 0 0 0 1px oklch(1 0 0 / 0.04)`,
                            }
                      }
                    >
                      <span
                        className="h-1.5 w-8 rounded-full"
                        style={{ background: `oklch(1 0 0 / ${round(0.22 + i * 0.025, 3)})` }}
                      />
                      <span className="font-mono text-[9px] tabular" style={{ color: 'oklch(0.86 0.004 270)' }}>
                        L{i}
                      </span>
                    </div>
                    <span className="font-mono text-[9.5px] tabular" style={{ color: 'oklch(0.68 0.004 270)' }}>
                      {c.surfaceCallout} {darkL(i).toFixed(3)}
                    </span>
                  </div>
                );
              })}
            </div>

            {leader && !before ? (
              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${leader.w} ${leader.h}`} aria-hidden="true">
                <Leader from={leader.from} to={leader.to} />
              </svg>
            ) : null}
          </div>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="control-panel">
            <Slider
              label={c.step}
              value={s.step}
              min={0.01}
              max={0.06}
              step={0.001}
              onChange={(v) => setLab('l4', { step: v })}
              format={(v) => `ΔL ${v.toFixed(3)}`}
            />
            <Slider label={c.rim} value={s.rim} min={0} max={1} step={0.01} onChange={(v) => setLab('l4', { rim: v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label={c.hairline} value={s.hairline} min={0} max={1} step={0.01} onChange={(v) => setLab('l4', { hairline: v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Switch label={c.shadow} checked={s.shadow} onChange={(v) => setLab('l4', { shadow: v })} />
          </div>

          <div className="overflow-hidden rounded-[10px] border border-hairline">
            <div className="border-b border-hairline bg-subtle px-3 py-2 text-[11px] font-medium text-muted">{c.readoutTitle}</div>
            <div className="grid grid-cols-3 gap-px bg-hairline font-mono text-[10.5px] tabular">
              {LEVELS.map((i) => (
                <div key={i} className="bg-paper px-3 py-2">
                  <div className="anno">L{i}</div>
                  <div className="mt-1 text-ink">L {darkL(i).toFixed(3)}</div>
                  <div className="text-muted">rim {Math.round(rimAlpha(i) * 100)}%</div>
                  <div className="text-muted">line {Math.round(hairlineAlpha(i) * 100)}%</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </LabFrame>
    </LabSection>
  );
}
