import { useState, type CSSProperties } from 'react';
import { useT, type Dict } from '../i18n';
import { setLab, useAppState } from '../core/store';
import { stageShadow } from '../core/export';
import { darkSurface, ELEVATION_PRESETS, elevationScale, type PresetId } from '../core/shadow';
import type { AppState } from '../core/state';
import { ContrastRow, LabFrame, LabSection, Segmented, Switch } from '../components/ui';

const SCOPES: Record<'light' | 'dark', CSSProperties> = {
  light: {
    '--sl-page': 'oklch(0.875 0.003 90)',
    '--sl-paper': 'oklch(1 0 0)',
    '--sl-subtle': 'oklch(0.86 0.003 90)',
    '--sl-subtle-2': 'oklch(0.83 0.003 90)',
    '--sl-hairline': 'oklch(0.82 0.003 90)',
    '--sl-hairline-strong': 'oklch(0.76 0.003 90)',
    '--sl-ink': 'oklch(0.2 0.005 90)',
    '--sl-ink-soft': 'oklch(0.34 0.005 90)',
    '--sl-muted': 'oklch(0.5 0.005 90)',
    '--sl-inverse': 'oklch(0.985 0.002 90)',
  } as CSSProperties,
  dark: {
    '--sl-page': 'oklch(0.155 0.004 270)',
    '--sl-paper': 'oklch(0.2 0.004 270)',
    '--sl-subtle': 'oklch(0.24 0.004 270)',
    '--sl-subtle-2': 'oklch(0.28 0.004 270)',
    '--sl-hairline': 'oklch(0.3 0.004 270)',
    '--sl-hairline-strong': 'oklch(0.38 0.004 270)',
    '--sl-ink': 'oklch(0.93 0.003 270)',
    '--sl-ink-soft': 'oklch(0.82 0.003 270)',
    '--sl-muted': 'oklch(0.68 0.004 270)',
    '--sl-inverse': 'oklch(0.17 0.004 270)',
  } as CSSProperties,
};

function elevStyle(level: number, mode: 'light' | 'dark', state: AppState, preset: PresetId): CSSProperties {
  const tokens = elevationScale(level, mode, preset);
  const shadow = stageShadow(level, mode, preset, state);
  const p = ELEVATION_PRESETS[preset];
  const dark = darkSurface(level, p);
  const bg = mode === 'dark' ? `oklch(${(0.24 + level * state.l4.step).toFixed(4)} 0.006 270)` : tokens.surfaceBg;
  const rim = mode === 'dark' ? Math.min(0.65, dark.rimAlpha * state.l4.rim * 1.6) : 0;
  return {
    background: bg,
    border: `1px solid ${tokens.border}`,
    boxShadow: rim > 0 ? `inset 0 1px 0 rgba(255,255,255,${rim.toFixed(3)}), ${shadow}` : shadow,
  };
}

function glassStyle(state: AppState): CSSProperties {
  return {
    background: 'color-mix(in oklch, var(--sl-paper) 58%, transparent)',
    backdropFilter: `blur(${Math.round(state.l7.blur)}px) saturate(${state.l6.saturate.toFixed(2)})`,
    WebkitBackdropFilter: `blur(${Math.round(state.l7.blur)}px) saturate(${state.l6.saturate.toFixed(2)})`,
    border: `1px solid rgb(255 255 255 / ${(0.14 + state.l7.specular * 0.42).toFixed(2)})`,
    boxShadow: `inset 0 1px 0 rgb(255 255 255 / ${(state.l7.specular * 0.65).toFixed(2)})`,
  };
}

function MiniApp({ mode, state, t, before }: { mode: 'light' | 'dark'; state: AppState; t: Dict; before: boolean }) {
  const c = t.labs.l8.app;
  const preset = state.l3.preset;
  const baseLevel = state.l3.level;
  const glass = state.l8.glass;
  const cardLevel = Math.max(1, baseLevel);
  const paletteLevel = Math.min(5, baseLevel + 1);
  const modalLevel = 5;
  const toastLevel = Math.min(5, baseLevel + 1);

  const dark = mode === 'dark';
  const useGlass = glass && !before;
  // Before: every surface borrows an unrelated shadow with its own blur, offset direction and opacity.
  const unrelated = (i: number): CSSProperties => {
    const shadows = [
      '8px 12px 16px rgba(0, 0, 0, 0.22)',
      '-10px 4px 26px rgba(0, 0, 0, 0.16)',
      '0 -6px 12px rgba(0, 0, 0, 0.22)',
      '14px -8px 30px rgba(0, 0, 0, 0.14)',
    ];
    return { boxShadow: shadows[i % shadows.length], border: '1px solid var(--sl-hairline)' };
  };
  const flat = { background: mode === 'dark' ? 'oklch(0.27 0.006 270)' : 'var(--sl-specimen)' };
  const cardStyle = before ? { ...flat, ...unrelated(0) } : elevStyle(cardLevel, mode, state, preset);
  const card2Style = before ? { ...flat, ...unrelated(1) } : elevStyle(Math.min(5, cardLevel), mode, state, preset);
  const paletteStyle: CSSProperties = before
    ? { ...flat, ...unrelated(2) }
    : useGlass
      ? { ...elevStyle(paletteLevel, mode, state, preset), ...glassStyle(state), background: dark ? 'color-mix(in oklch, oklch(0.3 0.01 270) 55%, transparent)' : 'color-mix(in oklch, white 55%, transparent)' }
      : elevStyle(paletteLevel, mode, state, preset);
  const modalStyle = before ? { ...flat, ...unrelated(3) } : elevStyle(modalLevel, mode, state, preset);
  const toastStyle = before ? { ...flat, ...unrelated(1) } : elevStyle(toastLevel, mode, state, preset);
  const sidebarStyle: CSSProperties = useGlass
    ? { ...glassStyle(state), borderRight: '1px solid var(--sl-hairline)', borderLeft: 'none', borderTop: 'none', borderBottom: 'none' }
    : { background: 'var(--sl-subtle)' };

  return (
    <div
      className="rounded-xl border border-hairline p-3 sm:p-4"
      style={{ ...SCOPES[mode], background: 'var(--sl-page)', color: 'var(--sl-ink)' }}
      data-mini-mode={mode}
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        {/* app window */}
        <div className="relative flex min-h-[292px] min-w-0 flex-1 overflow-hidden rounded-xl border border-hairline" style={{ background: 'var(--sl-page)' }}>
          {/* decorative colour field so glass has something to blur */}
          <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full" style={{ background: 'radial-gradient(circle, rgba(124,92,255,0.24), transparent 68%)', filter: 'blur(8px)' }} aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-14 right-20 h-44 w-44 rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,110,168,0.2), transparent 68%)', filter: 'blur(8px)' }} aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-10 -left-10 h-36 w-36 rounded-full" style={{ background: 'radial-gradient(circle, rgba(34,211,238,0.16), transparent 68%)', filter: 'blur(8px)' }} aria-hidden="true" />

          <aside className="relative z-10 hidden w-[108px] flex-none flex-col gap-0.5 p-2 sm:flex" style={sidebarStyle}>
            <div className="mb-2 flex items-center gap-1.5 px-1.5 pt-1">
              <span className="h-4 w-4 rounded-md bg-ink" />
              <span className="text-[11px] font-semibold">{c.title}</span>
            </div>
            {c.sidebar.map((item, i) => (
              <span
                key={item}
                className="rounded-md px-2 py-1.5 text-[11px]"
                style={{ background: i === 0 ? 'var(--sl-subtle-2)' : undefined, fontWeight: i === 0 ? 600 : 400, color: i === 0 ? 'var(--sl-ink)' : 'var(--sl-muted)' }}
              >
                {item}
              </span>
            ))}
          </aside>

          <div className="relative z-10 min-w-0 flex-1 p-3 sm:p-4">
            <div className="text-[15px] font-semibold">{c.heading}</div>
            <div className="mt-0.5 text-[11px] text-muted">{c.subheading}</div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div data-specimen="stage-card" className="rounded-xl p-2.5" style={cardStyle}>
                <div className="text-[11.5px] font-semibold">{c.cardTitle}</div>
                <div className="mt-1 text-[10.5px] leading-snug text-muted">{c.cardBody}</div>
              </div>
              <div data-specimen="stage-card" className="rounded-xl p-2.5" style={card2Style}>
                <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">{c.statLabel}</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-[22px] font-semibold leading-none tabular">{state.l3.level}</span>
                  <span className="text-[10px] text-muted">{c.statUnit}</span>
                </div>
              </div>
            </div>
            <span className="mt-3 inline-flex items-center rounded-lg bg-ink px-3 py-1.5 text-[11px] font-medium text-inverse">
              {c.button}
            </span>
          </div>
        </div>

        {/* overlay tray */}
        <div className="flex flex-none flex-col justify-center gap-2.5 sm:w-[206px]">
          <div className="relative rounded-xl p-2.5" style={paletteStyle}>
            <span className="anno anno-box absolute right-1.5 top-1.5" data-anno>L{paletteLevel}</span>
            <div className="pr-8 text-[11.5px] font-semibold">{c.paletteTitle}</div>
            <div className="mt-1.5 rounded-md border border-hairline px-2 py-1 text-[10.5px] text-muted" style={{ background: 'var(--sl-subtle)' }}>
              {c.palettePlaceholder}
            </div>
            <div className="mt-1.5 space-y-0.5">
              {c.paletteItems.map((item, i) => (
                <div key={item} className="rounded-md px-1.5 py-1 text-[10.5px]" style={{ background: i === 0 ? 'var(--sl-subtle-2)' : undefined }}>
                  {item}
                </div>
              ))}
            </div>
            <div className="mt-1.5 font-mono text-[9px] text-muted">{c.paletteHint}</div>
          </div>

          <div data-specimen="stage-modal" className="relative rounded-2xl p-3" style={modalStyle}>
            <span className="anno anno-box absolute right-1.5 top-1.5" data-anno>L{modalLevel}</span>
            <div className="pr-8 text-[12px] font-semibold">{c.modalTitle}</div>
            <div className="mt-1 text-[10.5px] leading-snug text-muted">{c.modalBody}</div>
            <div className="mt-2.5 flex justify-end gap-1.5">
              <span className="rounded-md border border-hairline px-2 py-1 text-[10px] text-muted">{c.modalCancel}</span>
              <span className="rounded-md bg-ink px-2 py-1 text-[10px] font-medium text-inverse">{c.modalConfirm}</span>
            </div>
          </div>

          <div data-specimen="stage-toast" className="relative flex items-center gap-2 rounded-xl p-2.5" style={toastStyle}>
            <span className="anno anno-box absolute right-1.5 top-1.5" data-anno>L{toastLevel}</span>
            <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full text-[10px]" style={{ background: 'var(--sl-subtle-2)' }}>✓</span>
            <div>
              <div className="pr-8 text-[11px] font-semibold">{c.toastTitle}</div>
              <div className="text-[10px] text-muted">{c.toastBody}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Lab8Stage() {
  const { t } = useT();
  const c = t.labs.l8;
  const s = useAppState((st) => st.l8);
  const state = useAppState((st) => st);
  const [before, setBefore] = useState(false);

  const showLight = s.mode === 'split' || s.mode === 'light';
  const showDark = s.mode === 'split' || s.mode === 'dark';

  return (
    <LabSection
      id="lab-8"
      kicker={c.kicker}
      title={c.title}
      lede={c.lede}
      paragraphs={c.paragraphs}
      takeaway={c.takeaway}
    >
      <LabFrame fig={c.fig} caption={c.caption} onReset={() => setLab('l8', { mode: 'split', glass: true })}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <Segmented<'split' | 'light' | 'dark'>
            label={c.mode}
            value={s.mode}
            options={[
              { value: 'split', label: c.modeSplit },
              { value: 'light', label: c.modeLight },
              { value: 'dark', label: c.modeDark },
            ]}
            onChange={(v) => setLab('l8', { mode: v })}
          />
          <Switch label={c.glass} checked={s.glass} onChange={(v) => setLab('l8', { glass: v })} />
        </div>

        <ContrastRow before={before} onToggle={() => setBefore((v) => !v)} label={c.toggleLabel} note={before ? c.beforeNote : c.afterNote} />
        <div className="grid gap-6" data-contrast={before ? 'before' : 'after'}>
          <div className="grid gap-6">
            {showLight ? (
              <div>
                <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{c.modeLight}</p>
                <MiniApp mode="light" state={state} t={t} before={before} />
              </div>
            ) : null}
            {showDark ? (
              <div>
                <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{c.modeDark}</p>
                <MiniApp mode="dark" state={state} t={t} before={before} />
              </div>
            ) : null}
          </div>
        </div>

        <p className="mt-4 font-mono text-[10px] text-muted">
          {t.exportRoom.liveState}: {t.ui.presets} {t.presets[state.l3.preset]} · {t.exportRoom.level} L{state.l3.level} · {t.exportRoom.tint}{' '}
          {state.l5.tinted ? `oklch(0.18 ${state.l5.chroma.toFixed(3)} ${Math.round(state.l5.hue)})` : t.exportRoom.tintBlack} · {t.exportRoom.glass} {Math.round(state.l7.blur)}px
        </p>
      </LabFrame>
    </LabSection>
  );
}

export { MiniApp };
