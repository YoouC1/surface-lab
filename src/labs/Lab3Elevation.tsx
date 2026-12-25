import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import { stageShadow } from '../core/export';
import { elevationScale, darkSurface, ELEVATION_PRESETS } from '../core/shadow';
import { STAGE_COMPONENTS, type StageComponent } from '../core/state';
import { ContrastRow, LabFrame, LabSection, PresetPicker, Segmented, Slider } from '../components/ui';
import { AnnoLabel, DimLine } from '../components/annotations';

function ComponentSpecimen({
  component,
  surface,
  shadow,
  rimAlpha,
  borderColor,
  labels,
  innerRef,
}: {
  component: StageComponent;
  surface: CSSProperties;
  shadow: string;
  rimAlpha: number;
  borderColor: string;
  labels: { title: string; body: string; items: string[]; confirm: string; cancel: string; toastTitle: string; toastBody: string; statLabel: string; statUnit: string };
  innerRef: RefObject<HTMLDivElement | null>;
}) {
  const base: CSSProperties = {
    ...surface,
    boxShadow: rimAlpha > 0 ? `inset 0 1px 0 rgba(255,255,255,${rimAlpha}), ${shadow}` : shadow,
    border: `1px solid ${borderColor}`,
    color: 'var(--sl-ink)',
  };

  if (component === 'card') {
    return (
      <div ref={innerRef} data-specimen="card" className="w-[250px] rounded-2xl p-4" style={base}>
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold">{labels.title}</span>
          <span className="h-2 w-2 rounded-full bg-hairline-strong" />
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-muted">{labels.body}</p>
        <div className="mt-3 flex items-end justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{labels.statLabel}</span>
          <span className="text-[15px] font-semibold tabular">{labels.statUnit}</span>
        </div>
      </div>
    );
  }
  if (component === 'dropdown') {
    return (
      <div ref={innerRef} data-specimen="card" className="w-[220px] rounded-xl p-1.5" style={base}>
        {labels.items.slice(0, 4).map((item, i) => (
          <div
            key={item}
            className="flex items-center justify-between rounded-lg px-2.5 py-2 text-[12px]"
            style={{ background: i === 1 ? 'var(--sl-subtle)' : undefined }}
          >
            <span>{item}</span>
            <span className="font-mono text-[10px] text-muted">⌘{i + 1}</span>
          </div>
        ))}
      </div>
    );
  }
  if (component === 'popover') {
    return (
      <div ref={innerRef} data-specimen="card" className="relative">
        <div className="w-[260px] rounded-2xl p-3.5" style={base}>
          <div className="text-[13px] font-semibold">{labels.title}</div>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">{labels.body}</p>
          <div className="mt-2.5 flex gap-1.5">
            <span className="h-2 w-12 rounded-full bg-subtle-2" />
            <span className="h-2 w-8 rounded-full bg-subtle" />
          </div>
        </div>
      </div>
    );
  }
  if (component === 'modal') {
    return (
      <div ref={innerRef} data-specimen="card" className="w-[300px] rounded-2xl p-5 sm:w-[340px]" style={base}>
        <div className="text-[14px] font-semibold">{labels.title}</div>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{labels.body}</p>
        <div className="mt-4 flex justify-end gap-2">
          <span className="rounded-lg border border-hairline px-3 py-1.5 text-[11px] text-muted">{labels.cancel}</span>
          <span className="rounded-lg bg-ink px-3 py-1.5 text-[11px] font-medium text-inverse">{labels.confirm}</span>
        </div>
      </div>
    );
  }
  return (
    <div ref={innerRef} data-specimen="card" className="flex w-[280px] items-center gap-3 rounded-xl p-3" style={base}>
      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-subtle-2 text-[12px]">✓</span>
      <div>
        <div className="text-[12.5px] font-semibold">{labels.toastTitle}</div>
        <div className="text-[11.5px] text-muted">{labels.toastBody}</div>
      </div>
    </div>
  );
}

interface Geo {
  w: number;
  h: number;
  cardRight: number;
  cardBottom: number;
  cardLeft: number;
  cardTop: number;
}

export function Lab3Elevation() {
  const { t } = useT();
  const c = t.labs.l3;
  const s = useAppState((st) => st.l3);
  const theme = useAppState((st) => st.theme);
  const l4 = useAppState((st) => st.l4);
  const state = useAppState((st) => st);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [geo, setGeo] = useState<Geo>({ w: 0, h: 0, cardRight: 0, cardBottom: 0, cardLeft: 0, cardTop: 0 });
  const [before, setBefore] = useState(false);

  // Before: one hand-picked shadow + fixed surface, regardless of the level control.
  const effLevel = s.level;
  const effPreset = s.preset;
  const effPresetDef = ELEVATION_PRESETS[effPreset];
  const tokens = elevationScale(effLevel, theme, effPreset);
  const fixedShadow = '0 10px 22px 0 rgba(0, 0, 0, 0.26)';
  const shadow = before ? fixedShadow : stageShadow(effLevel, theme, effPreset, state);
  const surfaceStyle: CSSProperties = before
    ? { background: theme === 'dark' ? 'oklch(0.32 0.006 270)' : 'oklch(1 0 0)' }
    : theme === 'dark'
      ? { background: `oklch(${0.32 + effLevel * l4.step * 0.5} 0.006 270)` }
      : { background: tokens.surfaceBg };
  const rimAlpha = !before && theme === 'dark' ? darkSurface(effLevel, effPresetDef).rimAlpha * l4.rim * 1.6 : 0;

  const extent = useMemo(() => {
    if (tokens.level === 0) return 0;
    return Math.round(Math.max(...tokens.layers.map((l) => l.y + l.blur * 0.45 + Math.abs(Math.min(0, l.spread)))));
  }, [tokens]);

  const measure = useCallback(() => {
    const stage = stageRef.current;
    const card = cardRef.current;
    if (!stage || !card) return;
    const sr = stage.getBoundingClientRect();
    const cr = card.getBoundingClientRect();
    const next: Geo = {
      w: Math.round(sr.width),
      h: Math.round(sr.height),
      cardRight: Math.round(cr.right - sr.left),
      cardBottom: Math.round(cr.bottom - sr.top),
      cardLeft: Math.round(cr.left - sr.left),
      cardTop: Math.round(cr.top - sr.top),
    };
    setGeo((prev) =>
      prev.w === next.w && prev.h === next.h && prev.cardRight === next.cardRight && prev.cardBottom === next.cardBottom && prev.cardLeft === next.cardLeft && prev.cardTop === next.cardTop
        ? prev
        : next,
    );
  }, []);

  useEffect(() => {
    measure();
  }, [measure, s.level, s.component, s.preset, theme, l4.step, l4.rim, before]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(stage);
    return () => ro.disconnect();
  }, [measure]);

  const app = t.labs.l8.app;
  const labels = {
    title: app.cardTitle,
    body: app.cardBody,
    items: app.paletteItems,
    confirm: app.modalConfirm,
    cancel: app.modalCancel,
    toastTitle: app.toastTitle,
    toastBody: app.toastBody,
    statLabel: app.statLabel,
    statUnit: `${s.level}`,
  };

  const compact = geo.w > 0 && geo.w < 520;
  const dimBottom = geo.cardBottom + Math.max(extent, 10);
  const dimX = geo.w > 0 ? Math.min(geo.cardRight + (compact ? 16 : 46), geo.w - (compact ? 8 : 138)) : 0;
  const dimMid = Math.round((geo.cardBottom + dimBottom) / 2);

  return (
    <LabSection
      id="lab-3"
      kicker={c.kicker}
      title={c.title}
      lede={c.lede}
      paragraphs={c.paragraphs}
      takeaway={c.takeaway}
    >
      <LabFrame fig={c.fig} caption={c.caption} onReset={() => setLab('l3', { level: 2, component: 'card', preset: 'apple' })}>
        <ContrastRow before={before} onToggle={() => setBefore((v) => !v)} label={c.toggleLabel} note={before ? c.beforeNote : c.afterNote} />
        <div
          ref={stageRef}
          data-contrast={before ? 'before' : 'after'}
          className="lab-stage relative flex h-[300px] items-center justify-center overflow-hidden"
        >
          <div className="translate-y-[-14px]">
            <ComponentSpecimen
              component={s.component}
              surface={surfaceStyle}
              shadow={shadow}
              rimAlpha={rimAlpha}
              borderColor={tokens.border}
              labels={labels}
              innerRef={cardRef}
            />
          </div>

          <AnnoLabel className="anno anno-box absolute left-3 top-3">
            L{effLevel} · {before ? t.ui.contrastBefore : t.presets[effPreset]}
          </AnnoLabel>

          {/* Swiss dimension: from the card's bottom edge to the shadow boundary, with extension lines */}
          {!before && geo.w > 0 && extent > 0 ? (
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${geo.w} ${geo.h}`} aria-hidden="true">
              <DimLine
                orientation="v"
                at={dimX}
                from={geo.cardBottom}
                to={dimBottom}
                refFrom="[data-specimen]"
                extensionLines={[
                  { from: { x: geo.cardRight, y: geo.cardBottom }, to: { x: dimX + 4, y: geo.cardBottom } },
                  { from: { x: geo.cardLeft, y: dimBottom }, to: { x: dimX + 4, y: dimBottom } },
                ]}
              />
              <line
                x1={geo.cardLeft}
                y1={geo.cardBottom}
                x2={geo.cardRight}
                y2={geo.cardBottom}
                stroke="var(--sl-red)"
                strokeWidth="1"
                strokeOpacity="0.8"
                shapeRendering="crispEdges"
              />
            </svg>
          ) : null}

          {!before && !compact && extent > 0 ? (
            <AnnoLabel className="anno anno-box absolute" style={{ left: dimX + 10, top: dimMid - 9 }}>
              {c.extent} {extent}px
            </AnnoLabel>
          ) : null}
        </div>

        {!before && compact && extent > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <AnnoLabel>
              {c.extent} {extent}px
            </AnnoLabel>
            <AnnoLabel>y {Math.round(tokens.layers[0]?.y ?? 0)}px · blur {Math.round(tokens.layers[0]?.blur ?? 0)}px</AnnoLabel>
          </div>
        ) : null}

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="control-panel">
            <Slider label={t.ui.level} value={s.level} min={0} max={5} step={1} onChange={(v) => setLab('l3', { level: Math.round(v) })} format={(v) => `L${v}`} />
            <Segmented<StageComponent>
              label={c.component}
              value={s.component}
              options={STAGE_COMPONENTS.map((id) => ({ value: id, label: t.components[id] }))}
              onChange={(v) => setLab('l3', { component: v })}
            />
            <PresetPicker />
          </div>

          <div>
            <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{c.badges}</p>
            <div className="overflow-hidden rounded-[10px] border border-hairline">
              {tokens.level === 0 ? (
                <div className="px-3 py-3 font-mono text-[11px] text-muted">box-shadow: none</div>
              ) : (
                tokens.layers.map((layer, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 font-mono text-[11px] tabular text-ink-soft"
                    style={{ borderBottom: i < tokens.layers.length - 1 ? '1px solid var(--sl-hairline)' : undefined }}
                  >
                    <span className="anno">L{i + 1}</span>
                    <span>y {layer.y.toFixed(1)}</span>
                    <span>blur {layer.blur.toFixed(1)}</span>
                    <span>spread {layer.spread.toFixed(1)}</span>
                    <span>α {layer.opacity.toFixed(2)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </LabFrame>
    </LabSection>
  );
}
