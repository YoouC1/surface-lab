import { useMemo, type CSSProperties } from 'react';
import { useT } from '../i18n';
import { setLab, useAppState } from '../core/store';
import { stageShadow } from '../core/export';
import { elevationScale, darkSurface, ELEVATION_PRESETS } from '../core/shadow';
import { STAGE_COMPONENTS, type StageComponent } from '../core/state';
import { LabFrame, LabSection, PresetPicker, Segmented, Slider } from '../components/ui';

function ComponentSpecimen({
  component,
  surface,
  shadow,
  rimAlpha,
  borderColor,
  labels,
}: {
  component: StageComponent;
  surface: CSSProperties;
  shadow: string;
  rimAlpha: number;
  borderColor: string;
  labels: { title: string; body: string; items: string[]; confirm: string; cancel: string; toastTitle: string; toastBody: string; statLabel: string; statUnit: string };
}) {
  const base: CSSProperties = {
    ...surface,
    boxShadow: rimAlpha > 0 ? `inset 0 1px 0 rgba(255,255,255,${rimAlpha}), ${shadow}` : shadow,
    border: `1px solid ${borderColor}`,
    color: 'var(--sl-ink)',
  };

  if (component === 'card') {
    return (
      <div className="w-[250px] rounded-2xl p-4" style={base}>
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
      <div className="w-[220px] rounded-xl p-1.5" style={base}>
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
      <div className="relative">
        <div className="w-[260px] rounded-2xl p-3.5" style={base}>
          <div className="text-[13px] font-semibold">{labels.title}</div>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">{labels.body}</p>
          <div className="mt-2.5 flex gap-1.5">
            <span className="h-2 w-12 rounded-full bg-subtle-2" />
            <span className="h-2 w-8 rounded-full bg-subtle" />
          </div>
        </div>
        <div
          className="absolute -bottom-1.5 left-10 h-3 w-3 rotate-45"
          style={{ ...surface, borderRight: `1px solid ${borderColor}`, borderBottom: `1px solid ${borderColor}` }}
        />
      </div>
    );
  }
  if (component === 'modal') {
    return (
      <div className="w-[300px] rounded-2xl p-5 sm:w-[340px]" style={base}>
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
    <div className="flex w-[280px] items-center gap-3 rounded-xl p-3" style={base}>
      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-subtle-2 text-[12px]">✓</span>
      <div>
        <div className="text-[12.5px] font-semibold">{labels.toastTitle}</div>
        <div className="text-[11.5px] text-muted">{labels.toastBody}</div>
      </div>
    </div>
  );
}

export function Lab3Elevation() {
  const { t } = useT();
  const c = t.labs.l3;
  const s = useAppState((st) => st.l3);
  const theme = useAppState((st) => st.theme);
  const l4 = useAppState((st) => st.l4);
  const state = useAppState((st) => st);
  const preset = ELEVATION_PRESETS[s.preset];

  const tokens = elevationScale(s.level, theme, s.preset);
  const shadow = stageShadow(s.level, theme, s.preset, state);
  const surfaceStyle: CSSProperties =
    theme === 'dark'
      ? {
          background: `oklch(${l4.step * 2 + 0.18 + s.level * l4.step} 0.006 270)`,
        }
      : { background: tokens.surfaceBg };
  const rimAlpha = theme === 'dark' ? darkSurface(s.level, preset).rimAlpha * l4.rim * 1.6 : 0;

  const extent = useMemo(() => {
    if (tokens.level === 0) return 0;
    return Math.round(Math.max(...tokens.layers.map((l) => l.y + l.blur * 0.5 + Math.abs(Math.min(0, l.spread)))));
  }, [tokens]);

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

  return (
    <LabSection
      id="lab-3"
      kicker={c.kicker}
      title={c.title}
      lede={c.lede}
      paragraphs={c.paragraphs}
      takeaway={c.takeaway}
    >
      <LabFrame title={c.title} onReset={() => setLab('l3', { level: 2, component: 'card', preset: 'apple' })}>
        <div
          className="relative flex h-[330px] items-center justify-center overflow-hidden rounded-xl border border-hairline"
          style={{
            background:
              theme === 'dark'
                ? 'radial-gradient(circle at 50% 35%, oklch(0.22 0.004 270), oklch(0.16 0.004 270))'
                : 'radial-gradient(circle at 50% 35%, oklch(0.985 0.002 90), oklch(0.94 0.003 90))',
          }}
        >
          <div className="translate-y-[-8px]">
            <ComponentSpecimen
              component={s.component}
              surface={surfaceStyle}
              shadow={shadow}
              rimAlpha={rimAlpha}
              borderColor={tokens.border}
              labels={labels}
            />
          </div>

          {/* red elevation badge */}
          <span className="anno anno-box absolute left-3 top-3">
            {t.ui.level} {s.level} · {t.presets[s.preset]}
          </span>
          {/* shadow extent dimension */}
          <div className="pointer-events-none absolute right-5 top-1/2 flex -translate-y-1/2 items-center gap-1.5" aria-hidden="true">
            <svg width="14" height="120" viewBox="0 0 14 120">
              <line x1="7" y1="10" x2="7" y2="110" stroke="var(--sl-red)" strokeWidth="1" strokeDasharray="2 3" />
              <line x1="2" y1="10" x2="12" y2="10" stroke="var(--sl-red)" strokeWidth="1" />
              <line x1="2" y1="110" x2="12" y2="110" stroke="var(--sl-red)" strokeWidth="1" />
            </svg>
            <span className="anno anno-box">{c.extent} {extent}px</span>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="control-panel">
            <Slider label={t.ui.level} value={s.level} min={0} max={5} step={1} onChange={(v) => setLab('l3', { level: Math.round(v) })} format={(v) => `L${v}`} />
            <Segmented<StageComponent>
              label={c.component}
              value={s.component}
              options={STAGE_COMPONENTS.map((id) => ({ value: id, label: t.components[id] }))}
              onChange={(v) => setLab('l3', { component: v })}
            />
            <PresetPicker />
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2, 3, 4, 5].map((lv) => (
                <button
                  key={lv}
                  type="button"
                  className="anno-chip"
                  aria-pressed={s.level === lv}
                  aria-label={`${t.ui.level} ${lv}`}
                  onClick={() => setLab('l3', { level: lv })}
                  style={{ opacity: s.level === lv ? 1 : 0.5 }}
                >
                  L{lv}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[12px] font-medium text-muted">{c.badges}</p>
            <div className="overflow-hidden rounded-xl border border-hairline">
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
